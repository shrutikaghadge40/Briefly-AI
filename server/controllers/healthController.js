'use strict';

const { getDBStatus } = require('../config/db');
const { isGeminiConfigured, config } = require('../config/env');

function getHealth(_req, res) {
  res.status(200).json({
    success: true,
    service: 'Briefly AI API',
    version: '1.0.0',
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
    database: getDBStatus(),
    ai: {
      geminiConfigured: isGeminiConfigured(),
      model: isGeminiConfigured() ? config.geminiModel : null
    }
  });
}

module.exports = { getHealth };
