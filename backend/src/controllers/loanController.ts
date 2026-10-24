import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { loanService } from '../services/loanService';
import { config } from '../config';

export class LoanController {
  public async createLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { friendName, amount, dueDate, description } = req.body;
      let receiptPath = req.file ? req.file.filename : req.body.receiptPath;

      // Handle base64 image upload if provided
      if (!receiptPath && req.body.receiptBase64) {
        try {
          const base64Data = req.body.receiptBase64.replace(/^data:image\/\w+;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');

          let ext = '.jpg';
          if (req.body.receiptMimeType?.includes('png')) ext = '.png';
          else if (req.body.receiptMimeType?.includes('webp')) ext = '.webp';
          else if (req.body.receiptFileName) {
            const parsedExt = path.extname(req.body.receiptFileName).toLowerCase();
            if (parsedExt) ext = parsedExt;
          }

          const randomHex = crypto.randomBytes(16).toString('hex');
          const safeFilename = `${Date.now()}-${randomHex}${ext}`;
          const filePath = path.join(config.uploadDir, safeFilename);

          if (!fs.existsSync(config.uploadDir)) {
            fs.mkdirSync(config.uploadDir, { recursive: true });
          }
          fs.writeFileSync(filePath, buffer);
          receiptPath = safeFilename;
        } catch (base64Err) {
          console.warn('[LoanController] Error decoding base64 receipt:', base64Err);
        }
      }

      const loan = await loanService.createLoan(userId, {
        friendName,
        amount,
        dueDate,
        description,
        receiptPath
      });

      res.status(201).json({
        success: true,
        loan
      });
    } catch (error) {
      next(error);
    }
  }

  public async updateLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loanId = parseInt(req.params.id, 10);
      const { friendName, amount, dueDate, description, removeReceipt } = req.body;

      let receiptPath: string | null | undefined = undefined;

      if (removeReceipt === true) {
        receiptPath = null;
      } else if (req.body.receiptBase64) {
        try {
          const base64Data = req.body.receiptBase64.replace(/^data:image\/\w+;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');

          let ext = '.jpg';
          if (req.body.receiptMimeType?.includes('png')) ext = '.png';
          else if (req.body.receiptMimeType?.includes('webp')) ext = '.webp';
          else if (req.body.receiptFileName) {
            const parsedExt = path.extname(req.body.receiptFileName).toLowerCase();
            if (parsedExt) ext = parsedExt;
          }

          const randomHex = crypto.randomBytes(16).toString('hex');
          const safeFilename = `${Date.now()}-${randomHex}${ext}`;
          const filePath = path.join(config.uploadDir, safeFilename);

          if (!fs.existsSync(config.uploadDir)) {
            fs.mkdirSync(config.uploadDir, { recursive: true });
          }
          fs.writeFileSync(filePath, buffer);
          receiptPath = safeFilename;
        } catch (base64Err) {
          console.warn('[LoanController] Error decoding base64 receipt for update:', base64Err);
        }
      }

      const loan = await loanService.updateLoan(userId, loanId, {
        friendName,
        amount,
        dueDate,
        description,
        ...(receiptPath !== undefined ? { receiptPath } : {})
      });

      res.status(200).json({
        success: true,
        message: 'Loan updated successfully',
        loan
      });
    } catch (error) {
      next(error);
    }
  }

  public async listLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { search, status, sortBy, sortOrder, page, limit } = req.query;

      const result = await loanService.listLoans(userId, {
        search: typeof search === 'string' ? search : undefined,
        status: typeof status === 'string' ? (status as any) : undefined,
        sortBy: typeof sortBy === 'string' ? (sortBy as any) : undefined,
        sortOrder: typeof sortOrder === 'string' ? (sortOrder as any) : undefined,
        page: page ? parseInt(String(page), 10) : undefined,
        limit: limit ? parseInt(String(limit), 10) : undefined
      });

      res.status(200).json({
        success: true,
        loans: result.items,
        items: result.items,
        pagination: result.pagination
      });
    } catch (error) {
      next(error);
    }
  }

  public async getLoanById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loanId = parseInt(req.params.id, 10);
      const loan = await loanService.getLoanById(userId, loanId);

      res.status(200).json({
        success: true,
        loan
      });
    } catch (error) {
      next(error);
    }
  }

  public async markAsRepaid(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loanId = parseInt(req.params.id, 10);
      const { amount, notes } = req.body || {};
      const parsedAmount = amount !== undefined && amount !== null && amount !== '' ? parseFloat(amount) : undefined;

      const updatedLoan = await loanService.markAsRepaid(userId, loanId, {
        amount: parsedAmount,
        notes: notes ? String(notes) : undefined
      });

      res.status(200).json({
        success: true,
        message: updatedLoan.status === 'repaid' ? 'Loan settled in full.' : 'Installment payment recorded successfully.',
        loan: updatedLoan
      });
    } catch (error) {
      next(error);
    }
  }

  public async uploadReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loanId = parseInt(req.params.id, 10);

      let filename = req.file ? req.file.filename : undefined;

      if (!filename && req.body.receiptBase64) {
        try {
          const base64Data = req.body.receiptBase64.replace(/^data:image\/\w+;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');

          let ext = '.jpg';
          if (req.body.receiptMimeType?.includes('png')) ext = '.png';
          else if (req.body.receiptMimeType?.includes('webp')) ext = '.webp';
          else if (req.body.receiptFileName) {
            const parsedExt = path.extname(req.body.receiptFileName).toLowerCase();
            if (parsedExt) ext = parsedExt;
          }

          const randomHex = crypto.randomBytes(16).toString('hex');
          const safeFilename = `${Date.now()}-${randomHex}${ext}`;
          const filePath = path.join(config.uploadDir, safeFilename);

          if (!fs.existsSync(config.uploadDir)) {
            fs.mkdirSync(config.uploadDir, { recursive: true });
          }
          fs.writeFileSync(filePath, buffer);
          filename = safeFilename;
        } catch (base64Err) {
          console.warn('[LoanController] Error decoding base64 receipt:', base64Err);
        }
      }

      if (!filename) {
        res.status(400).json({
          success: false,
          error: { message: 'No receipt image provided.' }
        });
        return;
      }

      const updatedLoan = await loanService.attachReceipt(userId, loanId, filename);

      res.status(200).json({
        success: true,
        message: 'Receipt uploaded successfully.',
        loan: updatedLoan
      });
    } catch (error) {
      next(error);
    }
  }

  public async deleteLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loanId = parseInt(req.params.id, 10);
      await loanService.deleteLoan(userId, loanId);

      res.status(200).json({
        success: true,
        message: 'Loan entry deleted successfully.'
      });
    } catch (error) {
      next(error);
    }
  }

  public async getReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loanId = parseInt(req.params.id, 10);
      const loan = await loanService.getLoanById(userId, loanId);

      if (!loan.receiptPath) {
        res.status(404).json({
          success: false,
          error: { message: 'No receipt attached to this loan.' }
        });
        return;
      }

      const safeFilename = path.basename(loan.receiptPath);
      const filePath = path.join(config.uploadDir, safeFilename);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({
          success: false,
          error: { message: 'Receipt file not found on server.' }
        });
        return;
      }

      const ext = path.extname(safeFilename).toLowerCase();
      if (ext === '.jpg' || ext === '.jpeg') {
        res.setHeader('Content-Type', 'image/jpeg');
      } else if (ext === '.png') {
        res.setHeader('Content-Type', 'image/png');
      } else if (ext === '.webp') {
        res.setHeader('Content-Type', 'image/webp');
      }
      res.setHeader('Cache-Control', 'private, max-age=86400');

      res.sendFile(filePath);
    } catch (error) {
      next(error);
    }
  }
}

export const loanController = new LoanController();
