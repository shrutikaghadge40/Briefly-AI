'use strict';

const jwt = require('jsonwebtoken');
const { config } = require('../config/env');

function signToken(user) {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      name: user.name
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

/**
 * Protect private routes — requires a valid Bearer JWT.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to continue.'
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Authentication token is missing.'
    });
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name
    };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      error: 'Session expired or invalid token. Please sign in again.'
    });
  }
}

module.exports = {
  signToken,
  requireAuth
};
