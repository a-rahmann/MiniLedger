import { query } from '../db';
import { FinancialSummary, MonthlySummary } from '../types';

export class SummaryService {
  /**
   * Calculate financial summary for the authenticated user using database aggregates
   */
  public async getSummary(userId: number): Promise<FinancialSummary> {
    const res = await query(
      `SELECT
        COALESCE(SUM(amount), 0) AS total_lent,
        COALESCE(SUM(CASE WHEN status = 'repaid' THEN GREATEST(amount, COALESCE(paid_amount, 0)) ELSE COALESCE(paid_amount, 0) END), 0) AS total_repaid,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN GREATEST(0, amount - COALESCE(paid_amount, 0)) ELSE 0 END), 0) AS outstanding_balance,
        COALESCE(SUM(CASE WHEN status = 'pending' AND due_date < CURRENT_DATE THEN GREATEST(0, amount - COALESCE(paid_amount, 0)) ELSE 0 END), 0) AS overdue_amount,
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

  /**
   * Calculate monthly financial summary for a specific month (YYYY-MM).
   * Accurately tracks all payments made in that month (both partial installments and full repayments).
   */
  public async getMonthlySummary(userId: number, monthStr: string): Promise<MonthlySummary> {
    const monthRegex = /^\d{4}-\d{2}$/;
    if (!monthRegex.test(monthStr)) {
      const error = new Error('Invalid month format. Expected format: YYYY-MM');
      (error as any).statusCode = 400;
      throw error;
    }

    const [yearStr, monthNumStr] = monthStr.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthNumStr, 10);

    if (month < 1 || month > 12) {
      const error = new Error('Invalid month value. Must be between 01 and 12.');
      (error as any).statusCode = 400;
      throw error;
    }

    const startOfMonth = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const startOfNextMonth = new Date(Date.UTC(nextYear, nextMonth - 1, 1, 0, 0, 0));
    const startIso = startOfMonth.toISOString();
    const nextIso = startOfNextMonth.toISOString();

    // 1. Query loans for monthly lent, current outstanding, overdue, and settled loans in this month
    const loansRes = await query(
      `SELECT
        COALESCE(SUM(CASE WHEN created_at >= $2 AND created_at < $3 THEN amount ELSE 0 END), 0) AS monthly_lent,
        COALESCE(SUM(CASE WHEN created_at >= $2 AND created_at < $3 THEN 1 ELSE 0 END), 0)::int AS loans_created_count,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN GREATEST(0, amount - COALESCE(paid_amount, 0)) ELSE 0 END), 0) AS outstanding_balance,
        COALESCE(SUM(CASE WHEN status = 'pending' AND due_date < CURRENT_DATE THEN GREATEST(0, amount - COALESCE(paid_amount, 0)) ELSE 0 END), 0) AS overdue_amount,
        COALESCE(SUM(CASE WHEN status = 'repaid' AND repaid_at >= $2 AND repaid_at < $3 THEN 1 ELSE 0 END), 0)::int AS loans_repaid_count
       FROM loans
       WHERE user_id = $1`,
      [userId, startIso, nextIso]
    );

    // 2. Query all repayment transactions recorded in this month from loan_repayments table
    // (This captures every installment payment and full repayment made in this month)
    let repaymentsSum = 0;
    let paymentsCount = 0;
    try {
      const repRes = await query(
        `SELECT
          COALESCE(SUM(lr.amount), 0) AS total_repaid,
          COUNT(lr.id)::int AS payment_count
         FROM loan_repayments lr
         JOIN loans l ON lr.loan_id = l.id
         WHERE l.user_id = $1
           AND lr.created_at >= $2
           AND lr.created_at < $3`,
        [userId, startIso, nextIso]
      );
      repaymentsSum = parseFloat(Number(repRes.rows[0]?.total_repaid || 0).toFixed(2));
      paymentsCount = Number(repRes.rows[0]?.payment_count || 0);
    } catch (repErr) {
      console.warn('[SummaryService] loan_repayments query warning:', repErr);
    }

    // 3. Fallback for loans marked repaid directly (e.g. legacy/test data without loan_repayments rows)
    let legacyRepaidSum = 0;
    try {
      const legacyRes = await query(
        `SELECT
          COALESCE(SUM(CASE WHEN status = 'repaid' THEN GREATEST(amount, COALESCE(paid_amount, 0)) ELSE COALESCE(paid_amount, 0) END), 0) AS legacy_repaid
         FROM loans l
         WHERE l.user_id = $1
           AND l.repaid_at >= $2
           AND l.repaid_at < $3
           AND NOT EXISTS (SELECT 1 FROM loan_repayments lr WHERE lr.loan_id = l.id)`,
        [userId, startIso, nextIso]
      );
      legacyRepaidSum = parseFloat(Number(legacyRes.rows[0]?.legacy_repaid || 0).toFixed(2));
    } catch (legErr) {
      console.warn('[SummaryService] legacy loans fallback warning:', legErr);
    }

    const totalCollected = parseFloat((repaymentsSum + legacyRepaidSum).toFixed(2));
    const loansRow = loansRes.rows[0];

    return {
      month: monthStr,
      totalLent: parseFloat(Number(loansRow.monthly_lent).toFixed(2)),
      totalRepaid: totalCollected,
      loansCreatedCount: Number(loansRow.loans_created_count || 0),
      loansRepaidCount: Number(loansRow.loans_repaid_count || 0),
      paymentsCount: paymentsCount,
      outstandingBalance: parseFloat(Number(loansRow.outstanding_balance).toFixed(2)),
      overdueAmount: parseFloat(Number(loansRow.overdue_amount).toFixed(2))
    };
  }
}

export const summaryService = new SummaryService();
