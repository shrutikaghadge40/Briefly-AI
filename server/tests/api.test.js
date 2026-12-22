'use strict';

// Keep API tests independent of the developer's local .env file.
process.env.NODE_ENV = 'test';
process.env.GEMINI_API_KEY = '';

const request = require('supertest');
const app = require('../app');
describe('Briefly AI REST API Endpoints', () => {
  test('GET /api/health returns 200 and service status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('Briefly AI API');
    expect(res.body.database).toBeDefined();
    expect(res.body.ai).toBeDefined();
  });

  test('POST /api/analyze analyzes a valid client request', async () => {
    const res = await request(app)
      .post('/api/analyze')
      .send({
        requestText:
          'Build a modern website quickly. We need a login and registration system. No payment integration is needed.'
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.analysis).toBeDefined();
    expect(res.body.analysis.confirmedRequirements.length).toBeGreaterThanOrEqual(1);
    expect(res.body.analysis.excludedRequirements.length).toBeGreaterThanOrEqual(1);
    expect(res.body.analysis.readinessStatus).toBeDefined();
  });

  test('POST /api/analyze rejects empty input with 400', async () => {
    const res = await request(app).post('/api/analyze').send({ requestText: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/analyze rejects overly short input with 400', async () => {
    const res = await request(app).post('/api/analyze').send({ requestText: 'hi' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/ai-review returns graceful fallback response when Gemini not configured', async () => {
    const res = await request(app)
      .post('/api/ai-review')
      .send({ requestText: 'Build a simple portfolio website.' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.review).toBeDefined();
    expect(Array.isArray(res.body.review.verifiedSuggestions)).toBe(true);
  });

  test('Protected /api/projects route returns 503 when DB offline or 401 without auth', async () => {
    const res = await request(app).get('/api/projects');
    expect([401, 503]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/unknown-endpoint returns 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
