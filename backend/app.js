import express from 'express';
import cors from 'cors';
import { errorHandler, notFound } from './middleware/errors.js';
import { apiLimiter } from './middleware/rateLimit.js';

/** Express application composition root: dependencies are constructed once and injected. */
export class SalonApplication {
  constructor({ env, database, routers }) {
    this.env = env;
    this.db = database;
    this.routers = routers;
    this.express = express();
    this.configure();
  }

  configure() {
    // Behind the Nginx reverse proxy, honour X-Forwarded-For so rate limiters
    // and logs see the real client IP instead of the proxy's.
    this.express.set('trust proxy', 1);

    this.express.use(cors({ origin: this.env.corsOrigin }));
    this.express.use(express.json({ limit: '1mb' }));
    this.express.get('/health', async (req, res, next) => {
      try { await this.db.query('SELECT 1'); res.json({ status: 'ok' }); } catch (error) { next(error); }
    });
    this.express.use(apiLimiter);
    for (const [path, router] of Object.entries(this.routers)) this.express.use(path, router);
    this.express.use(notFound);
    this.express.use(errorHandler);
  }

  listen() { return this.express.listen(this.env.port, () => console.log(`API listening on ${this.env.port}`)); }
}
