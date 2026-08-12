import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';

export default function createAuthRouter(controller) {
  const router = Router();
  router.post('/register', asyncHandler(controller.register));
  router.post('/login', asyncHandler(controller.login));
  router.post('/logout', (req, res) => res.status(204).end());
  router.get('/me', authenticate, asyncHandler(controller.me));
  router.patch('/me', authenticate, asyncHandler(controller.updateMe));
  router.post('/change-password', authenticate, asyncHandler(controller.changePassword));
  return router;
}
