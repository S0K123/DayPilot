import mongoose from 'mongoose';

const recommendationItemSchema = new mongoose.Schema(
  {
    activityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      default: null,
    },
    title: { type: String, required: true },
    category: { type: String, required: true },
    durationMinutes: { type: Number, default: 30 },
    matchReason: { type: String, default: '' },
  },
  { _id: false }
);

const recommendationHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    contextType: {
      type: String,
      enum: ['discover', 'explore_spark'],
      default: 'discover',
    },
    availableMinutes: {
      type: Number,
      default: 30,
    },
    requestedCategory: {
      type: String,
      default: 'all',
    },
    mood: {
      type: String,
      default: 'any',
    },
    aiMode: {
      type: String,
      default: 'smart-fallback',
    },
    items: {
      type: [recommendationItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const RecommendationHistory = mongoose.model(
  'RecommendationHistory',
  recommendationHistorySchema
);
