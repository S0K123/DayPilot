import mongoose from 'mongoose';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';

export const VALID_CATEGORIES = ALL_ACTIVITY_CATEGORIES;

const userPreferencesSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    interests: {
      type: [String],
      default: ['AI', 'Technology', 'Programming', 'Creativity', 'Fitness'],
    },
    preferredCategories: {
      type: [String],
      enum: VALID_CATEGORIES,
      default: ['technology', 'ai', 'learning', 'creativity', 'fitness'],
    },
    learningPreferences: {
      type: [String],
      default: ['Hands-on Projects', 'Interactive Challenges'],
    },
    availableFreeTimeMinutes: {
      type: Number,
      min: 10,
      max: 720,
      default: 60,
    },
    preferredActivityDuration: {
      type: Number,
      min: 10,
      max: 240,
      default: 30,
    },
    dailyStartTime: {
      type: String,
      default: '08:00',
      match: /^\d{2}:\d{2}$/,
    },
    dailyEndTime: {
      type: String,
      default: '22:00',
      match: /^\d{2}:\d{2}$/,
    },
    focusStyle: {
      type: String,
      enum: ['balanced', 'deep_work', 'sprint'],
      default: 'balanced',
    },
    goals: {
      type: [String],
      default: ['Stay consistent with daily priorities', 'Learn something practical each week'],
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const UserPreferences = mongoose.model('UserPreferences', userPreferencesSchema);
