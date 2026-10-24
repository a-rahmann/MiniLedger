import { Router } from 'express';
import { summaryController } from '../controllers/summaryController';
import { authenticate } from '../middleware/auth';

const router = Router();

// Summary requires authentication
router.get('/', authenticate, (req, res, next) => summaryController.getSummary(req, res, next));
router.get('/monthly', authenticate, (req, res, next) => summaryController.getMonthlySummary(req, res, next));

export default router;
