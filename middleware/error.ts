import type { Request, Response, NextFunction } from 'express';
import { logger } from '../logger';

export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  const status = err.status || 500;
  const payload = {
    message: status === 500 ? 'Internal Server Error' : err.message || 'Error',
    code: status,
    details: err.details || undefined,
  };
  if (status >= 500) {
    logger.error('Unhandled server error', {
      error: { message: err.message, stack: err.stack },
    });
  } else {
    logger.warn('Request error', { error: err.message, status });
  }
  res.status(status).json(payload);
}
