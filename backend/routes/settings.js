import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import ah from '../utils/asyncHandler.js';

export default function createSettingsRouter(controller) {
    const r = Router();

    r.get('/public', ah(controller.public));
    r.get('/', authenticate, authorize('ADMIN'), ah(controller.get));
    r.patch('/', authenticate, authorize('ADMIN'), ah(controller.patch));

    return r;
}
