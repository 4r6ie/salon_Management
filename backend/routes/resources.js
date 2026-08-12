import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import asyncHandler from '../utils/asyncHandler.js';

export default function createResourceRouter(name, controller) {
    const router = Router();

    const isPublicCatalog = ['services', 'staff'].includes(name);

    if (isPublicCatalog) {
        router.get(
            '/',
            asyncHandler(controller.list(name))
        );

        router.get(
            '/:id',
            asyncHandler(controller.get(name))
        );
    } else {
        router.get(
            '/',
            authenticate,
            authorize('ADMIN', 'STAFF', 'MANAGER'),
            asyncHandler(controller.list(name))
        );

        router.get(
            '/:id',
            authenticate,
            authorize('ADMIN', 'STAFF', 'MANAGER'),
            asyncHandler(controller.get(name))
        );
    }

    router.post(
        '/',
        authenticate,
        authorize('ADMIN'),
        asyncHandler(controller.create(name))
    );

    router.patch(
        '/:id',
        authenticate,
        authorize('ADMIN'),
        asyncHandler(controller.update(name))
    );

    router.delete(
        '/:id',
        authenticate,
        authorize('ADMIN'),
        asyncHandler(controller.remove(name))
    );

    return router;
}