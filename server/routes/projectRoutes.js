'use strict';

const express = require('express');
const projectController = require('../controllers/projectController');
const { requireAuth } = require('../middleware/authMiddleware');
const {
  validateRequestText,
  validateAnswerBody,
  requireDatabase
} = require('../middleware/validator');

const router = express.Router();

router.use('/projects', requireDatabase, requireAuth);

router.post('/projects', validateRequestText, projectController.create);
router.get('/projects', projectController.list);
router.get('/projects/:id', projectController.getOne);
router.put('/projects/:id', projectController.update);
router.delete('/projects/:id', projectController.remove);

// Client Answer Loop routes
router.post('/projects/:id/answers', validateAnswerBody, projectController.addAnswer);
router.put('/projects/:id/answers/:answerId', validateAnswerBody, projectController.updateAnswer);
router.delete('/projects/:id/answers/:answerId', projectController.deleteAnswer);

module.exports = router;
