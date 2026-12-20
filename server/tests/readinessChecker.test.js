'use strict';

const { detectContradictions, assessReadiness } = require('../engine/readinessChecker');
const { analyzeRequest } = require('../engine/ruleEngine');

describe('Ready-to-Start Check & Contradiction Detection', () => {
  test('flags single-page vs five-pages contradiction', () => {
    const res = analyzeRequest(
      'The website should have five pages. The website must be a single page.'
    );
    expect(res.contradictions.length).toBeGreaterThanOrEqual(1);
    const pageConflict = res.contradictions.find((c) => c.topic === 'Pages & Screens');
    expect(pageConflict).toBeDefined();
    expect(res.readinessStatus.status).not.toBe('Ready to Start');
  });

  test('flags feature confirmed AND excluded contradiction', () => {
    const contradictions = detectContradictions([
      {
        topic: 'Features',
        extractedInfo: 'Payment integration',
        classification: 'Confirmed',
        sourceQuote: 'Need payment integration.',
        sourceType: 'Original Request',
        quoteVerified: true
      },
      {
        topic: 'Features',
        extractedInfo: 'Payment integration',
        classification: 'Excluded',
        sourceQuote: 'No payment integration is needed.',
        sourceType: 'Client Answer',
        quoteVerified: true
      }
    ]);

    expect(contradictions.length).toBe(1);
    expect(contradictions[0].message.toLowerCase()).toContain('payment');
  });

  test('flags conflicting budget numbers', () => {
    const contradictions = detectContradictions([
      {
        topic: 'Budget',
        extractedInfo: 'Budget: Rs 15,000',
        classification: 'Confirmed',
        sourceQuote: 'Budget is Rs 15,000.',
        sourceType: 'Original Request',
        quoteVerified: true
      },
      {
        topic: 'Budget',
        extractedInfo: 'Budget: Rs 30,000',
        classification: 'Confirmed',
        sourceQuote: 'Budget is Rs 30,000.',
        sourceType: 'Client Answer',
        quoteVerified: true
      }
    ]);

    expect(contradictions.length).toBe(1);
    expect(contradictions[0].topic).toBe('Budget');
  });

  test('never returns Ready to Start when critical missing items exist', () => {
    const status = assessReadiness({
      confirmedRequirements: [
        { topic: 'Project Type', extractedInfo: 'Website' },
        { topic: 'Pages & Screens', extractedInfo: 'Home page' },
        { topic: 'Features', extractedInfo: 'Contact form' }
      ],
      unclearRequirements: [],
      missingRequirements: [
        { topic: 'Dates & Deadlines', extractedInfo: 'Deadline missing' }
      ],
      excludedRequirements: [],
      contradictions: []
    });

    expect(status.status).not.toBe('Ready to Start');
    expect(status.remainingBeforeStart.length).toBeGreaterThan(0);
  });
});
