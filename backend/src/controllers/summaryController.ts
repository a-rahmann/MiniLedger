import { Request, Response, NextFunction } from 'express';
import { summaryService } from '../services/summaryService';

export class SummaryController {
  public async getSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const summary = await summaryService.getSummary(userId);

      // Return direct summary object matching prompt specification
      res.status(200).json(summary);
    } catch (error) {
      next(error);
    }
  }

  public async getMonthlySummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      let month = req.query.month as string;

      if (!month) {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        month = `${yyyy}-${mm}`;
      }

      const monthlySummary = await summaryService.getMonthlySummary(userId, month);
      res.status(200).json(monthlySummary);
    } catch (error) {
      next(error);
    }
  }
}

export const summaryController = new SummaryController();
