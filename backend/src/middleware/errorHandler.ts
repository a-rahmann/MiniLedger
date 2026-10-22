import { Request, Response, NextFunction } from 'express';
import { MulterError } from 'multer';
import { config } from '../config';

export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log server errors
  if (config.nodeEnv !== 'test') {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);
  }

  // Handle Multer upload errors
  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({
        success: false,
        error: { message: 'Uploaded file is too large. Maximum allowed size is 5MB.' }
      });
      return;
    }
    res.status(400).json({
      success: false,
      error: { message: `File upload error: ${err.message}` }
    });
    return;
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode === 500 && config.nodeEnv === 'production'
      ? 'An unexpected internal server error occurred.'
      : err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    error: {
      message
    }
  });
}
