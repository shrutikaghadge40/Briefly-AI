'use strict';

const mongoose = require('mongoose');

const requirementItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    topic: {
      type: String,
      required: true,
      trim: true
    },
    extractedInfo: {
      type: String,
      required: true,
      trim: true
    },
    classification: {
      type: String,
      enum: ['Confirmed', 'Unclear', 'Missing', 'Excluded'],
      required: true
    },
    sourceQuote: {
      type: String,
      default: ''
    },
    sourceType: {
      type: String,
      enum: ['Original Request', 'Client Answer', 'Rule Engine', 'Gemini AI'],
      default: 'Original Request'
    },
    sourceAnswerId: {
      type: String,
      default: null
    },
    quoteVerified: {
      type: Boolean,
      default: false
    },
    verificationNote: {
      type: String,
      default: ''
    },
    reason: {
      type: String,
      default: ''
    },
    suggestedQuestion: {
      type: String,
      default: ''
    },
    manualOverride: {
      type: Boolean,
      default: false
    },
    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium'
    },
    tags: [{ type: String }]
  },
  { _id: false }
);

const questionItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    topic: { type: String, default: 'General' },
    question: {
      type: String,
      required: [true, 'Question text is required.'],
      trim: true,
      maxlength: [1000, 'Question text is too long.']
    },
    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Medium'
    },
    relatedRequirementId: { type: String, default: null },
    isCustom: { type: Boolean, default: false },
    answered: { type: Boolean, default: false },
    latestAnswerId: { type: String, default: null },
    latestAnswerText: { type: String, default: '' }
  },
  { _id: false }
);

const contradictionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    topic: { type: String, required: true },
    severity: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'High'
    },
    message: { type: String, required: true },
    explanation: { type: String, default: '' },
    quotes: [{ type: String }],
    sources: [{ type: String }]
  },
  { _id: false }
);

const briefSchema = new mongoose.Schema(
  {
    projectTitle: { type: String, default: 'Untitled Project Brief', maxlength: 200 },
    overview: { type: String, default: 'To be confirmed' },
    objectives: { type: String, default: 'To be confirmed' },
    scope: { type: String, default: 'To be confirmed' },
    deliverables: { type: String, default: 'To be confirmed' },
    features: { type: String, default: 'To be confirmed' },
    constraints: { type: String, default: 'To be confirmed' },
    timeline: { type: String, default: 'To be confirmed' },
    responsibilities: { type: String, default: 'To be confirmed' },
    completionCriteria: { type: String, default: 'To be confirmed' },
    manuallyEditedFields: [{ type: String }]
  },
  { _id: false }
);

const readinessSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['Ready to Start', 'Needs Clarification', 'Not Ready'],
      default: 'Not Ready'
    },
    score: { type: Number, min: 0, max: 100, default: 0 },
    confirmedCount: { type: Number, default: 0 },
    unclearCount: { type: Number, default: 0 },
    missingCount: { type: Number, default: 0 },
    excludedCount: { type: Number, default: 0 },
    contradictionCount: { type: Number, default: 0 },
    unresolvedDecisions: [{ type: String }],
    remainingBeforeStart: [{ type: String }],
    warnings: [{ type: String }]
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner userId is required.'],
      index: true
    },
    projectTitle: {
      type: String,
      required: [true, 'Project title is required.'],
      trim: true,
      minlength: [2, 'Project title must be at least 2 characters.'],
      maxlength: [200, 'Project title must be at most 200 characters.']
    },
    originalRequest: {
      type: String,
      required: [true, 'Original client request is required.'],
      trim: true,
      minlength: [5, 'Original client request must be at least 5 characters.'],
      maxlength: [20000, 'Original client request must be at most 20000 characters.']
    },
    projectOverview: {
      type: String,
      default: ''
    },
    confirmedRequirements: {
      type: [requirementItemSchema],
      default: []
    },
    unclearRequirements: {
      type: [requirementItemSchema],
      default: []
    },
    missingRequirements: {
      type: [requirementItemSchema],
      default: []
    },
    excludedRequirements: {
      type: [requirementItemSchema],
      default: []
    },
    deliverables: {
      type: [String],
      default: []
    },
    brief: {
      type: briefSchema,
      default: () => ({})
    },
    questions: {
      type: [questionItemSchema],
      default: []
    },
    readinessStatus: {
      type: readinessSchema,
      default: () => ({})
    },
    contradictions: {
      type: [contradictionSchema],
      default: []
    },
    vagueTerms: {
      type: [
        new mongoose.Schema(
          {
            term: String,
            sourceQuote: String,
            sourceType: String,
            reason: String
          },
          { _id: false }
        )
      ],
      default: []
    },
    consentAccepted: {
      type: Boolean,
      default: false
    },
    analysisVersion: {
      type: Number,
      default: 1
    },
    aiReviewMeta: {
      used: { type: Boolean, default: false },
      verifiedCount: { type: Number, default: 0 },
      rejectedCount: { type: Number, default: 0 },
      reviewedAt: { type: Date, default: null }
    }
  },
  {
    timestamps: true
  }
);

projectSchema.index({ userId: 1, updatedAt: -1 });
projectSchema.index({ userId: 1, 'readinessStatus.status': 1 });

projectSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Project', projectSchema);
