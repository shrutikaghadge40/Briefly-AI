'use strict';

require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  mongodbUri: process.env.MONGODB_URI || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'briefly-ai-dev-only-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5000',
  maxRequestLength: 20000,
  minRequestLength: 5
};

function isGeminiConfigured() {
  return Boolean(
    config.geminiApiKey &&
      config.geminiApiKey.trim().length > 10 &&
      !config.geminiApiKey.includes('your_gemini_api_key')
  );
}

function isMongoConfigured() {
  return Boolean(
    config.mongodbUri &&
      config.mongodbUri.trim().length > 10 &&
      !config.mongodbUri.includes('<username>')
  );
}

module.exports = {
  config,
  isGeminiConfigured,
  isMongoConfigured
};
