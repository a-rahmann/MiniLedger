import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CreateLoanPayload,
  FinancialSummary,
  Loan,
  LoanRepayment,
  MonthlySummary,
  RepayLoanPayload,
  UpdateLoanPayload,
  UpdateProfilePayload,
  User
} from '../types';

const STORAGE_KEYS = {
  USER: 'miniledger_local_user_v1',
  LOANS: 'miniledger_local_loans_v1',
  NEXT_LOAN_ID: 'miniledger_local_next_loan_id_v1',
  NEXT_REPAYMENT_ID: 'miniledger_local_next_repayment_id_v1'
};

const DEFAULT_USER: User = {
  id: 1,
  phoneNumber: 'Local Device',
  name: 'MiniLedger User',
  email: null,
  profilePhoto: null
};

// In-memory cache of loanId -> receiptPath for synchronous getReceiptUrl()
const receiptCache = new Map<number, string | null>();

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function computeIsOverdue(loan: Pick<Loan, 'status' | 'dueDate'>): boolean {
  if (loan.status === 'repaid') return false;
  return loan.dueDate < getTodayDateString();
}

function normalizeLoan(loan: Loan): Loan {
  const paidAmount = Number(loan.paidAmount || 0);
  const amount = Number(loan.amount || 0);
  const remainingAmount = Math.max(0, Number((amount - paidAmount).toFixed(2)));
  const status = remainingAmount <= 0 ? 'repaid' : 'pending';
  const normalized: Loan = {
    ...loan,
    amount,
    paidAmount,
    remainingAmount,
    status,
    isOverdue: computeIsOverdue({ status, dueDate: loan.dueDate }),
    repayments: Array.isArray(loan.repayments) ? loan.repayments : []
  };
  receiptCache.set(normalized.id, normalized.receiptPath || null);
  return normalized;
}

async function readLoans(): Promise<Loan[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.LOANS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeLoan);
  } catch (err) {
    console.error('[LocalDB] Failed to read loans:', err);
    return [];
  }
}

async function writeLoans(loans: Loan[]): Promise<void> {
  const normalized = loans.map(normalizeLoan);
  await AsyncStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(normalized));
}

async function getNextId(key: string): Promise<number> {
  const raw = await AsyncStorage.getItem(key);
  const current = raw ? parseInt(raw, 10) : 1;
  const next = Number.isFinite(current) && current > 0 ? current : 1;
  await AsyncStorage.setItem(key, String(next + 1));
  return next;
}

async function readUser(): Promise<User> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER);
    if (!raw) {
      await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(DEFAULT_USER));
      return DEFAULT_USER;
    }
    return { ...DEFAULT_USER, ...JSON.parse(raw) };
  } catch (err) {
    console.error('[LocalDB] Failed to read user:', err);
    return DEFAULT_USER;
  }
}

// Token helpers retained for compatibility (unused in offline local-storage mode)
export async function saveAuthToken(_token: string): Promise<void> {}
export async function getAuthToken(): Promise<string | null> {
  return 'local-device-session';
}
export async function removeAuthToken(): Promise<void> {}

export const api = {
  getBaseUrl(): string {
    return 'local://device-storage';
  },

  // Auth / Profile Endpoints (local device storage)
  async requestOtp(phoneNumber: string): Promise<{ success: boolean; message: string; data: { phoneNumber: string; devMockOtp?: string } }> {
    return {
      success: true,
      message: 'Offline local mode enabled.',
      data: { phoneNumber }
    };
  },

  async verifyOtp(_phoneNumber: string, _otp: string): Promise<{ success: boolean; token: string; user: User }> {
    const user = await readUser();
    return { success: true, token: 'local-device-session', user };
  },

  async getMe(): Promise<{ success: boolean; user: User }> {
    const user = await readUser();
    return { success: true, user };
  },

  async updateProfile(data: UpdateProfilePayload): Promise<{ success: boolean; user: User }> {
    const current = await readUser();
    let profilePhoto = current.profilePhoto ?? null;

    if (data.removeProfilePhoto) {
      profilePhoto = null;
    } else if (data.profilePhotoBase64) {
      profilePhoto = data.profilePhotoBase64.startsWith('data:')
        ? data.profilePhotoBase64
        : `data:image/jpeg;base64,${data.profilePhotoBase64}`;
    }

    const updated: User = {
      ...current,
      name: data.name !== undefined ? data.name : current.name,
      email: data.email !== undefined ? data.email : current.email,
      profilePhoto
    };

    await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated));
    return { success: true, user: updated };
  },

  getProfilePhotoUrl(filename?: string | null): string | null {
    if (!filename) return null;
    return filename;
  },

  // Summary Endpoint
  async getSummary(): Promise<FinancialSummary> {
    const loans = await readLoans();
    let totalLent = 0;
    let totalRepaid = 0;
    let outstandingBalance = 0;
    let overdueAmount = 0;
    let pendingCount = 0;
    let repaidCount = 0;

    for (const loan of loans) {
      totalLent += loan.amount;
      totalRepaid += loan.paidAmount;
      if (loan.status === 'repaid') {
        repaidCount += 1;
      } else {
        pendingCount += 1;
        outstandingBalance += loan.remainingAmount;
        if (loan.isOverdue) {
          overdueAmount += loan.remainingAmount;
        }
      }
    }

    return {
      totalLent: Number(totalLent.toFixed(2)),
      totalRepaid: Number(totalRepaid.toFixed(2)),
      outstandingBalance: Number(outstandingBalance.toFixed(2)),
      overdueAmount: Number(overdueAmount.toFixed(2)),
      loanCount: loans.length,
      pendingCount,
      repaidCount
    };
  },

  async getMonthlySummary(month?: string): Promise<MonthlySummary> {
    const loans = await readLoans();
    const targetMonth = month || getTodayDateString().slice(0, 7);

    let totalLent = 0;
    let totalRepaid = 0;
    let loansCreatedCount = 0;
    let loansRepaidCount = 0;
    let paymentsCount = 0;
    let outstandingBalance = 0;
    let overdueAmount = 0;

    for (const loan of loans) {
      const createdMonth = (loan.createdAt || '').slice(0, 7);
      if (createdMonth === targetMonth) {
        totalLent += loan.amount;
        loansCreatedCount += 1;
        if (loan.status === 'pending') {
          outstandingBalance += loan.remainingAmount;
          if (loan.isOverdue) {
            overdueAmount += loan.remainingAmount;
          }
        }
      }

      if (loan.repaidAt && loan.repaidAt.slice(0, 7) === targetMonth) {
        loansRepaidCount += 1;
      }

      for (const rep of loan.repayments || []) {
        if ((rep.createdAt || '').slice(0, 7) === targetMonth) {
          totalRepaid += Number(rep.amount || 0);
          paymentsCount += 1;
        }
      }
    }

    return {
      month: targetMonth,
      totalLent: Number(totalLent.toFixed(2)),
      totalRepaid: Number(totalRepaid.toFixed(2)),
      loansCreatedCount,
      loansRepaidCount,
      paymentsCount,
      outstandingBalance: Number(outstandingBalance.toFixed(2)),
      overdueAmount: Number(overdueAmount.toFixed(2))
    };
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
    let loans = await readLoans();

    if (params?.search) {
      const q = params.search.trim().toLowerCase();
      if (q) {
        loans = loans.filter(
          (l) =>
            l.friendName.toLowerCase().includes(q) ||
            (l.description || '').toLowerCase().includes(q)
        );
      }
    }

    if (params?.status && params.status !== 'all') {
      if (params.status === 'overdue') {
        loans = loans.filter((l) => l.status === 'pending' && l.isOverdue);
      } else if (params.status === 'pending') {
        loans = loans.filter((l) => l.status === 'pending');
      } else if (params.status === 'repaid') {
        loans = loans.filter((l) => l.status === 'repaid');
      }
    }

    const sortBy = params?.sortBy || 'created_at';
    const sortOrder = (params?.sortOrder || 'desc').toLowerCase() === 'asc' ? 1 : -1;

    loans.sort((a, b) => {
      if (sortBy === 'amount') {
        return (a.amount - b.amount) * sortOrder;
      }
      if (sortBy === 'due_date' || sortBy === 'dueDate') {
        return a.dueDate.localeCompare(b.dueDate) * sortOrder;
      }
      return a.createdAt.localeCompare(b.createdAt) * sortOrder;
    });

    const total = loans.length;
    if (params?.page && params?.limit) {
      const start = (params.page - 1) * params.limit;
      const paged = loans.slice(start, start + params.limit);
      return {
        success: true,
        loans: paged,
        items: paged,
        pagination: { page: params.page, limit: params.limit, total }
      };
    }

    return { success: true, loans, items: loans };
  },

  async getLoanById(id: number): Promise<{ success: boolean; loan: Loan }> {
    const loans = await readLoans();
    const found = loans.find((l) => l.id === id);
    if (!found) {
      throw new Error('Loan not found.');
    }
    return { success: true, loan: found };
  },

  async createLoan(payload: CreateLoanPayload): Promise<{ success: boolean; loan: Loan }> {
    const loans = await readLoans();
    const id = await getNextId(STORAGE_KEYS.NEXT_LOAN_ID);

    let receiptPath: string | null = null;
    if (payload.receipt?.base64) {
      const mime = payload.receipt.type || 'image/jpeg';
      receiptPath = payload.receipt.base64.startsWith('data:')
        ? payload.receipt.base64
        : `data:${mime};base64,${payload.receipt.base64}`;
    } else if (payload.receipt?.uri) {
      receiptPath = payload.receipt.uri;
    }

    const newLoan: Loan = normalizeLoan({
      id,
      userId: 1,
      friendName: payload.friendName.trim(),
      amount: Number(payload.amount),
      paidAmount: 0,
      remainingAmount: Number(payload.amount),
      dueDate: payload.dueDate,
      status: 'pending',
      description: payload.description?.trim() || null,
      createdAt: new Date().toISOString(),
      repaidAt: null,
      receiptPath,
      isOverdue: false,
      repayments: []
    });

    await writeLoans([newLoan, ...loans]);
    return { success: true, loan: newLoan };
  },

  async updateLoan(
    id: number,
    payload: UpdateLoanPayload
  ): Promise<{ success: boolean; message: string; loan: Loan }> {
    const loans = await readLoans();
    const idx = loans.findIndex((l) => l.id === id);
    if (idx === -1) {
      throw new Error('Loan not found.');
    }

    const current = loans[idx];
    let receiptPath = current.receiptPath;

    if (payload.removeReceipt) {
      receiptPath = null;
    } else if (payload.receiptBase64) {
      const mime = payload.receiptMimeType || 'image/jpeg';
      receiptPath = payload.receiptBase64.startsWith('data:')
        ? payload.receiptBase64
        : `data:${mime};base64,${payload.receiptBase64}`;
    }

    const updatedAmount = payload.amount !== undefined ? Number(payload.amount) : current.amount;
    const remainingAmount = Math.max(0, Number((updatedAmount - current.paidAmount).toFixed(2)));
    const status = remainingAmount <= 0 ? 'repaid' : 'pending';

    const updatedLoan = normalizeLoan({
      ...current,
      friendName: payload.friendName !== undefined ? payload.friendName.trim() : current.friendName,
      amount: updatedAmount,
      remainingAmount,
      status,
      repaidAt: status === 'repaid' ? current.repaidAt || new Date().toISOString() : null,
      dueDate: payload.dueDate !== undefined ? payload.dueDate : current.dueDate,
      description: payload.description !== undefined ? payload.description : current.description,
      receiptPath
    });

    loans[idx] = updatedLoan;
    await writeLoans(loans);
    return { success: true, message: 'Loan updated.', loan: updatedLoan };
  },

  async markAsRepaid(
    id: number,
    payload?: RepayLoanPayload
  ): Promise<{ success: boolean; message: string; loan: Loan }> {
    const loans = await readLoans();
    const idx = loans.findIndex((l) => l.id === id);
    if (idx === -1) {
      throw new Error('Loan not found.');
    }

    const current = loans[idx];
    const payAmount =
      payload?.amount !== undefined ? Number(payload.amount) : current.remainingAmount;

    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      throw new Error('Repayment amount must be greater than zero.');
    }
    if (payAmount > current.remainingAmount + 0.001) {
      throw new Error('Repayment amount cannot exceed remaining balance.');
    }

    const repaymentId = await getNextId(STORAGE_KEYS.NEXT_REPAYMENT_ID);
    const nowIso = new Date().toISOString();
    const repayment: LoanRepayment = {
      id: repaymentId,
      loanId: id,
      amount: Number(payAmount.toFixed(2)),
      notes: payload?.notes?.trim() || null,
      createdAt: nowIso
    };

    const newPaidAmount = Number((current.paidAmount + repayment.amount).toFixed(2));
    const newRemaining = Math.max(0, Number((current.amount - newPaidAmount).toFixed(2)));
    const newStatus = newRemaining <= 0 ? 'repaid' : 'pending';

    const updatedLoan = normalizeLoan({
      ...current,
      paidAmount: newPaidAmount,
      remainingAmount: newRemaining,
      status: newStatus,
      repaidAt: newStatus === 'repaid' ? nowIso : null,
      repayments: [repayment, ...(current.repayments || [])]
    });

    loans[idx] = updatedLoan;
    await writeLoans(loans);
    return { success: true, message: 'Repayment recorded.', loan: updatedLoan };
  },

  async deleteLoan(id: number): Promise<{ success: boolean; message: string }> {
    const loans = await readLoans();
    const filtered = loans.filter((l) => l.id !== id);
    receiptCache.delete(id);
    await writeLoans(filtered);
    return { success: true, message: 'Loan deleted.' };
  },

  async uploadReceipt(
    loanId: number,
    file: { base64?: string; uri: string; name: string; type: string }
  ): Promise<{ success: boolean; loan: Loan }> {
    const loans = await readLoans();
    const idx = loans.findIndex((l) => l.id === loanId);
    if (idx === -1) {
      throw new Error('Loan not found.');
    }

    let receiptPath: string;
    if (file.base64) {
      const mime = file.type || 'image/jpeg';
      receiptPath = file.base64.startsWith('data:')
        ? file.base64
        : `data:${mime};base64,${file.base64}`;
    } else {
      receiptPath = file.uri;
    }

    const updatedLoan = normalizeLoan({
      ...loans[idx],
      receiptPath
    });

    loans[idx] = updatedLoan;
    await writeLoans(loans);
    return { success: true, loan: updatedLoan };
  },

  getReceiptUrl(loanId: number, _token?: string | null): string {
    return receiptCache.get(loanId) || '';
  },

  async getReceiptUrlAsync(loanId: number): Promise<string> {
    if (receiptCache.has(loanId)) {
      return receiptCache.get(loanId) || '';
    }
    const loans = await readLoans();
    const found = loans.find((l) => l.id === loanId);
    return found?.receiptPath || '';
  }
};
