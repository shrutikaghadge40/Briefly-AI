'use strict';

const rateLimit = require('express-rate-limit');

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests from this IP. Please try again after 15 minutes.'
  },
  skip: () => process.env.NODE_ENV === 'test'
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'AI review rate limit reached. Please wait a few minutes or continue with the rule-based analyzer.'
  },
  skip: () => process.env.NODE_ENV === 'test'
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many authentication attempts. Please try again later.'
  },
  skip: () => process.env.NODE_ENV === 'test'
});

module.exports = {
  apiLimiter,
  aiLimiter,
  authLimiter
};
