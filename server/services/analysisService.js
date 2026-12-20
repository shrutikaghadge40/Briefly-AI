'use strict';

const { analyzeRequest } = require('../engine/ruleEngine');

/**
 * Orchestrate rule-based analysis (and re-analysis during Client Answer Loop).
 */
function performAnalysis(originalRequest, options = {}) {
  return analyzeRequest(originalRequest, options);
}

module.exports = {
  performAnalysis
};
