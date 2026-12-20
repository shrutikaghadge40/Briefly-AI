'use strict';

const { analyzeRequest } = require('../engine/ruleEngine');

describe('Rule-Based Analysis Engine', () => {
  test('extracts clear confirmed requirements with exact quotes', () => {
    const text = 'We need a login and registration system for our business website.';
    const res = analyzeRequest(text);

    const loginItem = res.confirmedRequirements.find((r) =>
      r.extractedInfo.toLowerCase().includes('login')
    );
    expect(loginItem).toBeDefined();
    expect(loginItem.quoteVerified).toBe(true);
    expect(text.toLowerCase()).toContain(loginItem.sourceQuote.toLowerCase());

    const typeItem = res.confirmedRequirements.find((r) => r.topic === 'Project Type');
    expect(typeItem).toBeDefined();
  });

  test('flags vague terms and missing details accurately', () => {
    const text = 'Build a modern website quickly. We will send the photos.';
    const res = analyzeRequest(text);

    expect(res.vagueTerms.some((v) => v.term === 'modern')).toBe(true);
    expect(res.vagueTerms.some((v) => v.term === 'quickly')).toBe(true);

    expect(res.unclearRequirements.some((r) => r.topic === 'Dates & Deadlines')).toBe(true);
    expect(res.missingRequirements.some((r) => r.topic === 'Budget')).toBe(true);
    expect(res.missingRequirements.some((r) => r.topic === 'Completion Criteria')).toBe(true);
  });

  test('handles negation properly — payment integration is Excluded, not Confirmed', () => {
    const res = analyzeRequest('Build a website. No payment integration is needed.');
    const confirmedPayment = res.confirmedRequirements.find((r) =>
      r.extractedInfo.toLowerCase().includes('payment')
    );
    const excludedPayment = res.excludedRequirements.find((r) =>
      r.extractedInfo.toLowerCase().includes('payment')
    );

    expect(confirmedPayment).toBeUndefined();
    expect(excludedPayment).toBeDefined();
  });

  test('handles uncertain wording — maybe later becomes Unclear', () => {
    const res = analyzeRequest('Build a website. Maybe we will add payment integration later.');
    const confirmedPayment = res.confirmedRequirements.find((r) =>
      r.extractedInfo.toLowerCase().includes('payment')
    );
    const unclearPayment = res.unclearRequirements.find((r) =>
      r.extractedInfo.toLowerCase().includes('payment')
    );

    expect(confirmedPayment).toBeUndefined();
    expect(unclearPayment).toBeDefined();
  });

  test('Client Answer Loop promotes Budget to Confirmed without overwriting original request', () => {
    const original = 'Build a website.';
    const res = analyzeRequest(original, {
      clientAnswers: [
        { id: 'ans_1', questionId: 'q_budget', answerText: 'Budget is Rs 15,000.' }
      ]
    });

    expect(res.originalRequest).toBe(original);
    const budget = res.confirmedRequirements.find((r) => r.topic === 'Budget');
    expect(budget).toBeDefined();
    expect(budget.sourceType).toBe('Client Answer');
    expect(budget.quoteVerified).toBe(true);
    expect(budget.sourceQuote).toContain('15,000');
    expect(res.missingRequirements.find((r) => r.topic === 'Budget')).toBeUndefined();
  });

  test('preserves manually edited brief fields during recalculation', () => {
    const res = analyzeRequest('Build a website.', {
      existingBrief: {
        projectTitle: 'Custom Client Portal',
        overview: 'Hand-edited overview text.',
        manuallyEditedFields: ['projectTitle', 'overview']
      },
      clientAnswers: [
        { id: 'ans_1', questionId: 'q_budget', answerText: 'Budget is Rs 20,000.' }
      ]
    });

    expect(res.brief.projectTitle).toBe('Custom Client Portal');
    expect(res.brief.overview).toBe('Hand-edited overview text.');
  });

  test('throws on empty input', () => {
    expect(() => analyzeRequest('   ')).toThrow();
  });
});
