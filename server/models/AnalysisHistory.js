'use strict';

const mongoose = require('mongoose');

const analysisHistorySchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required.'],
      index: true
    },
    analysisVersion: {
      type: Number,
      required: [true, 'analysisVersion is required.'],
      min: 1
    },
    trigger: {
      type: String,
      enum: ['Initial Save', 'Re-Analysis', 'Client Answer Added', 'Client Answer Updated', 'Client Answer Deleted', 'Manual Brief Edit', 'AI Review'],
      default: 'Initial Save'
    },
    analysisResults: {
      confirmedCount: { type: Number, default: 0 },
      unclearCount: { type: Number, default: 0 },
      missingCount: { type: Number, default: 0 },
      excludedCount: { type: Number, default: 0 },
      contradictionCount: { type: Number, default: 0 },
      readinessStatus: { type: String, default: 'Not Ready' },
      readinessScore: { type: Number, default: 0 }
    }
  },
  {
    timestamps: true
  }
);

analysisHistorySchema.index({ projectId: 1, analysisVersion: -1 });

analysisHistorySchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('AnalysisHistory', analysisHistorySchema);
