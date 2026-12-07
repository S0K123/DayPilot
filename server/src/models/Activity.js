import mongoose from 'mongoose';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';

const resourceSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    url: { type: String, required: true },
    kind: { type: String, default: 'guide' },
  },
  { _id: false }
);

const activitySchema = new mongoose.Schema(
  {
    activityCode: {
      type: String,
      index: true,
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    category: {
      type: String,
      enum: ALL_ACTIVITY_CATEGORIES,
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['discover', 'challenge', 'learning_path', 'topic'],
      default: 'discover',
      index: true,
    },
    durationMinutes: {
      type: Number,
      min: 5,
      max: 240,
      default: 30,
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'stretch'],
      default: 'beginner',
    },
    energy: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    tags: {
      type: [String],
      default: [],
    },
    steps: {
      type: [String],
      default: [],
    },
    outcome: {
      type: String,
      default: '',
    },
    resources: {
      type: [resourceSchema],
      default: [],
    },
    trending: {
      type: Boolean,
      default: false,
    },
    isAiGenerated: {
      type: Boolean,
      default: false,
    },
    createdForUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Activity = mongoose.model('Activity', activitySchema);
