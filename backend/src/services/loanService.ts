import fs from 'fs';
import path from 'path';
import { query, withTransaction } from '../db';
import { CreateLoanDTO, Loan, UpdateLoanDTO, ListLoansQuery, PaginatedLoansResult } from '../types';
import { validateAmount, validateDueDate, validateFriendName } from '../utils/validation';
import { config } from '../config';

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
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status, description, receipt_path)
       VALUES ($1, $2, $3, $4, 'pending', $5, $6)
       RETURNING id, user_id, friend_name, amount, paid_amount, due_date, status, description, created_at, repaid_at, receipt_path,
       (due_date < CURRENT_DATE) AS is_overdue`,
      [
        userId,
        nameResult.normalizedName,
        amountResult.parsedAmount,
        dateResult.normalizedDate,
        dto.description?.trim() || null,
        dto.receiptPath || null
      ]
    );

    return this.mapRowToLoan(res.rows[0]);
  }

  /**
   * List loans for the authenticated user with search, status filtering, sorting, and pagination
   */
  public async listLoans(userId: number, options: ListLoansQuery = {}): Promise<PaginatedLoansResult> {
    const conditions: string[] = ['user_id = $1'];
    const params: any[] = [userId];

    // Search by friend's name (case-insensitive)
    if (options.search && options.search.trim()) {
      params.push(`%${options.search.trim().toLowerCase()}%`);
      conditions.push(`LOWER(friend_name) LIKE $${params.length}`);
    }

    // Status filter
    if (options.status && options.status !== 'all') {
      const s = options.status.toLowerCase();
      if (s === 'pending') {
        conditions.push("status = 'pending' AND due_date >= CURRENT_DATE");
      } else if (s === 'overdue') {
        conditions.push("status = 'pending' AND due_date < CURRENT_DATE");
      } else if (s === 'repaid') {
        conditions.push("status = 'repaid'");
      }
    }

    // Whitelist permitted sort columns and directions
    const sortColumns: Record<string, string> = {
      created_at: 'created_at',
      createdAt: 'created_at',
      due_date: 'due_date',
      dueDate: 'due_date',
      amount: 'amount',
      friend_name: 'friend_name',
      friendName: 'friend_name'
    };

    const sortColumn = (options.sortBy && sortColumns[options.sortBy]) || 'created_at';
    const sortDirection = options.sortOrder?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Count total items
    const countSql = `SELECT COUNT(*)::int AS total FROM loans WHERE ${conditions.join(' AND ')}`;
    const countRes = await query(countSql, params);
    const totalItems = Number(countRes.rows[0]?.total || 0);

    // Pagination
    const page = options.page && options.page > 0 ? Number(options.page) : 1;
    const limit = options.limit && options.limit > 0 ? Math.min(100, Number(options.limit)) : 100;
    const offset = (page - 1) * limit;

    const dataParams = [...params];
    dataParams.push(limit);
    const limitParam = dataParams.length;
    dataParams.push(offset);
    const offsetParam = dataParams.length;

    const sql = `SELECT 
      id, 
      user_id, 
      friend_name, 
      amount, 
      COALESCE(paid_amount, 0) AS paid_amount,
      due_date, 
      status, 
      description,
      created_at, 
      repaid_at, 
      receipt_path,
      CASE 
        WHEN status = 'pending' AND due_date < CURRENT_DATE THEN true 
        ELSE false 
      END AS is_overdue
     FROM loans
     WHERE ${conditions.join(' AND ')}
     ORDER BY ${sortColumn} ${sortDirection}
     LIMIT $${limitParam} OFFSET $${offsetParam}`;

    const res = await query(sql, dataParams);
    const items = res.rows.map((row) => this.mapRowToLoan(row));

    // Batch fetch repayments for returned loans to support recent activity feed
    if (items.length > 0) {
      try {
        const loanIds = items.map((l) => l.id);
        const repRes = await query(
          `SELECT id, loan_id, amount, notes, created_at 
           FROM loan_repayments 
           WHERE loan_id = ANY($1::int[]) 
           ORDER BY created_at DESC`,
          [loanIds]
        );
        const repMap = new Map<number, any[]>();
        for (const r of repRes.rows) {
          const lId = Number(r.loan_id);
          if (!repMap.has(lId)) {
            repMap.set(lId, []);
          }
          repMap.get(lId)!.push({
            id: Number(r.id),
            loanId: lId,
            amount: parseFloat(r.amount),
            notes: r.notes || null,
            createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at
          });
        }
        for (const item of items) {
          item.repayments = repMap.get(item.id) || [];
        }
      } catch (repErr) {
        console.warn('[LoanService] Could not batch fetch repayments for listLoans:', repErr);
      }
    }

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit) || 1
      }
    };
  }

  /**
   * Get a single loan by ID, strictly checking user ownership and returning repayment history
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
        COALESCE(paid_amount, 0) AS paid_amount,
        due_date, 
        status, 
        description,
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

    const loan = this.mapRowToLoan(res.rows[0]);

    // Fetch installment repayment history
    try {
      const repaymentsRes = await query(
        `SELECT id, loan_id, amount, notes, created_at 
         FROM loan_repayments 
         WHERE loan_id = $1 
         ORDER BY created_at DESC`,
        [loanId]
      );
      loan.repayments = repaymentsRes.rows.map((r: any) => ({
        id: Number(r.id),
        loanId: Number(r.loan_id),
        amount: parseFloat(r.amount),
        notes: r.notes || null,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at
      }));
    } catch (repErr) {
      console.warn('[LoanService] Could not fetch repayments:', repErr);
      loan.repayments = [];
    }

    return loan;
  }

  /**
   * Record repayment for a loan (Option 1: Full repayment, Option 2: Installment repayment)
   */
  public async markAsRepaid(
    userId: number,
    loanId: number,
    payment?: { amount?: number; notes?: string }
  ): Promise<Loan> {
    if (isNaN(loanId) || loanId <= 0) {
      const error = new Error('Invalid loan ID.');
      (error as any).statusCode = 400;
      throw error;
    }

    return await withTransaction(async (client) => {
      // 1. Lock loan record for update to prevent race conditions and duplicate repayments
      const checkRes = await client.query(
        'SELECT id, amount, COALESCE(paid_amount, 0) AS paid_amount, status FROM loans WHERE id = $1 AND user_id = $2 FOR UPDATE',
        [loanId, userId]
      );

      if (checkRes.rows.length === 0) {
        const error = new Error('Loan not found.');
        (error as any).statusCode = 404;
        throw error;
      }

      const row = checkRes.rows[0];
      if (row.status === 'repaid') {
        const error = new Error('This loan has already been marked as repaid.');
        (error as any).statusCode = 400;
        throw error;
      }

      const totalAmount = parseFloat(row.amount);
      const currentPaid = parseFloat(row.paid_amount || 0);
      const remaining = Math.max(0, parseFloat((totalAmount - currentPaid).toFixed(2)));

      // Determine repayment amount: full if not specified or >= remaining, else partial
      let payAmount = remaining;
      if (payment?.amount !== undefined && payment.amount !== null && !isNaN(payment.amount)) {
        if (payment.amount <= 0) {
          const error = new Error('Repayment amount must be greater than zero.');
          (error as any).statusCode = 400;
          throw error;
        }
        payAmount = Math.min(parseFloat(payment.amount.toFixed(2)), remaining);
      }

      const newPaid = parseFloat((currentPaid + payAmount).toFixed(2));
      const isFullySettled = newPaid >= totalAmount;
      const repaymentNote = payment?.notes?.trim() || (isFullySettled ? 'Full settlement' : 'Installment payment');

      // 2. Insert repayment record into loan_repayments table atomically
      await client.query(
        `INSERT INTO loan_repayments (loan_id, amount, notes)
         VALUES ($1, $2, $3)`,
        [loanId, payAmount, repaymentNote]
      );

      // 3. Update loan record atomically
      if (isFullySettled) {
        await client.query(
          `UPDATE loans
           SET paid_amount = $1,
               status = 'repaid',
               repaid_at = CURRENT_TIMESTAMP
           WHERE id = $2 AND user_id = $3`,
          [newPaid, loanId, userId]
        );
      } else {
        await client.query(
          `UPDATE loans
           SET paid_amount = $1,
               status = 'pending'
           WHERE id = $2 AND user_id = $3`,
          [newPaid, loanId, userId]
        );
      }

      return this.getLoanById(userId, loanId);
    });
  }

  /**
   * Attach receipt image path to an existing loan
   */
  public async attachReceipt(userId: number, loanId: number, receiptPath: string): Promise<Loan> {
    await this.getLoanById(userId, loanId);

    const updateRes = await query(
      `UPDATE loans
       SET receipt_path = $1
       WHERE id = $2 AND user_id = $3
       RETURNING id, user_id, friend_name, amount, COALESCE(paid_amount, 0) AS paid_amount, due_date, status, description, created_at, repaid_at, receipt_path,
       CASE 
         WHEN status = 'pending' AND due_date < CURRENT_DATE THEN true 
         ELSE false 
       END AS is_overdue`,
      [receiptPath, loanId, userId]
    );

    return this.mapRowToLoan(updateRes.rows[0]);
  }

  /**
   * Update an existing loan
   */
  public async updateLoan(userId: number, loanId: number, dto: any): Promise<Loan> {
    const existing = await this.getLoanById(userId, loanId);

    let friendName = existing.friendName;
    if (dto.friendName !== undefined && dto.friendName !== null) {
      const nameRes = validateFriendName(dto.friendName);
      if (!nameRes.isValid || !nameRes.normalizedName) {
        const error = new Error(nameRes.error || 'Invalid friend name');
        (error as any).statusCode = 400;
        throw error;
      }
      friendName = nameRes.normalizedName;
    }

    let amount = existing.amount;
    if (dto.amount !== undefined && dto.amount !== null) {
      const amountRes = validateAmount(dto.amount);
      if (!amountRes.isValid) {
        const error = new Error(amountRes.error || 'Invalid amount');
        (error as any).statusCode = 400;
        throw error;
      }
      amount = amountRes.parsedAmount!;
    }

    let dueDate = existing.dueDate;
    if (dto.dueDate !== undefined && dto.dueDate !== null) {
      const dateRes = validateDueDate(dto.dueDate);
      if (!dateRes.isValid || !dateRes.normalizedDate) {
        const error = new Error(dateRes.error || 'Invalid due date');
        (error as any).statusCode = 400;
        throw error;
      }
      dueDate = dateRes.normalizedDate;
    }

    const description = dto.description !== undefined ? (dto.description ? String(dto.description).trim() : null) : existing.description;
    const receiptPath = dto.receiptPath !== undefined ? dto.receiptPath : existing.receiptPath;

    const res = await query(
      `UPDATE loans
       SET friend_name = $1, amount = $2, due_date = $3, description = $4, receipt_path = $5
       WHERE id = $6 AND user_id = $7
       RETURNING id, user_id, friend_name, amount, COALESCE(paid_amount, 0) AS paid_amount, due_date, status, description, created_at, repaid_at, receipt_path,
       CASE 
         WHEN status = 'pending' AND due_date < CURRENT_DATE THEN true 
         ELSE false 
       END AS is_overdue`,
      [friendName, amount, dueDate, description, receiptPath, loanId, userId]
    );

    return this.mapRowToLoan(res.rows[0]);
  }

  /**
   * Delete a loan record and its receipt file if present
   */
  public async deleteLoan(userId: number, loanId: number): Promise<{ id: number }> {
    const loan = await this.getLoanById(userId, loanId);

    // Delete receipt file from uploads if present
    if (loan.receiptPath) {
      try {
        const safeFilename = path.basename(loan.receiptPath);
        const filePath = path.join(config.uploadDir, safeFilename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch (err) {
        console.warn('[LoanService] Failed to clean up receipt file:', err);
      }
    }

    await query(
      'DELETE FROM loans WHERE id = $1 AND user_id = $2',
      [loanId, userId]
    );

    return { id: loanId };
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

    const amount = parseFloat(row.amount);
    const paidAmount = parseFloat(row.paid_amount || 0);
    const remainingAmount = Math.max(0, parseFloat((amount - paidAmount).toFixed(2)));

    return {
      id: Number(row.id),
      userId: Number(row.user_id),
      friendName: row.friend_name,
      amount,
      paidAmount,
      remainingAmount,
      dueDate: formattedDueDate,
      status: row.status,
      description: row.description || null,
      createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
      repaidAt: row.repaid_at ? (row.repaid_at instanceof Date ? row.repaid_at.toISOString() : row.repaid_at) : null,
      receiptPath: row.receipt_path || null,
      isOverdue: Boolean(row.is_overdue)
    };
  }
}

export const loanService = new LoanService();
