'use strict';

const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const ClientAnswer = require('../models/ClientAnswer');
const AnalysisHistory = require('../models/AnalysisHistory');

describe('Mongoose Model Validation', () => {
  test('User model rejects invalid email and missing fields', () => {
    const bad = new User({ name: 'A', email: 'not-an-email', passwordHash: '' });
    const err = bad.validateSync();
    expect(err.errors.name).toBeDefined();
    expect(err.errors.email).toBeDefined();
    expect(err.errors.passwordHash).toBeDefined();

    const good = new User({
      name: 'Shrutika Ghadge',
      email: 'shrutika@example.com',
      passwordHash: '$2a$12$hashedvalueplaceholder'
    });
    expect(good.validateSync()).toBeUndefined();
  });

  test('Project model validates required fields and enum classifications', () => {
    const bad = new Project({ projectTitle: 'X', originalRequest: 'Hi' });
    const err = bad.validateSync();
    expect(err.errors.userId).toBeDefined();
    expect(err.errors.projectTitle).toBeDefined();
    expect(err.errors.originalRequest).toBeDefined();

    const good = new Project({
      userId: new mongoose.Types.ObjectId(),
      projectTitle: 'Company Website Brief',
      originalRequest: 'Build a modern business website with five pages.',
      consentAccepted: true
    });
    expect(good.validateSync()).toBeUndefined();
  });

  test('ClientAnswer enforces immutable sourceType "Client Answer"', () => {
    const ans = new ClientAnswer({
      projectId: new mongoose.Types.ObjectId(),
      userId: new mongoose.Types.ObjectId(),
      questionId: 'q_budget',
      answerText: 'Budget is Rs 15,000.'
    });
    expect(ans.validateSync()).toBeUndefined();
    expect(ans.sourceType).toBe('Client Answer');
  });

  test('AnalysisHistory validates version >= 1', () => {
    const bad = new AnalysisHistory({
      projectId: new mongoose.Types.ObjectId(),
      analysisVersion: 0
    });
    expect(bad.validateSync().errors.analysisVersion).toBeDefined();
  });
});
