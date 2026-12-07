import express from 'express';
import mongoose from 'mongoose';
import { UserFeedback } from '../models/UserFeedback.js';
import { UserPreferences, VALID_CATEGORIES } from '../models/UserPreferences.js';
import { Activity } from '../models/Activity.js';
import { RecommendationHistory } from '../models/RecommendationHistory.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { isValidTimeFormat, timeToMinutes } from '../utils/scheduler.js';
import { getAiStatus } from '../services/geminiService.js';
import {
  applyAdaptiveFeedbackWeights,
  applyPreferenceWeightsUpdate,
  computeInitialWeights,
  extractInterestTokens,
  WEIGHT_BOUNDS,
} from '../utils/preferenceWeights.js';

const router = express.Router();
router.use(requireAuth);

function sanitizeStringArray(arr, maxItems = 25, maxLen = 60) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const clean = String(item || '').trim().slice(0, maxLen);
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
    if (out.length >= maxItems) break;
  }
  return out;
}

router.get('/', async (req, res, next) => {
  try {
    const [prefsDoc, recentFeedback, savedActivities, completedActivities, recentHistory] =
      await Promise.all([
        UserPreferences.findOne({ userId: req.user._id }).lean(),
        UserFeedback.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20).lean(),
        Activity.find({ _id: { $in: req.user.savedActivityIds || [] } }).lean(),
        Activity.find({ _id: { $in: req.user.completedActivityIds || [] } }).lean(),
        RecommendationHistory.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(8).lean(),
      ]);

    res.json({
      user: req.user.toSafeJSON(),
      userPreferences: prefsDoc,
      recentFeedback,
      savedActivities,
      completedActivities,
      recommendationHistory: recentHistory,
      aiStatus: getAiStatus(),
    });
  } catch (err) {
    next(err);
  }
});

async function applyPreferenceUpdates(user, body, { isInitialOnboarding = false } = {}) {
  const {
    name,
    age,
    persona,
    interests,
    categories,
    learningPreferences,
    availableFreeTimeMinutes,
    preferredActivityDuration,
    dailyStartTime,
    dailyEndTime,
    focusStyle,
    goals,
    onboardingCompleted,
  } = body;

  if (name !== undefined && String(name).trim()) {
    user.name = String(name).trim().slice(0, 80);
  }
  if (age !== undefined) {
    user.age = Math.max(13, Math.min(99, Number(age) || 20));
  }
  if (persona && ['student', 'young_professional', 'creator', 'explorer'].includes(persona)) {
    user.persona = persona;
  }

  const start = dailyStartTime || user.preferences.dailyStartTime;
  const end = dailyEndTime || user.preferences.dailyEndTime;
  if (!isValidTimeFormat(start) || !isValidTimeFormat(end)) {
    throw new AppError('Active hours must be in HH:mm format.', 400);
  }
  if (timeToMinutes(end) <= timeToMinutes(start)) {
    throw new AppError('Daily end time must be after daily start time.', 400);
  }

  user.preferences.dailyStartTime = start;
  user.preferences.dailyEndTime = end;

  if (Array.isArray(interests)) {
    user.preferences.interests = sanitizeStringArray(interests, 25, 60);
  }
  if (Array.isArray(categories)) {
    user.preferences.categories = categories.filter((c) => VALID_CATEGORIES.includes(c));
  }
  if (Array.isArray(learningPreferences)) {
    user.preferences.learningPreferences = sanitizeStringArray(learningPreferences, 10, 60);
  }
  if (availableFreeTimeMinutes !== undefined) {
    user.preferences.availableFreeTimeMinutes = Math.max(
      10,
      Math.min(720, Number(availableFreeTimeMinutes) || 60)
    );
  }
  if (preferredActivityDuration !== undefined) {
    user.preferences.preferredActivityDuration = Math.max(
      10,
      Math.min(240, Number(preferredActivityDuration) || 30)
    );
  }
  if (focusStyle && ['balanced', 'deep_work', 'sprint'].includes(focusStyle)) {
    user.preferences.focusStyle = focusStyle;
  }
  if (Array.isArray(goals)) {
    user.preferences.goals = sanitizeStringArray(goals, 10, 120);
  }

  applyPreferenceWeightsUpdate(user, {
    selectedCategories: Array.isArray(categories) ? user.preferences.categories : null,
    interests: Array.isArray(interests) ? user.preferences.interests : null,
    isInitialOnboarding,
  });

  if (onboardingCompleted !== undefined) {
    user.onboardingCompleted = Boolean(onboardingCompleted);
  }

  await user.save();
  const prefsDoc = await user.syncPreferencesCollection();
  return { user: user.toSafeJSON(), userPreferences: prefsDoc };
}

router.patch('/', async (req, res, next) => {
  try {
    const result = await applyPreferenceUpdates(req.user, req.body, {
      isInitialOnboarding: false,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/onboarding', async (req, res, next) => {
  try {
    // Only recompute clean initial weights on genuine first-time onboarding
    const firstTime = !req.user.onboardingCompleted;
    const result = await applyPreferenceUpdates(
      req.user,
      {
        ...req.body,
        onboardingCompleted: true,
      },
      { isInitialOnboarding: firstTime }
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/interests', async (req, res, next) => {
  try {
    const interest = String(req.body.interest || '').trim().slice(0, 60);
    if (!interest) {
      throw new AppError('Please enter a non-empty interest or topic.', 400);
    }
    const existing = req.user.preferences.interests || [];
    if (!existing.some((i) => i.toLowerCase() === interest.toLowerCase())) {
      req.user.preferences.interests = [...existing, interest];
      applyPreferenceWeightsUpdate(req.user, {
        interests: [interest],
        isInitialOnboarding: false,
      });
      await req.user.save();
      await req.user.syncPreferencesCollection();
    }
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.delete('/interests', async (req, res, next) => {
  try {
    const interest = String(req.body.interest || req.query.interest || '').trim();
    const interestLower = interest.toLowerCase();
    if (!interestLower) {
      throw new AppError('Interest name is required.', 400);
    }
    req.user.preferences.interests = (req.user.preferences.interests || []).filter(
      (i) => i.toLowerCase() !== interestLower
    );

    // Clear unlearned interest weight entries that are no longer referenced by remaining interests
    const remainingTokens = new Set(extractInterestTokens(req.user.preferences.interests));
    for (const tok of extractInterestTokens([interest])) {
      if (!remainingTokens.has(tok)) {
        const w = req.user.tagWeights.get(tok);
        if (w !== undefined && w <= WEIGHT_BOUNDS.selectedInitial) {
          req.user.tagWeights.delete(tok);
        }
      }
    }

    await req.user.save();
    await req.user.syncPreferencesCollection();
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

router.post('/feedback', async (req, res, next) => {
  try {
    const { activityId, activityTitle, category, tags = [], action } = req.body;
    const validActions = ['like', 'dislike', 'save', 'dismiss', 'schedule', 'complete', 'explore'];
    if (!validActions.includes(action)) {
      throw new AppError('Invalid feedback action.', 400);
    }

    let resolvedTitle = activityTitle;
    let resolvedCategory = category;
    let resolvedTags = tags;

    if (activityId && mongoose.isValidObjectId(activityId)) {
      const act = await Activity.findById(activityId);
      if (act) {
        resolvedTitle = resolvedTitle || act.title;
        resolvedCategory = resolvedCategory || act.category;
        resolvedTags = resolvedTags.length > 0 ? resolvedTags : act.tags;
      }
    }

    if (!resolvedTitle || !VALID_CATEGORIES.includes(resolvedCategory)) {
      throw new AppError('Valid activityTitle and category are required for feedback.', 400);
    }

    // Count recent same-category actions of this type to apply smooth diminishing returns
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentSameCount = await UserFeedback.countDocuments({
      userId: req.user._id,
      category: resolvedCategory,
      action,
      createdAt: { $gte: oneHourAgo },
    });

    let isRemovingSave = false;
    if (action === 'save' && activityId) {
      isRemovingSave = req.user.savedActivityIds.some(
        (id) => String(id) === String(activityId)
      );
    }

    const { appliedCategoryDelta, skippedDuplicate } = applyAdaptiveFeedbackWeights({
      user: req.user,
      category: resolvedCategory,
      tags: resolvedTags,
      action,
      activityId,
      isRemovingSave,
      recentSameCategoryActions: recentSameCount,
    });

    let feedback = null;
    if (!skippedDuplicate) {
      feedback = await UserFeedback.create({
        userId: req.user._id,
        activityId: activityId || null,
        activityTitle: resolvedTitle,
        category: resolvedCategory,
        tags: resolvedTags,
        action,
        delta: appliedCategoryDelta,
      });
    }

    if (action === 'explore' && !skippedDuplicate) {
      const prev = req.user.exploredCategoryCounts.get(resolvedCategory) ?? 0;
      req.user.exploredCategoryCounts.set(resolvedCategory, prev + 1);
    }

    let saved = false;
    if (action === 'save' && activityId) {
      if (isRemovingSave) {
        req.user.savedActivityIds = req.user.savedActivityIds.filter(
          (id) => String(id) !== String(activityId)
        );
        saved = false;
      } else {
        req.user.savedActivityIds.push(activityId);
        saved = true;
      }
    }

    let completed = false;
    if (action === 'complete' && activityId) {
      const exists = req.user.completedActivityIds.some((id) => String(id) === String(activityId));
      if (!exists) {
        req.user.completedActivityIds.push(activityId);
      }
      completed = true;
    }

    if (action === 'like' && activityId) {
      if (!req.user.likedActivityIds.some((id) => String(id) === String(activityId))) {
        req.user.likedActivityIds.push(activityId);
      }
      req.user.dislikedActivityIds = req.user.dislikedActivityIds.filter(
        (id) => String(id) !== String(activityId)
      );
    }

    if ((action === 'dislike' || action === 'dismiss') && activityId) {
      if (!req.user.dislikedActivityIds.some((id) => String(id) === String(activityId))) {
        req.user.dislikedActivityIds.push(activityId);
      }
      req.user.likedActivityIds = req.user.likedActivityIds.filter(
        (id) => String(id) !== String(activityId)
      );
    }

    await req.user.save();

    res.json({
      feedback,
      appliedDelta: appliedCategoryDelta,
      skippedDuplicate,
      saved,
      completed,
      savedActivityIds: req.user.savedActivityIds,
      completedActivityIds: req.user.completedActivityIds,
      likedActivityIds: req.user.likedActivityIds,
      dislikedActivityIds: req.user.dislikedActivityIds,
      categoryWeights: Object.fromEntries(req.user.categoryWeights),
      tagWeights: Object.fromEntries(req.user.tagWeights),
      exploredCategoryCounts: Object.fromEntries(req.user.exploredCategoryCounts),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-weights', async (req, res, next) => {
  try {
    const initial = computeInitialWeights({
      selectedCategories: req.user.preferences?.categories || [],
      interests: req.user.preferences?.interests || [],
    });
    for (const cat of VALID_CATEGORIES) {
      req.user.categoryWeights.set(cat, initial.categoryWeights[cat]);
    }
    req.user.tagWeights = new Map(Object.entries(initial.tagWeights));
    req.user.exploredCategoryCounts = new Map();
    await req.user.save();
    res.json({ user: req.user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
});

export default router;
