import { VALID_CATEGORIES } from '../models/UserPreferences.js';

export const WEIGHT_BOUNDS = {
  min: 0.35,
  max: 2.4,
  selectedInitial: 1.4,
  unselectedInitial: 0.75,
  targetMean: 1.1,
};

/**
 * Explicit positive feedback (like/save) has higher weight than implicit behavioural
 * signals (complete/schedule/explore), and negative feedback clearly lowers relevance.
 */
export const FEEDBACK_DELTAS = {
  like: { category: 0.25, tag: 0.2 },
  save: { category: 0.18, tag: 0.15 },
  schedule: { category: 0.15, tag: 0.12 },
  complete: { category: 0.12, tag: 0.1 },
  explore: { category: 0.06, tag: 0.05 },
  dislike: { category: -0.3, tag: -0.25 },
  dismiss: { category: -0.3, tag: -0.25 },
};

const INTEREST_CATEGORY_HINTS = [
  { pattern: /\b(ai|artificial intelligence|machine learning|llm|ml|neural|deep learning)\b/i, category: 'ai' },
  { pattern: /\b(program|coding|code|software|python|javascript|react|web dev|rust|sql|algorithm)\b/i, category: 'programming' },
  { pattern: /\b(tech|technology|cyber|cloud|linux|hardware|robotics|iot|vr|ar)\b/i, category: 'technology' },
  { pattern: /\b(fit|fitness|workout|gym|run|running|yoga|sport|health|mobility|strength)\b/i, category: 'fitness' },
  { pattern: /\b(read|reading|book|literature|novel|poetry|essay|philosophy)\b/i, category: 'reading' },
  { pattern: /\b(create|creativity|art|design|ui|ux|draw|sketch|photo|photography|write|writing)\b/i, category: 'creativity' },
  { pattern: /\b(music|guitar|piano|beat|audio|synth|song|sing)\b/i, category: 'music' },
  { pattern: /\b(film|movie|cinema|game|gaming|travel|trivia|puzzle|entertainment)\b/i, category: 'entertainment' },
  { pattern: /\b(learn|learning|study|science|physics|quantum|math|history|language|finance)\b/i, category: 'learning' },
  { pattern: /\b(personal dev|habit|productivity|career|resume|mindfulness|journal|goal)\b/i, category: 'personal_development' },
];

export function clampWeight(val) {
  return Number(Math.max(WEIGHT_BOUNDS.min, Math.min(WEIGHT_BOUNDS.max, val)).toFixed(2));
}

export function normalizeTagKey(tag) {
  return String(tag || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s+#-]/g, ' ')
    .trim();
}

export function extractInterestTokens(interests = []) {
  const tokens = new Set();
  for (const raw of interests) {
    const clean = normalizeTagKey(raw);
    if (!clean) continue;
    tokens.add(clean);
    tokens.add(clean.replace(/\s+/g, '-'));
    for (const part of clean.split(/\s+/)) {
      if (part.length >= 2) tokens.add(part);
    }
  }
  return Array.from(tokens);
}

export function inferCategoriesFromInterests(interests = []) {
  const inferred = new Set();
  for (const interest of interests) {
    for (const rule of INTEREST_CATEGORY_HINTS) {
      if (rule.pattern.test(String(interest))) {
        inferred.add(rule.category);
      }
    }
  }
  return Array.from(inferred);
}

/**
 * Generates deterministic initial weights strictly from user-selected categories & interests.
 * Unselected categories start at 0.75 while selected ones start at 1.40.
 */
export function computeInitialWeights({ selectedCategories = [], interests = [] }) {
  const explicitSet = new Set(
    (selectedCategories || []).filter((c) => VALID_CATEGORIES.includes(c))
  );
  const inferred = inferCategoriesFromInterests(interests);
  const activeSet = new Set([...explicitSet, ...inferred]);

  const categoryWeights = {};
  for (const cat of VALID_CATEGORIES) {
    if (explicitSet.has(cat)) {
      categoryWeights[cat] = WEIGHT_BOUNDS.selectedInitial;
    } else if (activeSet.has(cat)) {
      categoryWeights[cat] = 1.25;
    } else {
      categoryWeights[cat] = WEIGHT_BOUNDS.unselectedInitial;
    }
  }

  const tagWeights = {};
  for (const tok of extractInterestTokens(interests)) {
    tagWeights[tok] = WEIGHT_BOUNDS.selectedInitial;
  }

  return { categoryWeights, tagWeights };
}

/**
 * Updates user weights when preferences/interests change without wiping prior learned adjustments.
 */
export function applyPreferenceWeightsUpdate(user, { selectedCategories, interests, isInitialOnboarding = false }) {
  const validCats = Array.isArray(selectedCategories)
    ? selectedCategories.filter((c) => VALID_CATEGORIES.includes(c))
    : null;
  const activeInterests = Array.isArray(interests)
    ? interests
    : user.preferences?.interests || [];

  if (isInitialOnboarding) {
    const initial = computeInitialWeights({
      selectedCategories: validCats ?? (user.preferences?.categories || []),
      interests: activeInterests,
    });
    for (const cat of VALID_CATEGORIES) {
      user.categoryWeights.set(cat, initial.categoryWeights[cat]);
    }
    for (const [tag, weight] of Object.entries(initial.tagWeights)) {
      const existing = user.tagWeights.get(tag);
      user.tagWeights.set(tag, existing ? Math.max(existing, weight) : weight);
    }
    return;
  }

  if (validCats) {
    const inferred = new Set(inferCategoriesFromInterests(activeInterests));
    for (const cat of VALID_CATEGORIES) {
      const curr = user.categoryWeights.get(cat) ?? WEIGHT_BOUNDS.unselectedInitial;
      if (validCats.includes(cat)) {
        if (curr < WEIGHT_BOUNDS.selectedInitial) {
          user.categoryWeights.set(cat, WEIGHT_BOUNDS.selectedInitial);
        }
      } else if (!inferred.has(cat) && curr === WEIGHT_BOUNDS.selectedInitial) {
        // Only lower back to unselected baseline if it wasn't pushed higher by feedback
        user.categoryWeights.set(cat, WEIGHT_BOUNDS.unselectedInitial);
      }
    }
  }

  if (Array.isArray(interests)) {
    for (const tok of extractInterestTokens(interests)) {
      const curr = user.tagWeights.get(tok);
      if (curr === undefined || curr < WEIGHT_BOUNDS.selectedInitial) {
        user.tagWeights.set(tok, WEIGHT_BOUNDS.selectedInitial);
      }
    }
  }
}

/**
 * Keeps category weights bounded and gently normalized if the mean drifts excessively
 * after many interactions, preserving relative user ranking.
 */
export function normalizeCategoryWeights(categoryWeightsMap) {
  const values = VALID_CATEGORIES.map((c) => categoryWeightsMap.get(c) ?? WEIGHT_BOUNDS.unselectedInitial);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;

  if (mean <= 1.65 && mean >= 0.65) {
    return;
  }

  const scale = WEIGHT_BOUNDS.targetMean / mean;
  for (const cat of VALID_CATEGORIES) {
    const curr = categoryWeightsMap.get(cat) ?? WEIGHT_BOUNDS.unselectedInitial;
    categoryWeightsMap.set(cat, clampWeight(curr * scale));
  }
}

/**
 * Applies diminishing-returns feedback updates with idempotency protection
 * against repeated identical clicks on the same item.
 */
export function applyAdaptiveFeedbackWeights({
  user,
  category,
  tags = [],
  action,
  activityId = null,
  isRemovingSave = false,
  recentSameCategoryActions = 0,
}) {
  const base = FEEDBACK_DELTAS[action];
  if (!base) return { appliedCategoryDelta: 0, skippedDuplicate: false };

  const idStr = activityId ? String(activityId) : null;

  if (idStr) {
    if (action === 'like' && (user.likedActivityIds || []).some((id) => String(id) === idStr)) {
      return { appliedCategoryDelta: 0, skippedDuplicate: true };
    }
    if (
      (action === 'dislike' || action === 'dismiss') &&
      (user.dislikedActivityIds || []).some((id) => String(id) === idStr)
    ) {
      return { appliedCategoryDelta: 0, skippedDuplicate: true };
    }
    if (
      action === 'complete' &&
      (user.completedActivityIds || []).some((id) => String(id) === idStr)
    ) {
      return { appliedCategoryDelta: 0, skippedDuplicate: true };
    }
  }

  // Diminishing returns prevent excessive jumps from repeated identical category actions
  const diminishingFactor = 1 / (1 + Math.max(0, recentSameCategoryActions) * 0.35);
  const direction = action === 'save' && isRemovingSave ? -1 : 1;

  const catDelta = Number((base.category * diminishingFactor * direction).toFixed(3));
  const tagDelta = Number((base.tag * diminishingFactor * direction).toFixed(3));

  const currCat = user.categoryWeights.get(category) ?? WEIGHT_BOUNDS.unselectedInitial;
  user.categoryWeights.set(category, clampWeight(currCat + catDelta));

  for (const rawTag of tags) {
    const tag = normalizeTagKey(rawTag);
    if (!tag) continue;
    const currTag = user.tagWeights.get(tag) ?? 1.0;
    user.tagWeights.set(tag, clampWeight(currTag + tagDelta));
  }

  normalizeCategoryWeights(user.categoryWeights);

  return { appliedCategoryDelta: catDelta, skippedDuplicate: false };
}
