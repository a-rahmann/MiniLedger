import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { loanService } from '../services/loanService';
import { config } from '../config';

export class LoanController {
  public async createLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { friendName, amount, dueDate } = req.body;
      const receiptPath = req.file ? req.file.filename : req.body.receiptPath;

      const loan = await loanService.createLoan(userId, {
        friendName,
        amount,
        dueDate,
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

  public async listLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const loans = await loanService.listLoans(userId);

      res.status(200).json({
        success: true,
        loans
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
      const updatedLoan = await loanService.markAsRepaid(userId, loanId);

      res.status(200).json({
        success: true,
        message: 'Loan marked as repaid successfully.',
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

      if (!req.file) {
        res.status(400).json({
          success: false,
          error: { message: 'No receipt image provided.' }
        });
        return;
      }

      const updatedLoan = await loanService.attachReceipt(userId, loanId, req.file.filename);

      res.status(200).json({
        success: true,
        message: 'Receipt uploaded successfully.',
        loan: updatedLoan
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

      res.sendFile(filePath);
    } catch (error) {
      next(error);
    }
  }
}

export const loanController = new LoanController();
