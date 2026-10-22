export type LoanStatus = 'pending' | 'repaid';

export interface User {
  id: number;
  phoneNumber: string;
  createdAt: string;
}

export interface Loan {
  id: number;
  userId: number;
  friendName: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  status: LoanStatus;
  createdAt: string;
  repaidAt: string | null;
  receiptPath: string | null;
  isOverdue: boolean;
}

export interface CreateLoanDTO {
  friendName: string;
  amount: number;
  dueDate: string;
  receiptPath?: string | null;
}

export interface FinancialSummary {
  totalLent: number;
  totalRepaid: number;
  outstandingBalance: number;
  overdueAmount: number;
  loanCount: number;
  pendingCount: number;
  repaidCount: number;
}

export interface AuthUser {
  id: number;
  phoneNumber: string;
}

export interface JwtUserPayload {
  userId: number;
  phoneNumber: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    message: string;
    details?: unknown;
  };
}
