'use strict';

const mongoose = require('mongoose');
const { config, isMongoConfigured } = require('./env');
const logger = require('../utils/logger');

let isConnected = false;

async function connectDB(uriOverride) {
  const uri = uriOverride || config.mongodbUri;

  if (!uri || (!uriOverride && !isMongoConfigured())) {
    logger.warn(
      'MongoDB URI is not configured. Running without database persistence until MONGODB_URI is set.'
    );
    isConnected = false;
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10
    });
    isConnected = true;
    logger.info('Connected to MongoDB successfully.');
    return true;
  } catch (error) {
    isConnected = false;
    logger.error('MongoDB connection failed.', { reason: error.message });
    return false;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  isConnected = false;
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return {
    connected: mongoose.connection.readyState === 1,
    state: states[mongoose.connection.readyState] || 'unknown',
    configured: isMongoConfigured()
  };
}

mongoose.connection.on('disconnected', () => {
  isConnected = false;
});

mongoose.connection.on('connected', () => {
  isConnected = true;
});

module.exports = {
  connectDB,
  disconnectDB,
  getDBStatus,
  isDBConnected: () => isConnected && mongoose.connection.readyState === 1
};
