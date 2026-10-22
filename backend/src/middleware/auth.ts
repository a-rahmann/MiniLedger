import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { JwtUserPayload } from '../types';

// Augment Express Request interface to include authenticated user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        phoneNumber: string;
      };
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required. Authorization header missing.' }
    });
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json({
      success: false,
      error: { message: 'Invalid authorization format. Expected format: Bearer <token>' }
    });
    return;
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtUserPayload;

    if (!decoded.userId) {
      res.status(401).json({
        success: false,
        error: { message: 'Malformed token payload.' }
      });
      return;
    }

    req.user = {
      id: decoded.userId,
      phoneNumber: decoded.phoneNumber
    };

    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      res.status(401).json({
        success: false,
        error: { message: 'Authentication token has expired. Please log in again.' }
      });
      return;
    }

    res.status(401).json({
      success: false,
      error: { message: 'Invalid authentication token.' }
    });
  }
}
