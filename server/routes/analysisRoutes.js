'use strict';

const express = require('express');
const { analyze, aiReview } = require('../controllers/analysisController');
const { validateRequestText } = require('../middleware/validator');
const { aiLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/analyze', validateRequestText, analyze);
router.post('/ai-review', aiLimiter, validateRequestText, aiReview);

module.exports = router;
