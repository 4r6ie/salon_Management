import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import asyncHandler from '../utils/asyncHandler.js';

export default function createAuthRouter(controller) {
  const router = Router();
  router.post('/register', authLimiter, asyncHandler(controller.register));
  router.post('/login', authLimiter, asyncHandler(controller.login));
  router.post('/forgot-password', authLimiter, asyncHandler(controller.forgotPassword));
  router.post('/reset-password', authLimiter, asyncHandler(controller.resetPassword));
  router.post('/logout', (req, res) => res.status(204).end());
  router.get('/me', authenticate, asyncHandler(controller.me));
  router.patch('/me', authenticate, asyncHandler(controller.updateMe));
  router.post('/change-password', authenticate, asyncHandler(controller.changePassword));
  return router;
}
