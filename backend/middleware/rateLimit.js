import rateLimit from 'express-rate-limit';

const message = { message: 'Too many requests, please try again later' };

/** Login/register: stricter, keyed per IP. */
export const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message
});

/** General API protection. */
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message
});
