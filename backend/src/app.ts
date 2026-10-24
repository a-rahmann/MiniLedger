import express, { Request, Response } from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes';
import loanRoutes from './routes/loanRoutes';
import summaryRoutes from './routes/summaryRoutes';
import { errorHandler } from './middleware/errorHandler';

export function createApp(): express.Application {
  const app = express();

  // Standard middleware
  app.use(cors());
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Health check endpoint with live database connectivity verification
  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      const { query } = await import('./db');
      const start = Date.now();
      await query('SELECT NOW() AS time');
      const latencyMs = Date.now() - start;
      res.status(200).json({
        status: 'ok',
        service: 'MiniLedger Backend API',
        database: {
          status: 'connected',
          latencyMs
        },
        timestamp: new Date().toISOString()
      });
    } catch {
      res.status(503).json({
        status: 'error',
        service: 'MiniLedger Backend API',
        database: {
          status: 'disconnected',
          error: 'PostgreSQL database is unreachable'
        },
        timestamp: new Date().toISOString()
      });
    }
  });

  // Mount API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/loans', loanRoutes);
  app.use('/api/summary', summaryRoutes);

  // 404 handler for undefined API routes
  app.use('*', (req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: {
        message: `Route ${req.method} ${req.originalUrl} not found.`
      }
    });
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
