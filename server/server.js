'use strict';

const app = require('./app');
const { config } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const logger = require('./utils/logger');

let server;

async function start() {
  if (config.isProduction && !config.jwtSecret) {
    logger.error('FATAL: JWT_SECRET environment variable must be set in production.');
    process.exit(1);
  }

  await connectDB();

  server = app.listen(config.port, () => {
    logger.info(`Briefly AI server running on http://localhost:${config.port}`, {
      environment: config.nodeEnv
    });
  });
}

async function shutdown(signal) {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
