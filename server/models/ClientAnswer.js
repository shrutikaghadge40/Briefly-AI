'use strict';

const mongoose = require('mongoose');

const clientAnswerSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required.'],
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required.'],
      index: true
    },
    questionId: {
      type: String,
      required: [true, 'questionId is required.'],
      trim: true
    },
    answerText: {
      type: String,
      required: [true, 'Answer text is required.'],
      trim: true,
      minlength: [1, 'Answer text cannot be empty.'],
      maxlength: [5000, 'Answer text must be at most 5000 characters.']
    },
    sourceType: {
      type: String,
      enum: ['Client Answer'],
      default: 'Client Answer',
      immutable: true
    }
  },
  {
    timestamps: true
  }
);

clientAnswerSchema.index({ projectId: 1, questionId: 1 });

clientAnswerSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('ClientAnswer', clientAnswerSchema);
