import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import cors from 'cors';
import { errorHandler } from './middleware/error.js';
import taxFilingRoutes from './routes/taxFiling.js';
import workflowRoutes from './routes/workflow.js';
import clientsRoutes from './routes/clients.js';
import usersRoutes from './routes/users.js';
import { register } from 'prom-client';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(helmet());
  app.use(
    cors({
      origin: true,
      credentials: true,
    }),
  );
  app.use(rateLimit({ windowMs: 60 * 1000, max: 300 }));
  app.use(mongoSanitize());

  app.use('/api/tax-filings', taxFilingRoutes);
  app.use('/api', workflowRoutes);
  app.use('/api/clients', clientsRoutes);
  app.use('/api/users', usersRoutes);

  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.use(errorHandler);
  return app;
}


