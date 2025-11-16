import winston from 'winston';

const { combine, timestamp, json, colorize, printf } = winston.format;

const devFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const metaStr =
    Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} [${level}] ${stack ?? message}${metaStr}`;
});

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format:
    process.env.NODE_ENV === 'development'
      ? combine(colorize(), timestamp(), devFormat)
      : combine(timestamp(), json()),
  transports: [new winston.transports.Console({ handleExceptions: true })],
  exceptionHandlers: [new winston.transports.Console()],
});


