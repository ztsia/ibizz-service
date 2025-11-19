import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import cors from 'cors';
import { errorHandler } from './middleware/error.js';
import taxFilingRoutes from './routes/taxFiling.js';
import workflowRoutes from './routes/workflow.js';
import financialItemsRoutes from './routes/financialItems.js';
import clientsRoutes from './routes/clients.js';
import usersRoutes from './routes/users.js';
import capitalAllowanceRoutes from './routes/capitalAllowance.js';
import interestIncomeRoutes from './routes/interestIncome.js';
import rentalIncomeRoutes from './routes/rentalIncome.js';
import dividendIncomeRoutes from './routes/dividendIncome.js';
import interestRestrictionRoutes from './routes/interestRestriction.js';
import { attachCurrentUser } from './middleware/authUser.js';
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
  // Attach currentUserId (if Authorization header present)
  app.use(attachCurrentUser);

  app.use('/api/tax-filings', taxFilingRoutes);
  app.use('/api', workflowRoutes);
  app.use('/api/financial-items', financialItemsRoutes);
  app.use('/api/clients', clientsRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/capital-allowance', capitalAllowanceRoutes);
  app.use('/api/interest-income', interestIncomeRoutes);
  app.use('/api/rental-income', rentalIncomeRoutes);
  app.use('/api/dividend-income', dividendIncomeRoutes);
  app.use('/api/interest-restriction', interestRestrictionRoutes);

  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.use(errorHandler);
  return app;
}


