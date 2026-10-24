import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/authService';

import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { config } from '../config';

export class AuthController {
  public async requestOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { phoneNumber } = req.body;
      const result = await authService.requestOtp(phoneNumber);

      res.status(200).json({
        success: true,
        message: result.message,
        data: {
          phoneNumber: result.normalizedPhone,
          devMockOtp: result.otp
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

  public async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { name, email, profilePhotoBase64, removeProfilePhoto } = req.body;

      if (name && typeof name === 'string' && name.trim().length > 50) {
        res.status(400).json({
          success: false,
          error: { message: 'Name cannot exceed 50 characters.' }
        });
        return;
      }

      if (email && typeof email === 'string' && email.trim().length > 80) {
        res.status(400).json({
          success: false,
          error: { message: 'Email cannot exceed 80 characters.' }
        });
        return;
      }

      let profilePhoto: string | null | undefined = undefined;

      if (removeProfilePhoto === true) {
        profilePhoto = null;
      } else if (profilePhotoBase64 && typeof profilePhotoBase64 === 'string') {
        try {
          const base64Data = profilePhotoBase64.replace(/^data:image\/\w+;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');
          const randomHex = crypto.randomBytes(8).toString('hex');
          const safeFilename = `avatar_${userId}_${Date.now()}_${randomHex}.jpg`;
          const filePath = path.join(config.uploadDir, safeFilename);

          if (!fs.existsSync(config.uploadDir)) {
            fs.mkdirSync(config.uploadDir, { recursive: true });
          }
          fs.writeFileSync(filePath, buffer);
          profilePhoto = safeFilename;
        } catch (photoErr) {
          console.warn('[AuthController] Error saving profile photo:', photoErr);
        }
      }

      const user = await authService.updateProfile(userId, {
        name,
        email,
        ...(profilePhoto !== undefined ? { profilePhoto } : {})
      });

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        user
      });
    } catch (error) {
      next(error);
    }
  }

  public async getProfilePhoto(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { filename } = req.params;
      const safeFilename = path.basename(filename);
      const filePath = path.join(config.uploadDir, safeFilename);

      if (!fs.existsSync(filePath)) {
        res.status(404).json({
          success: false,
          error: { message: 'Profile photo not found.' }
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

      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(filePath);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
