'use strict';

const { runSecondReaderReview, parseJsonResponse } = require('../services/geminiService');

describe('Gemini AI Second Reader Service', () => {
  test('parses raw and fenced JSON cleanly', () => {
    expect(parseJsonResponse('{"suggestions":[]}')).toEqual({ suggestions: [] });
    expect(parseJsonResponse('```json\n{"suggestions":[]}\n```')).toEqual({ suggestions: [] });
    expect(parseJsonResponse('not json')).toBeNull();
  });

  test('falls back safely when Gemini client is unavailable', async () => {
    const res = await runSecondReaderReview('Build a modern website.', { aiClient: null });
    expect(res.usedFallback).toBe(true);
    expect(res.verifiedSuggestions).toEqual([]);
  });

  test('falls back safely when Gemini API throws an error', async () => {
    const failingClient = {
      models: {
        generateContent: jest.fn().mockRejectedValue(new Error('Network timeout'))
      }
    };

    const res = await runSecondReaderReview('Build a modern website.', {
      aiClient: failingClient
    });

    expect(res.usedFallback).toBe(true);
    expect(res.available).toBe(true);
    expect(res.verifiedSuggestions).toEqual([]);
  });

  test('verifies AI quotes with Quote Lock and rejects hallucinated quotes', async () => {
    const mockClient = {
      models: {
        generateContent: jest.fn().mockResolvedValue({
          text: JSON.stringify({
            suggestions: [
              {
                topic: 'Design Preferences',
                extractedInfo: 'Modern styling needs definition',
                classification: 'Confirmed', // Should be downgraded to Unclear!
                sourceQuote: 'modern website',
                reason: 'Subjective aesthetic term.'
              },
              {
                topic: 'Features',
                extractedInfo: 'Hallucinated crypto payment feature',
                classification: 'Confirmed',
                sourceQuote: 'accept bitcoin payments',
                reason: 'Invented requirement.'
              }
            ],
            possibleContradictions: [],
            clarificationQuestions: [
              { topic: 'Design', question: 'Share 2 reference sites.', priority: 'Low' }
            ]
          })
        })
      }
    };

    const res = await runSecondReaderReview('Build a modern website quickly.', {
      aiClient: mockClient
    });

    expect(res.usedFallback).toBe(false);
    expect(res.verifiedSuggestions).toHaveLength(1);
    expect(res.verifiedSuggestions[0].classification).not.toBe('Confirmed');
    expect(res.verifiedSuggestions[0].quoteVerified).toBe(true);

    expect(res.rejectedSuggestions).toHaveLength(1);
    expect(res.rejectedSuggestions[0].quoteVerified).toBe(false);
    expect(res.clarificationQuestions).toHaveLength(1);
  });
});
