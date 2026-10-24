export type LoanStatus = 'pending' | 'repaid';

export interface User {
  id: number;
  phoneNumber: string;
  name?: string | null;
  email?: string | null;
  profilePhoto?: string | null;
  createdAt: string;
}

export interface LoanRepayment {
  id: number;
  loanId: number;
  amount: number;
  notes?: string | null;
  createdAt: string;
}

export interface Loan {
  id: number;
  userId: number;
  friendName: string;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string; // YYYY-MM-DD
  status: LoanStatus;
  createdAt: string;
  repaidAt: string | null;
  receiptPath: string | null;
  description: string | null;
  isOverdue: boolean;
  repayments?: LoanRepayment[];
}

export interface CreateLoanDTO {
  friendName: string;
  amount: number;
  dueDate: string;
  description?: string | null;
  receiptPath?: string | null;
}

export interface UpdateLoanDTO {
  friendName?: string;
  amount?: number;
  dueDate?: string;
  description?: string | null;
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

export interface MonthlySummary {
  month: string; // YYYY-MM
  totalLent: number;
  totalRepaid: number;
  loansCreatedCount: number;
  loansRepaidCount: number;
  paymentsCount?: number;
  outstandingBalance: number;
  overdueAmount: number;
}

export interface ListLoansQuery {
  search?: string;
  status?: 'all' | 'pending' | 'overdue' | 'repaid';
  sortBy?: 'created_at' | 'due_date' | 'amount' | 'friend_name' | 'createdAt' | 'dueDate' | 'friendName';
  sortOrder?: 'asc' | 'desc' | 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

export interface PaginatedLoansResult {
  items: Loan[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface AuthUser {
  id: number;
  phoneNumber: string;
  name?: string | null;
  email?: string | null;
  profilePhoto?: string | null;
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
