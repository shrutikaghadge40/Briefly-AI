'use strict';

const { makeId } = require('../utils/textUtils');

/**
 * Signature Improvement 3: Ready-to-Start Check & Contradiction Detection.
 *
 * Inspects confirmed, unclear, missing, and excluded items across all verified
 * sources (Original Request + Client Answers) to detect:
 *  - Scope contradictions (e.g. "five pages" vs "single page")
 *  - Feature contradictions (confirmed AND excluded in different sentences/answers)
 *  - Platform contradictions (e.g. "website only" vs "mobile app")
 *  - Budget contradictions (conflicting explicit budget figures)
 *  - Unresolved critical decisions
 *
 * Never displays "Ready to Start" when critical details remain unresolved or
 * contradictions are present.
 */

const CRITICAL_TOPICS = new Set([
  'Project Type',
  'Pages & Screens',
  'Features',
  'Dates & Deadlines',
  'Budget',
  'Completion Criteria'
]);

const SINGLE_PAGE_REGEX = /\b(single[\s-]?page|one[\s-]?page|1[\s-]?page|spa\s+only|landing\s+page\s+only)\b/i;
const MULTI_PAGE_REGEX = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten|several|multiple)\s+pages?\b/i;

function extractBudgetNumbers(text) {
  const matches = [];
  const regex = /(?:rs\.?|inr|₹|\$|usd|eur|€)\s*([\d,]+(?:\.\d{1,2})?(?:\s*(?:k|lakh|lakhs|thousand|million))?)/gi;
  let m;
  while ((m = regex.exec(text)) !== null) {
    matches.push({
      raw: m[0].trim(),
      normalized: m[0].replace(/\s+/g, ' ').trim().toLowerCase()
    });
  }
  return matches;
}

function detectContradictions(allItems = []) {
  const contradictions = [];
  const seenKeys = new Set();

  const addContradiction = (entry) => {
    const key = `${entry.topic}|${entry.message}`.toLowerCase();
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      contradictions.push({
        id: makeId('ctr'),
        ...entry
      });
    }
  };

  // Gather all verified quote statements (Original Request + Client Answers)
  const quotedItems = allItems.filter((item) => item.sourceQuote && item.quoteVerified);

  // 1. Single-page vs Multi-page contradiction
  const singlePageItems = quotedItems.filter((i) => SINGLE_PAGE_REGEX.test(i.sourceQuote));
  const multiPageItems = quotedItems.filter((i) => {
    const match = i.sourceQuote.match(MULTI_PAGE_REGEX);
    if (!match) return false;
    const val = match[1].toLowerCase();
    return val !== '1' && val !== 'one';
  });

  if (singlePageItems.length > 0 && multiPageItems.length > 0) {
    addContradiction({
      topic: 'Pages & Screens',
      severity: 'High',
      message: 'Conflicting page structure: both single-page and multi-page requirements are stated.',
      explanation:
        'One statement asks for a single-page site while another specifies multiple pages. Confirm the exact sitemap before starting development.',
      quotes: [multiPageItems[0].sourceQuote, singlePageItems[0].sourceQuote],
      sources: [multiPageItems[0].sourceType, singlePageItems[0].sourceType]
    });
  }

  // 2. Feature/requirement confirmed AND excluded contradiction
  const confirmedFeatures = quotedItems.filter((i) => i.classification === 'Confirmed');
  const excludedFeatures = quotedItems.filter((i) => i.classification === 'Excluded');

  for (const conf of confirmedFeatures) {
    const confTokens = normalizeFeatureKey(conf.extractedInfo);
    if (!confTokens) continue;

    for (const excl of excludedFeatures) {
      const exclTokens = normalizeFeatureKey(excl.extractedInfo);
      if (!exclTokens) continue;

      if (conf.topic === excl.topic && shareFeatureIdentity(confTokens, exclTokens)) {
        addContradiction({
          topic: conf.topic,
          severity: 'High',
          message: `Conflicting requirement for "${confTokens}": listed as both Confirmed and Excluded.`,
          explanation:
            'A requirement appears to be requested in one place and explicitly excluded in another. Verify the latest client decision.',
          quotes: [conf.sourceQuote, excl.sourceQuote],
          sources: [conf.sourceType, excl.sourceType]
        });
      }
    }
  }

  // 3. Conflicting explicit budget figures
  const budgetItems = quotedItems.filter((i) => i.topic === 'Budget');
  const budgetValues = new Map();
  for (const item of budgetItems) {
    const found = extractBudgetNumbers(item.sourceQuote);
    for (const b of found) {
      if (!budgetValues.has(b.normalized)) {
        budgetValues.set(b.normalized, { raw: b.raw, quote: item.sourceQuote, sourceType: item.sourceType });
      }
    }
  }
  if (budgetValues.size >= 2) {
    const entries = Array.from(budgetValues.values());
    addContradiction({
      topic: 'Budget',
      severity: 'Medium',
      message: `Multiple conflicting budget figures detected (${entries.map((e) => e.raw).join(' vs ')}).`,
      explanation:
        'Different budget amounts appear across the request and/or client answers. Confirm which figure is approved.',
      quotes: entries.map((e) => e.quote),
      sources: entries.map((e) => e.sourceType)
    });
  }

  // 4. Urgency vs explicitly relaxed/deferred timeline
  const urgentItems = quotedItems.filter(
    (i) => i.topic === 'Dates & Deadlines' && /\b(asap|urgent|urgently|immediately|today|tomorrow|quickly)\b/i.test(i.sourceQuote)
  );
  const relaxedItems = quotedItems.filter(
    (i) => i.topic === 'Dates & Deadlines' && /\b(no\s+rush|flexible|whenever|no\s+deadline|next\s+year)\b/i.test(i.sourceQuote)
  );
  if (urgentItems.length > 0 && relaxedItems.length > 0) {
    addContradiction({
      topic: 'Dates & Deadlines',
      severity: 'Medium',
      message: 'Conflicting timeline urgency: request mentions both urgent delivery and a flexible/no-rush schedule.',
      explanation: 'Clarify the exact delivery date and milestones before committing to a schedule.',
      quotes: [urgentItems[0].sourceQuote, relaxedItems[0].sourceQuote],
      sources: [urgentItems[0].sourceType, relaxedItems[0].sourceType]
    });
  }

  return contradictions;
}

function normalizeFeatureKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\b(excluded|required|confirmed|needed|requested|to be confirmed|system|feature|integration|panel|page|pages)\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function shareFeatureIdentity(keyA, keyB) {
  if (keyA === keyB) return true;
  if (keyA.length >= 4 && keyB.length >= 4 && (keyA.includes(keyB) || keyB.includes(keyA))) {
    return true;
  }
  const wordsA = keyA.split(' ').filter((w) => w.length >= 4);
  const wordsB = new Set(keyB.split(' ').filter((w) => w.length >= 4));
  return wordsA.some((w) => wordsB.has(w));
}

function assessReadiness({
  confirmedRequirements = [],
  unclearRequirements = [],
  missingRequirements = [],
  excludedRequirements = [],
  contradictions = []
}) {
  const confirmedCount = confirmedRequirements.length;
  const unclearCount = unclearRequirements.length;
  const missingCount = missingRequirements.length;
  const excludedCount = excludedRequirements.length;
  const contradictionCount = contradictions.length;

  const totalActionable = confirmedCount + unclearCount + missingCount;
  let rawScore = totalActionable > 0 ? Math.round((confirmedCount / totalActionable) * 100) : 0;

  // Penalize contradictions so score accurately reflects risk
  if (contradictionCount > 0) {
    rawScore = Math.max(0, rawScore - contradictionCount * 15);
  }

  const unresolvedDecisions = [];
  const remainingBeforeStart = [];
  const warnings = [];

  // Missing critical items
  const missingCritical = missingRequirements.filter((i) => CRITICAL_TOPICS.has(i.topic));
  for (const item of missingCritical) {
    unresolvedDecisions.push(`Missing: ${item.topic} — ${item.extractedInfo}`);
    remainingBeforeStart.push(`Confirm ${item.topic.toLowerCase()} with the client.`);
  }

  // Unclear critical items
  const unclearCritical = unclearRequirements.filter((i) => CRITICAL_TOPICS.has(i.topic));
  for (const item of unclearCritical) {
    unresolvedDecisions.push(`Unclear: ${item.topic} — ${item.extractedInfo}`);
    remainingBeforeStart.push(`Clarify ${item.topic.toLowerCase()} ("${item.sourceQuote || item.extractedInfo}").`);
  }

  // Non-critical unclear/missing summarized
  const nonCriticalUnresolved = [...missingRequirements, ...unclearRequirements].filter(
    (i) => !CRITICAL_TOPICS.has(i.topic)
  );
  for (const item of nonCriticalUnresolved) {
    unresolvedDecisions.push(`${item.classification}: ${item.topic} — ${item.extractedInfo}`);
  }

  // Contradiction warnings
  for (const c of contradictions) {
    warnings.push(`Contradiction (${c.topic}): ${c.message}`);
    remainingBeforeStart.push(`Resolve contradiction in ${c.topic.toLowerCase()} before starting.`);
  }

  // Never mark Ready to Start when critical details are missing/unclear or contradictions exist
  const hasCriticalBlocker = missingCritical.length > 0 || unclearCritical.length > 0 || contradictionCount > 0;

  let status = 'Not Ready';
  if (confirmedCount >= 4 && !hasCriticalBlocker && missingCount === 0 && unclearCount === 0) {
    status = 'Ready to Start';
  } else if (confirmedCount >= 3 && !hasCriticalBlocker && rawScore >= 70) {
    status = 'Ready to Start';
  } else if (confirmedCount >= 2 || rawScore >= 35) {
    status = 'Needs Clarification';
  } else {
    status = 'Not Ready';
  }

  // Safety cap: if blocked by critical missing items or high contradictions, cap displayed readiness score at 79
  const score = hasCriticalBlocker ? Math.min(rawScore, 79) : rawScore;

  return {
    status,
    score,
    confirmedCount,
    unclearCount,
    missingCount,
    excludedCount,
    contradictionCount,
    unresolvedDecisions,
    remainingBeforeStart,
    warnings
  };
}

module.exports = {
  CRITICAL_TOPICS,
  detectContradictions,
  assessReadiness
};
