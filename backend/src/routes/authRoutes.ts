import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.post('/request-otp', (req, res, next) => authController.requestOtp(req, res, next));
router.post('/verify-otp', (req, res, next) => authController.verifyOtp(req, res, next));
router.get('/me', authenticate, (req, res, next) => authController.getMe(req, res, next));
router.put('/profile', authenticate, (req, res, next) => authController.updateProfile(req, res, next));
router.patch('/profile', authenticate, (req, res, next) => authController.updateProfile(req, res, next));
router.get('/profile-photo/:filename', (req, res, next) => authController.getProfilePhoto(req, res, next));

export default router;
