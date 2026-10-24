import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { JwtUserPayload } from '../types';
import { query } from '../db';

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

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer') {
      token = parts[1];
    }
  } else if (req.query && typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (!token) {
    res.status(401).json({
      success: false,
      error: { message: 'Authentication required. Authorization header or token missing.' }
    });
    return;
  }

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

    try {
      const checkUser = await query('SELECT id FROM users WHERE id = $1', [decoded.userId]);
      if (checkUser.rows.length === 0) {
        await query(
          'INSERT INTO users (id, phone_number) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
          [decoded.userId, decoded.phoneNumber]
        );
        try {
          await query("SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id), 1) FROM users))");
        } catch {}
      }
    } catch {
      // Ignore if user already exists
    }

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
