export type LoanStatus = 'pending' | 'repaid';

export interface User {
  id: number;
  phoneNumber: string;
  name?: string | null;
  email?: string | null;
  profilePhoto?: string | null;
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
  description: string | null;
  createdAt: string;
  repaidAt: string | null;
  receiptPath: string | null;
  isOverdue: boolean;
  repayments?: LoanRepayment[];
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

export interface CreateLoanPayload {
  friendName: string;
  amount: number;
  dueDate: string;
  description?: string;
  receipt?: {
    base64?: string;
    uri: string;
    name: string;
    type: string;
  };
}

export interface UpdateLoanPayload {
  friendName?: string;
  amount?: number;
  dueDate?: string;
  description?: string | null;
  receiptBase64?: string;
  receiptMimeType?: string;
  receiptFileName?: string;
  removeReceipt?: boolean;
}

export type SortOption =
  | 'newest'
  | 'oldest'
  | 'dueDateAsc'
  | 'dueDateDesc'
  | 'amountDesc'
  | 'amountAsc';

export interface UpdateProfilePayload {
  name?: string;
  email?: string;
  profilePhotoBase64?: string;
  removeProfilePhoto?: boolean;
}

export interface RepayLoanPayload {
  amount?: number;
  notes?: string;
}

export interface CurrencyItem {
  code: string;
  symbol: string;
  name: string;
  flag: string;
}

export type RootStackParamList = {
  Login: undefined;
  Otp: { phoneNumber: string; devMockOtp?: string };
  Main: { initialTab?: 'dashboard' | 'insights' | 'calculator' | 'history' } | undefined;
  Dashboard: undefined;
  AddLoan: { initialAmount?: number } | undefined;
  LoanDetails: { loanId: number };
  Insights: undefined;
};
