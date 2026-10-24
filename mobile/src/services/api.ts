import * as SecureStore from 'expo-secure-store';
import { NativeModules, Platform } from 'react-native';
import {
  CreateLoanPayload,
  FinancialSummary,
  Loan,
  MonthlySummary,
  RepayLoanPayload,
  UpdateLoanPayload,
  UpdateProfilePayload,
  User
} from '../types';

const TOKEN_KEY = 'miniledger_jwt_token';

// Automatically resolve backend host:
// 1. EXPO_PUBLIC_API_BASE_URL env variable if specified
// 2. Metro packager host IP from NativeModules.SourceCode.scriptURL (dynamic for physical devices over Wi-Fi)
// 3. Current LAN IP (192.168.31.44) or localhost
function resolveBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) {
    return process.env.EXPO_PUBLIC_API_BASE_URL;
  }
  try {
    const scriptURL: string | undefined = NativeModules?.SourceCode?.scriptURL;
    if (scriptURL) {
      const match = scriptURL.match(/^https?:\/\/([^/:]+)/);
      if (match && match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
        return `http://${match[1]}:4000`;
      }
    }
  } catch {
    // Ignore and proceed to fallback
  }
  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

const API_BASE_URL = resolveBaseUrl();

let cachedToken: string | null = null;

// Token persistence helpers with web fallback
export async function saveAuthToken(token: string): Promise<void> {
  cachedToken = token;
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
  if (cachedToken) return cachedToken;
  try {
    let token: string | null = null;
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        token = localStorage.getItem(TOKEN_KEY);
      }
    } else {
      token = await SecureStore.getItemAsync(TOKEN_KEY);
    }
    if (token) {
      cachedToken = token;
    }
    return token;
  } catch (error) {
    console.error('[Storage] Error retrieving auth token:', error);
    return null;
  }
}

export async function removeAuthToken(): Promise<void> {
  cachedToken = null;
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
  timeoutMs?: number;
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

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 10000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers: mergedHeaders,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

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
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error(
        `Connection timed out (${timeoutMs / 1000}s) connecting to ${API_BASE_URL}. Ensure your phone and PC are on the same Wi-Fi network and backend is running.`
      );
    }
    if (err.message && (err.message.includes('Network request failed') || err.message.includes('Failed to fetch'))) {
      throw new Error(
        `Unable to reach MiniLedger backend at ${API_BASE_URL}. Ensure the backend server is running and your phone is on the same Wi-Fi.`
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
  async requestOtp(phoneNumber: string): Promise<{ success: boolean; message: string; data: { phoneNumber: string; devMockOtp?: string } }> {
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

  async updateProfile(data: UpdateProfilePayload): Promise<{ success: boolean; user: User }> {
    return request('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  getProfilePhotoUrl(filename?: string | null): string | null {
    if (!filename) return null;
    return `${API_BASE_URL}/api/auth/profile-photo/${encodeURIComponent(filename)}`;
  },

  // Summary Endpoint
  async getSummary(): Promise<FinancialSummary> {
    return request('/api/summary', {
      method: 'GET'
    });
  },

  async getMonthlySummary(month?: string): Promise<MonthlySummary> {
    const query = month ? `?month=${encodeURIComponent(month)}` : '';
    return request(`/api/summary/monthly${query}`, {
      method: 'GET'
    });
  },

  // Loans Endpoints
  async getLoans(params?: {
    search?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
    limit?: number;
  }): Promise<{ success: boolean; loans: Loan[]; items?: Loan[]; pagination?: any }> {
    let query = '';
    if (params) {
      const parts: string[] = [];
      if (params.search) parts.push(`search=${encodeURIComponent(params.search)}`);
      if (params.status && params.status !== 'all') parts.push(`status=${encodeURIComponent(params.status)}`);
      if (params.sortBy) parts.push(`sortBy=${encodeURIComponent(params.sortBy)}`);
      if (params.sortOrder) parts.push(`sortOrder=${encodeURIComponent(params.sortOrder)}`);
      if (params.page) parts.push(`page=${params.page}`);
      if (params.limit) parts.push(`limit=${params.limit}`);
      if (parts.length > 0) {
        query = `?${parts.join('&')}`;
      }
    }
    return request(`/api/loans${query}`, {
      method: 'GET'
    });
  },

  async getLoanById(id: number): Promise<{ success: boolean; loan: Loan }> {
    return request(`/api/loans/${id}`, {
      method: 'GET'
    });
  },

  async createLoan(payload: CreateLoanPayload): Promise<{ success: boolean; loan: Loan }> {
    if (payload.receipt?.base64) {
      return request('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          friendName: payload.friendName,
          amount: payload.amount,
          dueDate: payload.dueDate,
          description: payload.description || undefined,
          receiptBase64: payload.receipt.base64,
          receiptMimeType: payload.receipt.type,
          receiptFileName: payload.receipt.name
        })
      });
    }

    return request('/api/loans', {
      method: 'POST',
      body: JSON.stringify({
        friendName: payload.friendName,
        amount: payload.amount,
        dueDate: payload.dueDate,
        description: payload.description || undefined
      })
    });
  },

  async updateLoan(
    id: number,
    payload: UpdateLoanPayload
  ): Promise<{ success: boolean; message: string; loan: Loan }> {
    return request(`/api/loans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async markAsRepaid(
    id: number,
    payload?: RepayLoanPayload
  ): Promise<{ success: boolean; message: string; loan: Loan }> {
    return request(`/api/loans/${id}/repay`, {
      method: 'PATCH',
      body: payload ? JSON.stringify(payload) : undefined
    });
  },

  async deleteLoan(id: number): Promise<{ success: boolean; message: string }> {
    return request(`/api/loans/${id}`, {
      method: 'DELETE'
    });
  },

  async uploadReceipt(loanId: number, file: { base64?: string; uri: string; name: string; type: string }): Promise<{ success: boolean; loan: Loan }> {
    if (file.base64) {
      return request(`/api/loans/${loanId}/receipt`, {
        method: 'POST',
        body: JSON.stringify({
          receiptBase64: file.base64,
          receiptMimeType: file.type,
          receiptFileName: file.name
        })
      });
    }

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

  getReceiptUrl(loanId: number, token?: string | null): string {
    const t = token || cachedToken;
    return `${API_BASE_URL}/api/loans/${loanId}/receipt${t ? `?token=${encodeURIComponent(t)}` : ''}`;
  },

  async getReceiptUrlAsync(loanId: number): Promise<string> {
    const token = await getAuthToken();
    return `${API_BASE_URL}/api/loans/${loanId}/receipt${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  }
};
