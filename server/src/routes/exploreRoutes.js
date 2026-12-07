import express from 'express';
import { Activity } from '../models/Activity.js';
import { RecommendationHistory } from '../models/RecommendationHistory.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateExploreSpark, generateOpenEndedDiscover } from '../services/geminiService.js';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';
import { getCurrentTimeString, getTodayDateString } from '../utils/scheduler.js';
import { applyAdaptiveFeedbackWeights } from '../utils/preferenceWeights.js';

const router = express.Router();
router.use(requireAuth);

const HOBBY_CATEGORIES = ['creativity', 'music', 'reading', 'fitness', 'entertainment'];
const TECH_CATEGORIES = ['technology', 'ai', 'programming'];

router.get('/', async (req, res, next) => {
  try {
    const category = req.query.category || 'all';
    const section = req.query.section || 'all';
    const search = String(req.query.search || '').trim().toLowerCase();

    const filter = {
      $or: [{ isAiGenerated: false }, { createdForUserId: req.user._id }],
    };
    if (category !== 'all') {
      filter.category = category;
    }

    let allItems = await Activity.find(filter).sort({ trending: -1, createdAt: -1 }).lean();

    if (search) {
      allItems = allItems.filter(
        (item) =>
          item.title.toLowerCase().includes(search) ||
          item.summary.toLowerCase().includes(search) ||
          item.category.toLowerCase().includes(search) ||
          (item.tags || []).some((t) => t.toLowerCase().includes(search))
      );
    }

    const savedSet = new Set((req.user.savedActivityIds || []).map(String));
    const completedSet = new Set((req.user.completedActivityIds || []).map(String));

    // Group into rich Explore sections
    const sections = {
      discoverNew: allItems.filter((i) => i.isAiGenerated || i.type === 'discover').slice(0, 18),
      trending: allItems.filter((i) => i.trending),
      learnNew: allItems.filter(
        (i) => i.type === 'learning_path' || i.category === 'learning' || i.category === 'reading'
      ),
      creativeChallenges: allItems.filter(
        (i) => i.type === 'challenge' || i.category === 'creativity'
      ),
      techDiscovery: allItems.filter((i) => TECH_CATEGORIES.includes(i.category)),
      hobbyDiscovery: allItems.filter((i) => HOBBY_CATEGORIES.includes(i.category)),
      personalDevelopment: allItems.filter((i) => i.category === 'personal_development'),
      savedItems: allItems.filter((i) => savedSet.has(String(i._id))),
      completedItems: allItems.filter((i) => completedSet.has(String(i._id))),
    };

    // Derive related topics from tags
    const tagCounts = new Map();
    for (const item of allItems.slice(0, 40)) {
      for (const tag of item.tags || []) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
    const relatedTopics = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);

    res.json({
      totalCount: allItems.length,
      section,
      items: allItems,
      sections,
      challenges: sections.creativeChallenges,
      learningPaths: sections.learnNew,
      topics: allItems.filter((i) => i.type === 'topic' || i.type === 'discover'),
      savedItems: sections.savedItems,
      savedIds: Array.from(savedSet),
      completedIds: Array.from(completedSet),
      relatedTopics,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Allows users to enter their own custom exploration idea and persist it as a tagged Activity.
 */
router.post('/custom', async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const summary = String(req.body.summary || '').trim();
    const category = ALL_ACTIVITY_CATEGORIES.includes(req.body.category)
      ? req.body.category
      : 'learning';
    const durationMinutes = Math.max(10, Math.min(180, Number(req.body.durationMinutes) || 30));
    const tags = Array.isArray(req.body.tags)
      ? req.body.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
      : [category, 'custom-idea'];

    if (!title) {
      throw new AppError('Please provide a title for your exploration idea.', 400);
    }

    const created = await Activity.create({
      title,
      summary: summary || `Personal exploration idea around ${title}.`,
      category,
      type: 'topic',
      durationMinutes,
      difficulty: 'beginner',
      tags,
      steps: [
        `Research and gather 1-2 starting references for ${title}`,
        `Spend ${durationMinutes} minutes hands-on experimenting`,
        'Note key takeaways and mark completed',
      ],
      outcome: `Completed personal exploration: ${title}`,
      resources: [
        {
          label: `Explore "${title}" resources`,
          url: `https://www.google.com/search?q=${encodeURIComponent(title)}`,
          kind: 'guide',
        },
      ],
      isAiGenerated: true,
      createdForUserId: req.user._id,
    });

    res.status(201).json({ activity: created });
  } catch (err) {
    next(err);
  }
});

router.post('/spark', async (req, res, next) => {
  try {
    const {
      mode = 'surprise',
      category = 'all',
      topicPrompt = '',
      localDate = getTodayDateString(),
      currentTime = getCurrentTimeString(),
      timezone = 'Local',
      availableMinutes = req.user.preferences?.availableFreeTimeMinutes || 45,
    } = req.body;

    // Record exploration interest weight boost with diminishing returns when probing a category
    if (category !== 'all' && ALL_ACTIVITY_CATEGORIES.includes(category)) {
      const prev = req.user.exploredCategoryCounts.get(category) ?? 0;
      req.user.exploredCategoryCounts.set(category, prev + 1);
      applyAdaptiveFeedbackWeights({
        user: req.user,
        category,
        tags: [],
        action: 'explore',
        recentSameCategoryActions: prev,
      });
      await req.user.save();
    }

    const aiResult = await generateExploreSpark({
      user: req.user,
      mode,
      category,
      topicPrompt,
      localDate,
      currentTime,
      timezone,
      availableMinutes,
    });

    if (aiResult && aiResult.items && aiResult.items.length > 0) {
      const persisted = await Activity.insertMany(
        aiResult.items.map((item) => ({
          ...item,
          isAiGenerated: true,
          createdForUserId: req.user._id,
        }))
      );
      await RecommendationHistory.create({
        userId: req.user._id,
        contextType: 'explore_spark',
        requestedCategory: category,
        aiMode: aiResult.aiMode,
        items: persisted.map((p) => ({
          activityId: p._id,
          title: p.title,
          category: p.category,
          durationMinutes: p.durationMinutes,
        })),
      });
      return res.json({
        aiMode: aiResult.aiMode,
        aiNotice: aiResult.aiNotice || null,
        sparkHeadline: aiResult.sparkHeadline,
        relatedTopics: aiResult.relatedTopics || [],
        items: persisted,
      });
    }

    // If user entered a custom topicPrompt and Gemini key isn't set, generate tagged contextual items
    if (topicPrompt && topicPrompt.trim()) {
      const openEnded = await generateOpenEndedDiscover({
        user: req.user,
        searchQuery: topicPrompt,
        availableMinutes: Number(availableMinutes) || 45,
        category,
        localDate,
        currentTime,
        timezone,
      });
      const persisted = [];
      for (const item of openEnded.items) {
        const created = await Activity.create({
          ...item,
          isAiGenerated: true,
          createdForUserId: req.user._id,
        });
        persisted.push(created);
      }
      return res.json({
        aiMode: openEnded.aiMode,
        aiNotice: openEnded.aiNotice || aiResult?.aiNotice || null,
        sparkHeadline: `Exploration sparks for "${topicPrompt.trim()}"`,
        relatedTopics: openEnded.relatedTopics || [],
        items: persisted,
      });
    }

    // Smart weighted fallback from curated pool
    const query = { isAiGenerated: false };
    if (category !== 'all') query.category = category;
    if (mode === 'challenge' || mode === 'learning_path') query.type = mode;

    const pool = await Activity.find(query).lean();
    const weights = Object.fromEntries(req.user.categoryWeights || []);
    const ranked = pool
      .map((item) => ({
        item,
        score: (weights[item.category] || 1) + Math.random() * 0.4,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((r) => r.item);

    res.json({
      aiMode: 'smart-fallback',
      aiNotice: aiResult?.aiNotice || null,
      sparkHeadline: `Fresh picks for ${currentTime} aligned with your curiosity profile`,
      relatedTopics: Array.from(new Set(ranked.flatMap((r) => r.tags || []))).slice(0, 5),
      items: ranked,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
