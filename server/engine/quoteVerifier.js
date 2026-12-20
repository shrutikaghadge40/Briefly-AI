'use strict';

const { findExactSlice } = require('../utils/textUtils');

/**
 * Patterns that indicate explicit negation or exclusion in a clause.
 */
const NEGATION_PATTERNS = [
  /\bno\b/i,
  /\bnot\b/i,
  /\bdon['’]?t\s+(?:need|want|require|include)\b/i,
  /\bdo\s+not\s+(?:need|want|require|include)\b/i,
  /\bdoesn['’]?t\s+(?:need|want|require|include)\b/i,
  /\bdoes\s+not\s+(?:need|want|require|include)\b/i,
  /\bwithout\b/i,
  /\bexclude[sd]?\b/i,
  /\bexcluding\b/i,
  /\bskip\b/i,
  /\bno\s+need\s+(?:for|of)\b/i,
  /\bnot\s+(?:needed|required|necessary|included)\b/i,
  /\bnone\b/i,
  /\bnever\b/i,
  /\bwon['’]?t\s+(?:need|have|include)\b/i,
  /\bwill\s+not\s+(?:need|have|include)\b/i,
  /\bunnecessary\b/i
];

/**
 * Patterns that indicate uncertainty, deferral, or tentative wording.
 */
const UNCERTAINTY_PATTERNS = [
  /\bmaybe\b/i,
  /\bmight\b/i,
  /\bpossibly\b/i,
  /\bprobably\b/i,
  /\bperhaps\b/i,
  /\bif\s+possible\b/i,
  /\bif\s+time\s+(?:permits|allows)\b/i,
  /\blater\b/i,
  /\bfuture\s+(?:phase|update|version)\b/i,
  /\bphase\s*2\b/i,
  /\bnot\s+sure\b/i,
  /\bunsure\b/i,
  /\btbd\b/i,
  /\btba\b/i,
  /\bto\s+be\s+(?:decided|confirmed|determined)\b/i,
  /\bwe['’]?ll\s+see\b/i,
  /\bdepends\b/i,
  /\baround\b/i,
  /\broughly\b/i,
  /\bapproximately\b/i,
  /\bapprox\.?\b/i,
  /\bsomething\s+like\b/i,
  /\bkind\s+of\b/i,
  /\bsort\s+of\b/i,
  /\bcould\s+(?:add|include|be)\b/i,
  /\boptionally?\b/i,
  /\bnice\s+to\s+have\b/i,
  /\beventually\b/i,
  /\bwill\s+send\b/i,
  /\bwill\s+share\b/i,
  /\bwill\s+provide\b/i
];

/**
 * Check whether a text clause contains negation/exclusion directed near a keyword.
 */
function detectNegation(clause, targetTerm) {
  if (!clause || typeof clause !== 'string') {
    return { isNegated: false, matchedPattern: null };
  }

  // If no specific target term, test entire clause
  const windowText = getContextWindow(clause, targetTerm);

  for (const pattern of NEGATION_PATTERNS) {
    const match = windowText.match(pattern);
    if (match) {
      return {
        isNegated: true,
        matchedPattern: match[0]
      };
    }
  }

  return { isNegated: false, matchedPattern: null };
}

/**
 * Check whether a text clause contains uncertainty or tentative phrasing.
 */
function detectUncertainty(clause, targetTerm) {
  if (!clause || typeof clause !== 'string') {
    return { isUncertain: false, matchedPattern: null };
  }

  const windowText = getContextWindow(clause, targetTerm);

  // Also check full clause for high-signal deferral phrases like "maybe" / "later"
  const fullMatch = clause.match(/\b(maybe|might|possibly|probably|perhaps|not\s+sure|unsure|tbd|tba|to\s+be\s+decided|to\s+be\s+confirmed|if\s+possible|phase\s*2|later|optionally?|nice\s+to\s+have)\b/i);

  for (const pattern of UNCERTAINTY_PATTERNS) {
    const match = windowText.match(pattern);
    if (match) {
      return {
        isUncertain: true,
        matchedPattern: match[0]
      };
    }
  }

  if (fullMatch) {
    return {
      isUncertain: true,
      matchedPattern: fullMatch[0]
    };
  }

  return { isUncertain: false, matchedPattern: null };
}

/**
 * Extract a local context window around a target term inside a clause so
 * negation/uncertainty in an unrelated part of a long sentence doesn't misfire.
 */
function getContextWindow(clause, targetTerm) {
  if (!targetTerm) return clause;
  const lowerClause = clause.toLowerCase();
  const lowerTarget = String(targetTerm).toLowerCase();
  const idx = lowerClause.indexOf(lowerTarget);

  if (idx === -1) return clause;

  const start = Math.max(0, idx - 45);
  const end = Math.min(clause.length, idx + lowerTarget.length + 40);
  return clause.slice(start, end);
}

/**
 * Verify a candidate quote against an array of approved source documents.
 *
 * Each source object: { text: string, sourceType: 'Original Request'|'Client Answer', answerId?: string|null }
 *
 * Rules (Signature Improvement 1: Quote Lock):
 * - Every Confirmed item MUST have an exact matching source quote.
 * - Failed quote verification MUST NEVER result in Confirmed.
 * - Negation/exclusion downgrades/classifies as Excluded (never Confirmed).
 * - Uncertainty classifies as Unclear (never Confirmed).
 */
function verifyQuoteAgainstSources(candidateQuote, sources, options = {}) {
  const { targetTerm = '', proposedClassification = 'Confirmed' } = options;

  if (!candidateQuote || typeof candidateQuote !== 'string' || !candidateQuote.trim()) {
    return {
      verified: false,
      exactQuote: '',
      sourceType: null,
      sourceAnswerId: null,
      safeClassification: proposedClassification === 'Confirmed' ? 'Unclear' : proposedClassification,
      negation: { isNegated: false, matchedPattern: null },
      uncertainty: { isUncertain: false, matchedPattern: null },
      verificationNote: 'Quote verification failed: no source quote provided. Cannot mark as Confirmed.'
    };
  }

  const validSources = Array.isArray(sources)
    ? sources.filter((s) => s && typeof s.text === 'string' && s.text.trim().length > 0)
    : [];

  for (const source of validSources) {
    const exactMatch = findExactSlice(source.text, candidateQuote);
    if (exactMatch) {
      const negation = detectNegation(exactMatch, targetTerm);
      const uncertainty = detectUncertainty(exactMatch, targetTerm);

      let safeClassification = proposedClassification;
      let note = `Exact quote verified in ${source.sourceType}.`;

      if (negation.isNegated) {
        safeClassification = 'Excluded';
        note = `Verified quote contains negation/exclusion ("${negation.matchedPattern}"). Marked as Excluded, not Confirmed.`;
      } else if (uncertainty.isUncertain && proposedClassification === 'Confirmed') {
        safeClassification = 'Unclear';
        note = `Verified quote contains uncertainty ("${uncertainty.matchedPattern}"). Downgraded from Confirmed to Unclear.`;
      }

      return {
        verified: true,
        exactQuote: exactMatch,
        sourceType: source.sourceType,
        sourceAnswerId: source.answerId || null,
        safeClassification,
        negation,
        uncertainty,
        verificationNote: note
      };
    }
  }

  // Exact match failed in every source
  return {
    verified: false,
    exactQuote: '',
    sourceType: null,
    sourceAnswerId: null,
    safeClassification: proposedClassification === 'Confirmed' ? 'Unclear' : proposedClassification,
    negation: { isNegated: false, matchedPattern: null },
    uncertainty: { isUncertain: false, matchedPattern: null },
    verificationNote: 'Quote verification failed: quote not found verbatim in original request or verified client answers.'
  };
}

/**
 * Convenience helper to apply Quote Lock to an array of candidate items (e.g., from AI).
 */
function enforceQuoteLock(items, sources) {
  const verified = [];
  const rejected = [];

  for (const item of items || []) {
    const check = verifyQuoteAgainstSources(item.sourceQuote, sources, {
      targetTerm: item.targetTerm || '',
      proposedClassification: item.classification || 'Unclear'
    });

    if (check.verified) {
      verified.push({
        ...item,
        sourceQuote: check.exactQuote,
        sourceType: check.sourceType,
        sourceAnswerId: check.sourceAnswerId,
        classification: check.safeClassification,
        quoteVerified: true,
        verificationNote: check.verificationNote
      });
    } else {
      // Never allow unverified items to be Confirmed
      rejected.push({
        ...item,
        classification: 'Unclear',
        quoteVerified: false,
        verificationNote: check.verificationNote
      });
    }
  }

  return { verified, rejected };
}

module.exports = {
  NEGATION_PATTERNS,
  UNCERTAINTY_PATTERNS,
  detectNegation,
  detectUncertainty,
  verifyQuoteAgainstSources,
  enforceQuoteLock
};
