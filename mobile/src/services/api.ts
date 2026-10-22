import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { CreateLoanPayload, FinancialSummary, Loan, User } from '../types';

const TOKEN_KEY = 'miniledger_jwt_token';

// Configurable base URL: Android Emulator uses 10.0.2.2, Physical device uses LAN IP, Web/iOS uses localhost
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000');

// Token persistence helpers with web fallback
export async function saveAuthToken(token: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(TOKEN_KEY, token);
      }
    } else {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    }
  } catch (error) {
    console.error('[Storage] Error saving auth token:', error);
  }
}

export async function getAuthToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(TOKEN_KEY);
      }
      return null;
    } else {
      return await SecureStore.getItemAsync(TOKEN_KEY);
    }
  } catch (error) {
    console.error('[Storage] Error retrieving auth token:', error);
    return null;
  }
}

export async function removeAuthToken(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
      }
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch (error) {
    console.error('[Storage] Error deleting auth token:', error);
  }
}

interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers: Record<string, string> = {};

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.requiresAuth !== false) {
    const token = await getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  // Merge headers
  const mergedHeaders = {
    ...headers,
    ...(options.headers as Record<string, string>)
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers: mergedHeaders
    });

    const responseText = await response.text();
    let data: any = {};
    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        data = { message: responseText };
      }
    }

    if (!response.ok) {
      const errorMessage =
        data.error?.message ||
        data.message ||
        `Request failed with status ${response.status}`;
      const error: any = new Error(errorMessage);
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data as T;
  } catch (err: any) {
    if (err.message && (err.message.includes('Network request failed') || err.message.includes('Failed to fetch'))) {
      throw new Error(
        `Unable to reach MiniLedger backend at ${API_BASE_URL}. Ensure the backend server is running and your device can reach the host.`
      );
    }
    throw err;
  }
}

export const api = {
  getBaseUrl(): string {
    return API_BASE_URL;
  },

  // Auth Endpoints
  async requestOtp(phoneNumber: string): Promise<{ success: boolean; message: string; data: { phoneNumber: string } }> {
    return request('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber }),
      requiresAuth: false
    });
  },

  async verifyOtp(phoneNumber: string, otp: string): Promise<{ success: boolean; token: string; user: User }> {
    return request('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber, otp }),
      requiresAuth: false
    });
  },

  async getMe(): Promise<{ success: boolean; user: User }> {
    return request('/api/auth/me', {
      method: 'GET'
    });
  },

  // Summary Endpoint
  async getSummary(): Promise<FinancialSummary> {
    return request('/api/summary', {
      method: 'GET'
    });
  },

  // Loans Endpoints
  async getLoans(): Promise<{ success: boolean; loans: Loan[] }> {
    return request('/api/loans', {
      method: 'GET'
    });
  },

  async getLoanById(id: number): Promise<{ success: boolean; loan: Loan }> {
    return request(`/api/loans/${id}`, {
      method: 'GET'
    });
  },

  async createLoan(payload: CreateLoanPayload): Promise<{ success: boolean; loan: Loan }> {
    if (payload.receipt) {
      // Send as multipart/form-data
      const formData = new FormData();
      formData.append('friendName', payload.friendName);
      formData.append('amount', payload.amount.toString());
      formData.append('dueDate', payload.dueDate);

      const fileObj: any = {
        uri: payload.receipt.uri,
        name: payload.receipt.name,
        type: payload.receipt.type
      };
      formData.append('receipt', fileObj);

      return request('/api/loans', {
        method: 'POST',
        body: formData
      });
    }

    return request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        friendName: payload.friendName,
        amount: payload.amount,
        dueDate: payload.dueDate
      })
    });
  },

  async markAsRepaid(id: number): Promise<{ success: boolean; message: string; loan: Loan }> {
    return request(`/api/loans/${id}/repay`, {
      method: 'PATCH'
    });
  },

  async uploadReceipt(loanId: number, file: { uri: string; name: string; type: string }): Promise<{ success: boolean; loan: Loan }> {
    const formData = new FormData();
    const fileObj: any = {
      uri: file.uri,
      name: file.name,
      type: file.type
    };
    formData.append('receipt', fileObj);

    return request(`/api/loans/${loanId}/receipt`, {
      method: 'POST',
      body: formData
    });
  },

  getReceiptUrl(loanId: number): string {
    return `${API_BASE_URL}/api/loans/${loanId}/receipt`;
  }
};
