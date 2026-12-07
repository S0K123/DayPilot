import express from 'express';
import { Activity } from '../models/Activity.js';
import { UserFeedback } from '../models/UserFeedback.js';
import { RecommendationHistory } from '../models/RecommendationHistory.js';
import { Task } from '../models/Task.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getMlRecommendations } from '../services/mlService.js';
import { generateOpenEndedDiscover } from '../services/geminiService.js';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';
import { applyAdaptiveFeedbackWeights } from '../utils/preferenceWeights.js';
import {
  computeEndTime,
  findConflicts,
  findNextAvailableSlot,
  getCurrentTimeString,
  getTodayDateString,
  isValidTimeFormat,
} from '../utils/scheduler.js';

const router = express.Router();
router.use(requireAuth);

router.post('/recommendations', async (req, res, next) => {
  try {
    const defaultMins = req.user.preferences?.preferredActivityDuration || 30;
    const availableMinutes = Math.max(
      10,
      Math.min(240, Number(req.body.availableMinutes) || 60)
    );
    const preferredDuration = Math.max(
      10,
      Math.min(availableMinutes, Number(req.body.preferredDuration) || defaultMins)
    );
    const category = req.body.category || 'all';
    const difficulty = req.body.difficulty || 'all';
    const mood = req.body.mood || 'any';
    const searchQuery = String(req.body.searchQuery || '').trim();
    const includeAiDiscovery = Boolean(req.body.includeAiDiscovery) || Boolean(searchQuery);
    const localDate = req.body.localDate || getTodayDateString();
    const currentTime = req.body.currentTime || getCurrentTimeString();
    const timezone = req.body.timezone || 'Local';

    // Track repeated category exploration with diminishing returns
    if (category !== 'all' && ALL_ACTIVITY_CATEGORIES.includes(category)) {
      const prevCount = req.user.exploredCategoryCounts.get(category) ?? 0;
      req.user.exploredCategoryCounts.set(category, prevCount + 1);
      applyAdaptiveFeedbackWeights({
        user: req.user,
        category,
        tags: [],
        action: 'explore',
        recentSameCategoryActions: prevCount,
      });
      await req.user.save();
    }

    // 1. Dataset + persisted tagged activities -> Python FastAPI Scikit-learn TF-IDF ranking
    const candidateActivities = await Activity.find({
      $or: [{ isAiGenerated: false }, { createdForUserId: req.user._id }],
    }).lean();

    const mlResult = await getMlRecommendations({
      user: req.user,
      activities: candidateActivities,
      availableMinutes,
      preferredDuration,
      category,
      difficulty,
      searchQuery,
      topK: 6,
    });

    // 2. Open-ended Gemini contextual suggestions when searching custom topics or requesting AI discovery
    let aiSection = { aiMode: 'not-requested', intro: '', relatedTopics: [], items: [] };
    if (includeAiDiscovery) {
      const dismissedFeedback = await UserFeedback.find({
        userId: req.user._id,
        action: { $in: ['dismiss', 'dislike'] },
      })
        .sort({ createdAt: -1 })
        .limit(20);
      const dismissedTitles = dismissedFeedback.map((f) => f.activityTitle);

      const generated = await generateOpenEndedDiscover({
        user: req.user,
        searchQuery,
        availableMinutes,
        category,
        difficulty,
        mood,
        localDate,
        currentTime,
        timezone,
        dismissedTitles,
      });

      // Convert Gemini-generated suggestions into tagged Activity docs so future ML rankings include them
      const persistedAiItems = [];
      for (const item of generated.items || []) {
        const existing = await Activity.findOne({
          title: item.title,
          createdForUserId: req.user._id,
        }).lean();

        if (existing) {
          persistedAiItems.push({ ...existing, matchReason: item.matchReason, sourceEngine: item.sourceEngine });
        } else {
          const created = await Activity.create({
            ...item,
            isAiGenerated: true,
            createdForUserId: req.user._id,
          });
          persistedAiItems.push({
            ...created.toObject(),
            matchReason: item.matchReason,
            sourceEngine: item.sourceEngine,
          });
        }
      }

      aiSection = {
        aiMode: generated.aiMode,
        aiNotice: generated.aiNotice || null,
        intro: generated.intro,
        relatedTopics: generated.relatedTopics || [],
        items: persistedAiItems,
      };
    }

    // Log batch in RecommendationHistory
    const combinedForHistory = [
      ...(mlResult.recommendations || []).slice(0, 4),
      ...(aiSection.items || []).slice(0, 2),
    ];

    if (combinedForHistory.length > 0) {
      await RecommendationHistory.create({
        userId: req.user._id,
        contextType: 'discover',
        availableMinutes,
        requestedCategory: category,
        mood,
        aiMode: `${mlResult.engine}${aiSection.items.length > 0 ? `+${aiSection.aiMode}` : ''}`,
        items: combinedForHistory.map((p) => ({
          activityId: p._id || null,
          title: p.title,
          category: p.category,
          durationMinutes: p.durationMinutes,
          matchReason: p.matchReason || '',
        })),
      });
    }

    res.json({
      mlEngine: mlResult.engine,
      totalDatasetCount: mlResult.totalCandidates,
      filteredCount: mlResult.filteredCount,
      availableMinutes,
      preferredDuration,
      category,
      difficulty,
      searchQuery,
      mlRecommendations: mlResult.recommendations || [],
      aiDiscovery: aiSection,
      // Keep backward-compatible top-level `recommendations` array
      recommendations: mlResult.recommendations || [],
    });
  } catch (err) {
    next(err);
  }
});

router.get('/history', async (req, res, next) => {
  try {
    const history = await RecommendationHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

router.post('/schedule', async (req, res, next) => {
  try {
    const { activityId, title, summary, category, durationMinutes, tags, date, startTime, localDate, currentTime } = req.body;
    let sourceActivity = null;

    if (activityId) {
      sourceActivity = await Activity.findById(activityId);
    }

    const taskTitle = sourceActivity?.title || title;
    if (!taskTitle) {
      throw new AppError('Activity title or activityId is required.', 400);
    }

    const finalDuration = Math.max(
      10,
      Math.min(240, Number(durationMinutes || sourceActivity?.durationMinutes || 30))
    );
    const targetDate = date || getTodayDateString();
    const taskCategory = sourceActivity?.category || category || 'learning';

    const dayTasks = await Task.find({
      userId: req.user._id,
      scheduledDate: targetDate,
      startTime: { $ne: null },
    });

    let chosenStart = startTime || null;
    let chosenEnd = null;

    if (chosenStart) {
      if (!isValidTimeFormat(chosenStart)) {
        throw new AppError('Start time must be in HH:mm format.', 400);
      }
      chosenEnd = computeEndTime(chosenStart, finalDuration);
      const conflicts = findConflicts(dayTasks, chosenStart, chosenEnd);
      if (conflicts.length > 0) {
        throw new AppError(
          `Slot ${chosenStart}–${chosenEnd} conflicts with "${conflicts[0].title}".`,
          409
        );
      }
    } else {
      const todayStr = localDate || getTodayDateString();
      const minStart = targetDate === todayStr ? (isValidTimeFormat(currentTime) ? currentTime : getCurrentTimeString()) : null;
      const slot = findNextAvailableSlot(
        dayTasks,
        finalDuration,
        req.user.preferences?.dailyStartTime || '08:00',
        req.user.preferences?.dailyEndTime || '22:00',
        minStart
      );
      if (slot) {
        chosenStart = slot.startTime;
        chosenEnd = slot.endTime;
      }
    }

    const steps = sourceActivity?.steps || [];
    const task = await Task.create({
      userId: req.user._id,
      title: taskTitle,
      notes: sourceActivity?.summary || summary || '',
      category: taskCategory,
      priority: 'medium',
      estimatedMinutes: finalDuration,
      dueDate: targetDate,
      scheduledDate: chosenStart ? targetDate : null,
      startTime: chosenStart,
      endTime: chosenEnd,
      source: sourceActivity?.type && sourceActivity.type !== 'discover' ? 'explore' : 'discover',
      subtasks: steps.map((s) => ({ title: s, done: false })),
    });

    const activeTags = sourceActivity?.tags || tags || [];
    const { appliedCategoryDelta } = applyAdaptiveFeedbackWeights({
      user: req.user,
      category: taskCategory,
      tags: activeTags,
      action: 'schedule',
    });

    await UserFeedback.create({
      userId: req.user._id,
      activityId: sourceActivity?._id || null,
      activityTitle: taskTitle,
      category: taskCategory,
      tags: activeTags,
      action: 'schedule',
      delta: appliedCategoryDelta,
    });
    await req.user.save();

    res.status(201).json({
      task,
      scheduledIntoSlot: Boolean(chosenStart),
      updatedWeights: Object.fromEntries(req.user.categoryWeights),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
