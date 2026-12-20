'use strict';

const { GoogleGenAI } = require('@google/genai');
const { config, isGeminiConfigured } = require('../config/env');
const { enforceQuoteLock } = require('../engine/quoteVerifier');
const { makeId } = require('../utils/textUtils');
const logger = require('../utils/logger');

let cachedClient = null;

function getGeminiClient() {
  if (!isGeminiConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return cachedClient;
}

/**
 * Safely parse JSON from Gemini response text (handles raw JSON or fenced JSON).
 */
function parseJsonResponse(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Build the strict prompt for Gemini as an optional second reader.
 * Gemini may ONLY suggest ambiguities, missing decisions, questions, and possible contradictions.
 * It is explicitly instructed NOT to confirm requirements independently and to supply verbatim quotes.
 */
function buildSecondReaderPrompt(originalRequest, clientAnswers = []) {
  const answerBlock =
    clientAnswers.length > 0
      ? clientAnswers
          .map((a, idx) => `Client Answer #${idx + 1}: ${a.answerText}`)
          .join('\n')
      : 'None provided yet.';

  return [
    'You are a careful software requirement reviewer acting as a SECOND READER for Briefly AI.',
    'Do NOT invent requirements. Do NOT mark any requirement as Confirmed.',
    'Analyze the client request (and any client answers) strictly for:',
    '1. Complex wording or hidden ambiguities (with exact verbatim quote from the text).',
    '2. Missing decisions that must be asked before development starts.',
    '3. Clarification questions (with priority: High, Medium, or Low).',
    '4. Possible contradictions (with exact verbatim quotes).',
    '',
    'Return ONLY valid JSON with this exact structure:',
    '{',
    '  "suggestions": [',
    '    {',
    '      "topic": "string",',
    '      "extractedInfo": "string",',
    '      "classification": "Unclear" | "Missing" | "Excluded",',
    '      "sourceQuote": "exact verbatim substring from input or empty string for Missing",',
    '      "reason": "short explanation",',
    '      "suggestedQuestion": "question for client"',
    '    }',
    '  ],',
    '  "possibleContradictions": [',
    '    {',
    '      "topic": "string",',
    '      "message": "string",',
    '      "quotes": ["verbatim quote 1", "verbatim quote 2"]',
    '    }',
    '  ],',
    '  "clarificationQuestions": [',
    '    {',
    '      "topic": "string",',
    '      "question": "string",',
    '      "priority": "High" | "Medium" | "Low"',
    '    }',
    '  ]',
    '}',
    '',
    '--- ORIGINAL CLIENT REQUEST ---',
    originalRequest,
    '',
    '--- CLIENT ANSWERS ---',
    answerBlock
  ].join('\n');
}

/**
 * Run optional Gemini AI second-reader analysis.
 * Always verifies every quote-bearing suggestion with Quote Lock.
 * Never throws on unconfigured API key or AI service failure — returns structured fallback info.
 */
async function runSecondReaderReview(originalRequest, options = {}) {
  const { clientAnswers = [], aiClient = null } = options;

  const client = aiClient || getGeminiClient();

  if (!client) {
    return {
      available: false,
      usedFallback: true,
      model: null,
      message: 'Gemini API key is not configured. Rule-based analysis remains active.',
      verifiedSuggestions: [],
      rejectedSuggestions: [],
      clarificationQuestions: [],
      possibleContradictions: []
    };
  }

  // Build approved sources for strict Quote Lock verification
  const sources = [
    { text: String(originalRequest || ''), sourceType: 'Original Request', answerId: null },
    ...clientAnswers
      .filter((a) => a && typeof a.answerText === 'string' && a.answerText.trim())
      .map((a) => ({
        text: a.answerText.trim(),
        sourceType: 'Client Answer',
        answerId: String(a.id || a._id || '')
      }))
  ];

  try {
    const prompt = buildSecondReaderPrompt(originalRequest, clientAnswers);

    const response = await client.models.generateContent({
      model: config.geminiModel,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.1
      }
    });

    const rawText = typeof response?.text === 'string' ? response.text : '';
    const parsed = parseJsonResponse(rawText);

    if (!parsed || typeof parsed !== 'object') {
      logger.warn('Gemini AI returned non-JSON or empty response. Falling back to rule engine.');
      return {
        available: true,
        usedFallback: true,
        model: config.geminiModel,
        message: 'Gemini AI returned an unreadable response. Rule-based analysis results are preserved.',
        verifiedSuggestions: [],
        rejectedSuggestions: [],
        clarificationQuestions: [],
        possibleContradictions: []
      };
    }

    const rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];

    // AI must NEVER independently mark a requirement Confirmed
    const sanitizedSuggestions = rawSuggestions.map((s) => {
      const requestedClass = String(s.classification || 'Unclear');
      const safeProposed = requestedClass === 'Confirmed' ? 'Unclear' : (
        ['Unclear', 'Missing', 'Excluded'].includes(requestedClass) ? requestedClass : 'Unclear'
      );

      return {
        id: makeId('ai'),
        topic: String(s.topic || 'General').trim(),
        extractedInfo: String(s.extractedInfo || '').trim(),
        classification: safeProposed,
        sourceQuote: String(s.sourceQuote || '').trim(),
        sourceType: 'Gemini AI',
        reason: String(s.reason || 'Suggested by Gemini AI second reader for human review.').trim(),
        suggestedQuestion: String(s.suggestedQuestion || '').trim(),
        requiresHumanApproval: true
      };
    }).filter((s) => s.extractedInfo.length > 0);

    // Separate quote-backed suggestions vs missing-decision suggestions
    const quoteBearing = sanitizedSuggestions.filter((s) => s.classification !== 'Missing');
    const missingOnly = sanitizedSuggestions
      .filter((s) => s.classification === 'Missing')
      .map((s) => ({
        ...s,
        quoteVerified: false,
        verificationNote: 'Missing-decision suggestion from Gemini AI (awaiting human review).'
      }));

    // Enforce strict Quote Lock on all quote-bearing AI suggestions
    const { verified, rejected } = enforceQuoteLock(quoteBearing, sources);

    // Verify quotes on possible contradictions too
    const rawContradictions = Array.isArray(parsed.possibleContradictions)
      ? parsed.possibleContradictions
      : [];
    const verifiedContradictions = [];
    for (const c of rawContradictions) {
      const quotes = Array.isArray(c.quotes) ? c.quotes : [];
      const lockCheck = enforceQuoteLock(
        quotes.map((q) => ({ sourceQuote: q, classification: 'Unclear', extractedInfo: c.message || '' })),
        sources
      );
      if (lockCheck.verified.length >= 2) {
        verifiedContradictions.push({
          id: makeId('aictr'),
          topic: String(c.topic || 'General'),
          severity: 'Medium',
          message: String(c.message || 'Possible contradiction flagged by Gemini AI.'),
          quotes: lockCheck.verified.map((v) => v.sourceQuote),
          sources: lockCheck.verified.map((v) => v.sourceType),
          requiresHumanApproval: true
        });
      }
    }

    const clarificationQuestions = Array.isArray(parsed.clarificationQuestions)
      ? parsed.clarificationQuestions
          .filter((q) => q && typeof q.question === 'string' && q.question.trim())
          .map((q) => ({
            id: makeId('aiq'),
            topic: String(q.topic || 'General').trim(),
            question: String(q.question).trim(),
            priority: ['High', 'Medium', 'Low'].includes(q.priority) ? q.priority : 'Medium',
            sourceType: 'Gemini AI'
          }))
      : [];

    logger.info('Gemini AI second-reader review completed.', {
      verifiedCount: verified.length + missingOnly.length,
      rejectedCount: rejected.length
    });

    return {
      available: true,
      usedFallback: false,
      model: config.geminiModel,
      message: 'AI second-reader review complete. All quote-backed items were checked with Quote Lock and require human approval.',
      verifiedSuggestions: [...verified, ...missingOnly],
      rejectedSuggestions: rejected,
      clarificationQuestions,
      possibleContradictions: verifiedContradictions
    };
  } catch (error) {
    logger.error('Gemini AI request failed; falling back to rule engine.', {
      reason: error.message
    });
    return {
      available: true,
      usedFallback: true,
      model: config.geminiModel,
      message: 'Gemini AI service is temporarily unavailable. Continuing safely with rule-based analysis.',
      verifiedSuggestions: [],
      rejectedSuggestions: [],
      clarificationQuestions: [],
      possibleContradictions: []
    };
  }
}

module.exports = {
  runSecondReaderReview,
  buildSecondReaderPrompt,
  parseJsonResponse
};
