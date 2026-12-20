'use strict';

const logger = require('../utils/logger');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

function errorHandler(err, _req, res, _next) {
  // Handle JSON parse errors cleanly
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: 'Invalid JSON payload.'
    });
  }

  // Handle payload too large
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: 'Request payload exceeds the allowed size limit.'
    });
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      error: messages.join(' ') || 'Validation failed.'
    });
  }

  // Handle Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      error: `A record with this ${field} already exists.`
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    logger.error('Unhandled server error.', { message: err.message });
  }

  return res.status(statusCode).json({
    success: false,
    error:
      statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'An internal server error occurred. Please try again later.'
        : err.message || 'Internal server error.'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
