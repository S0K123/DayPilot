import mongoose from 'mongoose';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';

const userFeedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    activityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      default: null,
    },
    activityTitle: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ALL_ACTIVITY_CATEGORIES,
      required: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    action: {
      type: String,
      enum: ['like', 'dislike', 'save', 'dismiss', 'schedule', 'complete', 'explore'],
      required: true,
    },
    delta: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

export const UserFeedback = mongoose.model('UserFeedback', userFeedbackSchema);
export const Feedback = UserFeedback;
