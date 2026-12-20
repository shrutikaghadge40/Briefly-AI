'use strict';

const {
  detectNegation,
  detectUncertainty,
  verifyQuoteAgainstSources,
  enforceQuoteLock
} = require('../engine/quoteVerifier');

describe('Quote Lock with Negation & Uncertainty Awareness', () => {
  test('verifies an exact matching quote as Confirmed when affirmative', () => {
    const sources = [
      { text: 'We need a login and registration system.', sourceType: 'Original Request', answerId: null }
    ];
    const result = verifyQuoteAgainstSources('login and registration system', sources, {
      targetTerm: 'login',
      proposedClassification: 'Confirmed'
    });

    expect(result.verified).toBe(true);
    expect(result.exactQuote).toBe('login and registration system');
    expect(result.safeClassification).toBe('Confirmed');
    expect(result.sourceType).toBe('Original Request');
  });

  test('detects negation and classifies as Excluded instead of Confirmed', () => {
    const sources = [
      { text: 'No payment integration is needed.', sourceType: 'Original Request', answerId: null }
    ];
    const neg = detectNegation('No payment integration is needed.', 'payment');
    expect(neg.isNegated).toBe(true);

    const result = verifyQuoteAgainstSources('No payment integration is needed.', sources, {
      targetTerm: 'payment',
      proposedClassification: 'Confirmed'
    });

    expect(result.verified).toBe(true);
    expect(result.safeClassification).toBe('Excluded');
  });

  test('detects uncertainty and downgrades Confirmed to Unclear', () => {
    const sources = [
      { text: 'Maybe we will add payment integration later.', sourceType: 'Original Request', answerId: null }
    ];
    const unc = detectUncertainty('Maybe we will add payment integration later.', 'payment');
    expect(unc.isUncertain).toBe(true);

    const result = verifyQuoteAgainstSources('Maybe we will add payment integration later.', sources, {
      targetTerm: 'payment',
      proposedClassification: 'Confirmed'
    });

    expect(result.verified).toBe(true);
    expect(result.safeClassification).toBe('Unclear');
  });

  test('failed quote verification NEVER results in Confirmed', () => {
    const sources = [
      { text: 'Build a simple website.', sourceType: 'Original Request', answerId: null }
    ];
    const result = verifyQuoteAgainstSources('We require a GraphQL API', sources, {
      proposedClassification: 'Confirmed'
    });

    expect(result.verified).toBe(false);
    expect(result.safeClassification).not.toBe('Confirmed');
    expect(result.safeClassification).toBe('Unclear');
  });

  test('enforceQuoteLock separates verified vs rejected suggestions', () => {
    const sources = [
      { text: 'Build a portfolio website with a contact form.', sourceType: 'Original Request', answerId: null }
    ];
    const { verified, rejected } = enforceQuoteLock(
      [
        { extractedInfo: 'Contact form', sourceQuote: 'contact form', classification: 'Confirmed' },
        { extractedInfo: 'Blockchain login', sourceQuote: 'blockchain wallet auth', classification: 'Confirmed' }
      ],
      sources
    );

    expect(verified).toHaveLength(1);
    expect(verified[0].quoteVerified).toBe(true);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].quoteVerified).toBe(false);
    expect(rejected[0].classification).not.toBe('Confirmed');
  });
});
