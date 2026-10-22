import { query } from '../db';
import { CreateLoanDTO, Loan } from '../types';
import { validateAmount, validateDueDate, validateFriendName } from '../utils/validation';

export class LoanService {
  /**
   * Create a new loan record
   */
  public async createLoan(userId: number, dto: CreateLoanDTO): Promise<Loan> {
    // 1. Validate friend's name
    const nameResult = validateFriendName(dto.friendName);
    if (!nameResult.isValid || !nameResult.normalizedName) {
      const error = new Error(nameResult.error || 'Invalid friend name');
      (error as any).statusCode = 400;
      throw error;
    }

    // 2. Validate amount
    const amountResult = validateAmount(dto.amount);
    if (!amountResult.isValid) {
      const error = new Error(amountResult.error || 'Invalid amount');
      (error as any).statusCode = 400;
      throw error;
    }

    // 3. Validate due date
    const dateResult = validateDueDate(dto.dueDate);
    if (!dateResult.isValid || !dateResult.normalizedDate) {
      const error = new Error(dateResult.error || 'Invalid due date');
      (error as any).statusCode = 400;
      throw error;
    }

    // 4. Insert into database
    const res = await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status, receipt_path)
       VALUES ($1, $2, $3, $4, 'pending', $5)
       RETURNING id, user_id, friend_name, amount, due_date, status, created_at, repaid_at, receipt_path,
       (due_date < CURRENT_DATE) AS is_overdue`,
      [
        userId,
        nameResult.normalizedName,
        amountResult.parsedAmount,
        dateResult.normalizedDate,
        dto.receiptPath || null
      ]
    );

    return this.mapRowToLoan(res.rows[0]);
  }

  /**
   * List all loans for the authenticated user, ordered newest first
   */
  public async listLoans(userId: number): Promise<Loan[]> {
    const res = await query(
      `SELECT 
        id, 
        user_id, 
        friend_name, 
        amount, 
        due_date, 
        status, 
        created_at, 
        repaid_at, 
        receipt_path,
        CASE 
          WHEN status = 'pending' AND due_date < CURRENT_DATE THEN true 
          ELSE false 
        END AS is_overdue
       FROM loans
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.rows.map((row) => this.mapRowToLoan(row));
  }

  /**
   * Get a single loan by ID, strictly checking user ownership
   */
  public async getLoanById(userId: number, loanId: number): Promise<Loan> {
    if (isNaN(loanId) || loanId <= 0) {
      const error = new Error('Invalid loan ID.');
      (error as any).statusCode = 400;
      throw error;
    }

    const res = await query(
      `SELECT 
        id, 
        user_id, 
        friend_name, 
        amount, 
        due_date, 
        status, 
        created_at, 
        repaid_at, 
        receipt_path,
        CASE 
          WHEN status = 'pending' AND due_date < CURRENT_DATE THEN true 
          ELSE false 
        END AS is_overdue
       FROM loans
       WHERE id = $1 AND user_id = $2`,
      [loanId, userId]
    );

    if (res.rows.length === 0) {
      const error = new Error('Loan not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    return this.mapRowToLoan(res.rows[0]);
  }

  /**
   * Mark a loan as repaid
   */
  public async markAsRepaid(userId: number, loanId: number): Promise<Loan> {
    if (isNaN(loanId) || loanId <= 0) {
      const error = new Error('Invalid loan ID.');
      (error as any).statusCode = 400;
      throw error;
    }

    // First check existence & ownership
    const checkRes = await query(
      'SELECT id, status FROM loans WHERE id = $1 AND user_id = $2',
      [loanId, userId]
    );

    if (checkRes.rows.length === 0) {
      const error = new Error('Loan not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    if (checkRes.rows[0].status === 'repaid') {
      const error = new Error('This loan has already been marked as repaid.');
      (error as any).statusCode = 400;
      throw error;
    }

    const updateRes = await query(
      `UPDATE loans
       SET status = 'repaid', repaid_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, friend_name, amount, due_date, status, created_at, repaid_at, receipt_path,
       false AS is_overdue`,
      [loanId, userId]
    );

    return this.mapRowToLoan(updateRes.rows[0]);
  }

  /**
   * Attach receipt image path to an existing loan
   */
  public async attachReceipt(userId: number, loanId: number, receiptPath: string): Promise<Loan> {
    const loan = await this.getLoanById(userId, loanId);

    const updateRes = await query(
      `UPDATE loans
       SET receipt_path = $1
       WHERE id = $2 AND user_id = $3
       RETURNING id, user_id, friend_name, amount, due_date, status, created_at, repaid_at, receipt_path,
       CASE 
         WHEN status = 'pending' AND due_date < CURRENT_DATE THEN true 
         ELSE false 
       END AS is_overdue`,
      [receiptPath, loanId, userId]
    );

    return this.mapRowToLoan(updateRes.rows[0]);
  }

  /**
   * Helper to format a database row into a standardized Loan interface
   */
  private mapRowToLoan(row: any): Loan {
    // Format date string as YYYY-MM-DD
    let formattedDueDate = '';
    if (row.due_date instanceof Date) {
      formattedDueDate = row.due_date.toISOString().split('T')[0];
    } else if (typeof row.due_date === 'string') {
      formattedDueDate = row.due_date.split('T')[0];
    }

    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      friendName: row.friend_name,
      amount: parseFloat(row.amount),
      dueDate: formattedDueDate,
      status: row.status,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
      repaidAt: row.repaid_at ? (row.repaid_at instanceof Date ? row.repaid_at.toISOString() : row.repaid_at) : null,
      receiptPath: row.receipt_path || null,
      isOverdue: Boolean(row.is_overdue)
    };
  }
}

export const loanService = new LoanService();
