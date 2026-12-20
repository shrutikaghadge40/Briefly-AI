'use strict';

const { performAnalysis } = require('../services/analysisService');
const { runSecondReaderReview } = require('../services/geminiService');

async function analyze(req, res, next) {
  try {
    const { clientAnswers = [], existingQuestions = [], existingBrief = null } = req.body || {};

    const result = performAnalysis(req.validatedRequestText, {
      clientAnswers: Array.isArray(clientAnswers) ? clientAnswers : [],
      existingQuestions: Array.isArray(existingQuestions) ? existingQuestions : [],
      existingBrief: existingBrief && typeof existingBrief === 'object' ? existingBrief : null
    });

    return res.status(200).json({
      success: true,
      analysis: result
    });
  } catch (error) {
    return next(error);
  }
}

async function aiReview(req, res, next) {
  try {
    const { clientAnswers = [] } = req.body || {};

    const review = await runSecondReaderReview(req.validatedRequestText, {
      clientAnswers: Array.isArray(clientAnswers) ? clientAnswers : []
    });

    return res.status(200).json({
      success: true,
      review
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  analyze,
  aiReview
};
