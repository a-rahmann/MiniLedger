export type LoanStatus = 'pending' | 'repaid';

export interface User {
  id: number;
  phoneNumber: string;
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

export interface FinancialSummary {
  totalLent: number;
  totalRepaid: number;
  outstandingBalance: number;
  overdueAmount: number;
  loanCount: number;
  pendingCount: number;
  repaidCount: number;
}

export interface CreateLoanPayload {
  friendName: string;
  amount: number;
  dueDate: string;
  receipt?: {
    uri: string;
    name: string;
    type: string;
  };
}

export type RootStackParamList = {
  Login: undefined;
  Otp: { phoneNumber: string };
  Dashboard: undefined;
  AddLoan: undefined;
};
