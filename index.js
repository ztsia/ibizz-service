import { createApp } from './app.js';
import { config } from './config.js';
import { connectWithRetry, disconnect } from './db.js';
import { logger } from './logger.js';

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
    logger.error('Failed to start server', { error: error?.message });
    process.exit(1);
  }
}

bootstrap();


