import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/authService';

export class AuthController {
  public async requestOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { phoneNumber } = req.body;
      const result = await authService.requestOtp(phoneNumber);

      res.status(200).json({
        success: true,
        message: result.message,
        data: {
          phoneNumber: result.normalizedPhone
        }
      });
    } catch (error) {
      next(error);
    }
  }

  public async verifyOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { phoneNumber, otp } = req.body;
      const result = await authService.verifyOtp(phoneNumber, otp);

      res.status(200).json({
        success: true,
        token: result.token,
        user: result.user
      });
    } catch (error) {
      next(error);
    }
  }

  public async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const user = await authService.getUserById(userId);

      res.status(200).json({
        success: true,
        user
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
