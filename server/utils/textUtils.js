'use strict';

/**
 * Normalize whitespace while keeping character intent intact.
 */
function normalizeWhitespace(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
}

/**
 * Split text into sentences / clauses while preserving exact substrings.
 */
function splitIntoSentences(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const raw = text
    .replace(/\r\n/g, '\n')
    .split(/(?<=[.!?;\n])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return raw;
}

/**
 * Split text into fine-grained clauses (handles "X, but no Y" or "X; however Y").
 */
function splitIntoClauses(sentence) {
  if (typeof sentence !== 'string' || !sentence.trim()) return [];
  return sentence
    .split(/(?:,\s*(?:but|however|except|though|although)\s+|;\s*)/i)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

/**
 * Escape HTML to prevent XSS when rendering untrusted text.
 */
function escapeHtml(value) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape special regex characters in a literal string.
 */
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Case-insensitive exact quote lookup inside a source text.
 * Returns the exact slice from sourceText (preserving original casing) or null.
 */
function findExactSlice(sourceText, candidateQuote) {
  if (typeof sourceText !== 'string' || typeof candidateQuote !== 'string') {
    return null;
  }
  const quote = candidateQuote.trim();
  if (!quote) return null;

  const directIdx = sourceText.indexOf(quote);
  if (directIdx !== -1) {
    return sourceText.slice(directIdx, directIdx + quote.length);
  }

  const lowerSource = sourceText.toLowerCase();
  const lowerQuote = quote.toLowerCase();
  const ciIdx = lowerSource.indexOf(lowerQuote);
  if (ciIdx !== -1) {
    return sourceText.slice(ciIdx, ciIdx + quote.length);
  }

  return null;
}

/**
 * Deduplicate array of strings case-insensitively while preserving order.
 */
function uniqueStrings(arr) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const key = String(item).trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(String(item).trim());
    }
  }
  return out;
}

/**
 * Generate a short deterministic-looking unique ID with prefix.
 */
function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

module.exports = {
  normalizeWhitespace,
  splitIntoSentences,
  splitIntoClauses,
  escapeHtml,
  escapeRegExp,
  findExactSlice,
  uniqueStrings,
  makeId
};
