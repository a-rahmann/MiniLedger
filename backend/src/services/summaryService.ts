import { query } from '../db';
import { FinancialSummary } from '../types';

export class SummaryService {
  /**
   * Calculate financial summary for the authenticated user using database aggregates
   */
  public async getSummary(userId: number): Promise<FinancialSummary> {
    const res = await query(
      `SELECT
        COALESCE(SUM(amount), 0) AS total_lent,
        COALESCE(SUM(CASE WHEN status = 'repaid' THEN amount ELSE 0 END), 0) AS total_repaid,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS outstanding_balance,
        COALESCE(SUM(CASE WHEN status = 'pending' AND due_date < CURRENT_DATE THEN amount ELSE 0 END), 0) AS overdue_amount,
        COUNT(*)::int AS loan_count,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0)::int AS pending_count,
        COALESCE(SUM(CASE WHEN status = 'repaid' THEN 1 ELSE 0 END), 0)::int AS repaid_count
       FROM loans
       WHERE user_id = $1`,
      [userId]
    );

    const row = res.rows[0];

    return {
      totalLent: parseFloat(Number(row.total_lent).toFixed(2)),
      totalRepaid: parseFloat(Number(row.total_repaid).toFixed(2)),
      outstandingBalance: parseFloat(Number(row.outstanding_balance).toFixed(2)),
      overdueAmount: parseFloat(Number(row.overdue_amount).toFixed(2)),
      loanCount: Number(row.loan_count),
      pendingCount: Number(row.pending_count),
      repaidCount: Number(row.repaid_count)
    };
  }
}

export const summaryService = new SummaryService();
