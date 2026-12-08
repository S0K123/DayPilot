import mongoose from 'mongoose';
import { UserPreferences, VALID_CATEGORIES } from './UserPreferences.js';
import { WEIGHT_BOUNDS } from '../utils/preferenceWeights.js';

export { VALID_CATEGORIES };

function defaultCategoryWeights() {
  const weights = {};
  for (const cat of VALID_CATEGORIES) {
    weights[cat] = WEIGHT_BOUNDS.unselectedInitial;
  }
  return weights;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      default: null,
      // Required for email/password accounts; Google-only accounts have no local password.
      required: function passwordRequired() {
        return !this.googleId;
      },
    },
    googleId: {
      type: String,
      // Sparse + unique: accounts without Google Sign-In simply omit this field.
      index: { unique: true, sparse: true },
    },
    age: {
      type: Number,
      min: 13,
      max: 99,
      default: 20,
    },
    persona: {
      type: String,
      enum: ['student', 'young_professional', 'creator', 'explorer'],
      default: 'student',
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    preferences: {
      interests: {
        type: [String],
        default: [],
      },
      categories: {
        type: [String],
        enum: VALID_CATEGORIES,
        default: [],
      },
      learningPreferences: {
        type: [String],
        default: ['Hands-on Projects'],
      },
      availableFreeTimeMinutes: {
        type: Number,
        default: 60,
      },
      preferredActivityDuration: {
        type: Number,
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
        default: [],
      },
    },
    categoryWeights: {
      type: Map,
      of: Number,
      default: defaultCategoryWeights,
    },
    tagWeights: {
      type: Map,
      of: Number,
      default: () => ({}),
    },
    exploredCategoryCounts: {
      type: Map,
      of: Number,
      default: () => ({}),
    },
    likedActivityIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Activity' }],
    dislikedActivityIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Activity' }],
    savedActivityIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Activity' }],
    completedActivityIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Activity' }],
    streakDays: {
      type: Number,
      default: 0,
    },
    lastActiveDate: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    age: this.age,
    persona: this.persona,
    isDemo: this.isDemo,
    onboardingCompleted: this.onboardingCompleted,
    preferences: this.preferences,
    categoryWeights: Object.fromEntries(this.categoryWeights || []),
    tagWeights: Object.fromEntries(this.tagWeights || []),
    exploredCategoryCounts: Object.fromEntries(this.exploredCategoryCounts || []),
    likedActivityIds: this.likedActivityIds || [],
    dislikedActivityIds: this.dislikedActivityIds || [],
    savedActivityIds: this.savedActivityIds || [],
    completedActivityIds: this.completedActivityIds || [],
    streakDays: this.streakDays || 0,
    createdAt: this.createdAt,
  };
};

userSchema.methods.syncPreferencesCollection = async function () {
  return UserPreferences.findOneAndUpdate(
    { userId: this._id },
    {
      userId: this._id,
      interests: this.preferences?.interests || [],
      preferredCategories: this.preferences?.categories || [],
      learningPreferences: this.preferences?.learningPreferences || [],
      availableFreeTimeMinutes: this.preferences?.availableFreeTimeMinutes || 60,
      preferredActivityDuration: this.preferences?.preferredActivityDuration || 30,
      dailyStartTime: this.preferences?.dailyStartTime || '08:00',
      dailyEndTime: this.preferences?.dailyEndTime || '22:00',
      focusStyle: this.preferences?.focusStyle || 'balanced',
      goals: this.preferences?.goals || [],
      onboardingCompleted: Boolean(this.onboardingCompleted),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

export const User = mongoose.model('User', userSchema);
