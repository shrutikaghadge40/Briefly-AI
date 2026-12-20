'use strict';

const express = require('express');
const { register, login, getMe } = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireDatabase } = require('../middleware/validator');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/auth/register', authLimiter, requireDatabase, register);
router.post('/auth/login', authLimiter, requireDatabase, login);
router.get('/auth/me', requireDatabase, requireAuth, getMe);

module.exports = router;
