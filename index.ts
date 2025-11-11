import { createApp } from './app';
import { config } from './config';
import { connectWithRetry, disconnect } from './db';
import { logger } from './logger';

async function bootstrap() {
  try {
    await connectWithRetry();
    const app = createApp();
    const server = app.listen(config.port, () => {
      logger.info(`Server listening on http://localhost:${config.port}`);
    });

    const shutdown = async () => {
      logger.info('Shutting down server...');
      server.close(async () => {
        await disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    logger.error('Failed to start server', { error: (error as Error).message });
    process.exit(1);
  }
}

bootstrap();
