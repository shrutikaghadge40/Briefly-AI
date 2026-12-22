'use strict';

const projectService = require('../services/projectService');

async function create(req, res, next) {
  try {
    const { projectTitle, brief, questions, consentAccepted } = req.body || {};
    const data = await projectService.createProject(req.user.id, {
      projectTitle,
      originalRequest: req.validatedRequestText,
      brief,
      questions,
      consentAccepted: Boolean(consentAccepted)
    });

    return res.status(201).json({
      success: true,
      message: 'Project brief saved successfully.',
      project: data.project,
      answers: data.answers
    });
  } catch (error) {
    return next(error);
  }
}

async function list(req, res, next) {
  try {
    const data = await projectService.listProjects(req.user.id);
    return res.status(200).json({
      success: true,
      projects: data.projects,
      stats: data.stats
    });
  } catch (error) {
    return next(error);
  }
}

async function analytics(req, res, next) {
  try {
    const data = await projectService.getProjectAnalytics(req.user.id);

    return res.status(200).json({
      success: true,
      analytics: data
    });
  } catch (error) {
    return next(error);
  }
}

async function getOne(req, res, next) {
  try {
    const data = await projectService.getProjectById(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      project: data.project,
      answers: data.answers,
      history: data.history
    });
  } catch (error) {
    return next(error);
  }
}

async function update(req, res, next) {
  try {
    const data = await projectService.updateProject(req.user.id, req.params.id, req.body || {});
    return res.status(200).json({
      success: true,
      message: 'Project brief updated successfully.',
      project: data.project,
      answers: data.answers
    });
  } catch (error) {
    return next(error);
  }
}

async function remove(req, res, next) {
  try {
    const data = await projectService.deleteProject(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Project deleted permanently.',
      ...data
    });
  } catch (error) {
    return next(error);
  }
}

async function addAnswer(req, res, next) {
  try {
    const { questionId, answerText } = req.body || {};
    if (!questionId || typeof questionId !== 'string' || !questionId.trim()) {
      return res.status(400).json({
        success: false,
        error: 'questionId is required.'
      });
    }

    const data = await projectService.addClientAnswer(req.user.id, req.params.id, {
      questionId: questionId.trim(),
      answerText
    });

    return res.status(201).json({
      success: true,
      message: 'Client answer saved and requirements recalculated.',
      answer: data.answer,
      project: data.project,
      answers: data.answers
    });
  } catch (error) {
    return next(error);
  }
}

async function updateAnswer(req, res, next) {
  try {
    const { answerText } = req.body || {};
    const data = await projectService.updateClientAnswer(
      req.user.id,
      req.params.id,
      req.params.answerId,
      { answerText }
    );

    return res.status(200).json({
      success: true,
      message: 'Client answer updated and requirements recalculated.',
      answer: data.answer,
      project: data.project,
      answers: data.answers
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteAnswer(req, res, next) {
  try {
    const data = await projectService.deleteClientAnswer(
      req.user.id,
      req.params.id,
      req.params.answerId
    );

    return res.status(200).json({
      success: true,
      message: 'Client answer deleted and requirements recalculated.',
      deleted: data.deleted,
      project: data.project,
      answers: data.answers
    });
  } catch (error) {
    return next(error);
  }
}
async function assistant(req, res, next) {
  try {
    const { runProjectAssistant } = require('../services/geminiService');

    const question = typeof req.body?.question === 'string'
      ? req.body.question.trim()
      : '';

    if (question.length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Question must be 500 characters or less.'
      });
    }

    const data = await projectService.getProjectById(
      req.user.id,
      req.params.id
    );

    const result = await runProjectAssistant(data.project, question);

    return res.status(200).json({
      success: true,
      assistant: result
    });
  } catch (error) {
    return next(error);
  }
}
module.exports = {
  create,
  list,
  analytics,
  getOne,
  update,
  remove,
  addAnswer,
  updateAnswer,
  deleteAnswer,
  assistant
};
