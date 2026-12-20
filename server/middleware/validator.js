'use strict';

const { config } = require('../config/env');
const { isDBConnected } = require('../config/db');

function validateRequestText(req, res, next) {
  const { requestText, originalRequest } = req.body || {};
  const text = typeof requestText === 'string' ? requestText : originalRequest;

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Client request text is required and cannot be empty.'
    });
  }

  const trimmed = text.trim();
  if (trimmed.length < config.minRequestLength) {
    return res.status(400).json({
      success: false,
      error: `Client request must be at least ${config.minRequestLength} characters long.`
    });
  }

  if (trimmed.length > config.maxRequestLength) {
    return res.status(400).json({
      success: false,
      error: `Client request cannot exceed ${config.maxRequestLength} characters.`
    });
  }

  req.validatedRequestText = trimmed;
  return next();
}

function validateAnswerBody(req, res, next) {
  const { answerText } = req.body || {};
  if (typeof answerText !== 'string' || !answerText.trim()) {
    return res.status(400).json({
      success: false,
      error: 'Answer text is required and cannot be empty.'
    });
  }
  if (answerText.trim().length > 5000) {
    return res.status(400).json({
      success: false,
      error: 'Answer text must be at most 5000 characters.'
    });
  }
  return next();
}

function requireDatabase(_req, res, next) {
  if (!isDBConnected()) {
    return res.status(503).json({
      success: false,
      error:
        'Database is not connected. Configure MONGODB_URI in your .env file to enable saved projects and accounts.'
    });
  }
  return next();
}

module.exports = {
  validateRequestText,
  validateAnswerBody,
  requireDatabase
};
