'use strict';

/**
 * Privacy-safe logger.
 * Never log complete client requests, API keys, passwords, or JWT tokens.
 */
function formatEntry(level, message, meta) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message
  };

  if (meta && typeof meta === 'object') {
    const safeMeta = {};
    const sensitiveKeys = [
      'password',
      'passwordHash',
      'token',
      'authorization',
      'apiKey',
      'GEMINI_API_KEY',
      'MONGODB_URI',
      'JWT_SECRET',
      'originalRequest',
      'requestText',
      'answerText'
    ];

    for (const [key, value] of Object.entries(meta)) {
      if (sensitiveKeys.some((s) => key.toLowerCase().includes(s.toLowerCase()))) {
        safeMeta[key] = '[REDACTED]';
      } else {
        safeMeta[key] = value;
      }
    }
    entry.meta = safeMeta;
  }

  return JSON.stringify(entry);
}

const logger = {
  info(message, meta) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(formatEntry('INFO', message, meta));
    }
  },
  warn(message, meta) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(formatEntry('WARN', message, meta));
    }
  },
  error(message, meta) {
    if (process.env.NODE_ENV !== 'test') {
      console.error(formatEntry('ERROR', message, meta));
    }
  }
};

module.exports = logger;
