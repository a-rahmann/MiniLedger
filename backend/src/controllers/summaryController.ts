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
}

export const summaryController = new SummaryController();
