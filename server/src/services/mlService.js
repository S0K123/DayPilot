import { UserFeedback } from '../models/UserFeedback.js';

function getMlBaseUrl() {
  let raw = (process.env.ML_ENGINE_URL || 'http://127.0.0.1:8011').trim().replace(/\/$/, '');
  if (!/^https?:\/\//i.test(raw)) {
    raw = raw.includes('localhost') || raw.startsWith('127.') ? `http://${raw}` : `https://${raw}`;
  }
  return raw;
}

/**
 * Checks whether the Python FastAPI Scikit-learn engine is reachable.
 */
export async function getMlEngineStatus() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${getMlBaseUrl()}/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { connected: false, engine: 'node-tfidf-fallback' };
    const data = await res.json();
    return { connected: true, engine: 'fastapi-sklearn-tfidf', details: data };
  } catch {
    return { connected: false, engine: 'node-tfidf-fallback' };
  }
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s+#]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

/**
 * Pure-JS TF-IDF + cosine similarity fallback used ONLY if the Python FastAPI service is offline.
 */
function fallbackTfIdfRank({
  userProfile,
  activities,
  availableMinutes,
  preferredDuration,
  category,
  difficulty,
  searchQuery,
  topK,
}) {
  const dislikedSet = new Set(
    (userProfile.dislikedTitles || []).map((t) => String(t).toLowerCase())
  );
  const dislikedIds = new Set((userProfile.dislikedIds || []).map(String));

  const filtered = activities.filter((act) => {
    const idStr = String(act._id || act.id || '');
    if (dislikedSet.has(String(act.title || '').toLowerCase()) || dislikedIds.has(idStr)) {
      return false;
    }
    if (Number(act.durationMinutes || 30) > availableMinutes) return false;
    if (category !== 'all' && act.category !== category) return false;
    if (difficulty !== 'all' && act.difficulty !== difficulty) return false;
    return true;
  });

  if (filtered.length === 0) {
    return { engine: 'node-tfidf-fallback', totalCandidates: activities.length, filteredCount: 0, recommendations: [] };
  }

  const queryTokens = [
    ...tokenize(searchQuery).flatMap((t) => [t, t, t]),
    ...(userProfile.interests || []).flatMap((i) => [...tokenize(i), ...tokenize(i)]),
    ...(userProfile.preferredCategories || []).flatMap(tokenize),
    ...(userProfile.likedSignals || []).flatMap((s) => [...tokenize(s), ...tokenize(s)]),
    ...(userProfile.completedSignals || []).flatMap(tokenize),
  ];

  const docs = [
    queryTokens,
    ...filtered.map((a) => [
      ...tokenize(a.title),
      ...tokenize(a.title),
      ...tokenize(a.category),
      ...(a.tags || []).flatMap(tokenize),
      ...tokenize(a.summary),
    ]),
  ];

  // Document frequency
  const df = new Map();
  for (const tokens of docs) {
    for (const term of new Set(tokens)) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  }

  const N = docs.length;
  const toVec = (tokens) => {
    const tf = new Map();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
    const vec = new Map();
    let normSq = 0;
    for (const [t, count] of tf.entries()) {
      const idf = Math.log((N + 1) / ((df.get(t) || 0) + 1)) + 1;
      const w = (count / Math.max(tokens.length, 1)) * idf;
      vec.set(t, w);
      normSq += w * w;
    }
    return { vec, norm: Math.sqrt(normSq) || 1 };
  };

  const qVec = toVec(docs[0]);
  const catWeights = userProfile.categoryWeights || {};
  const tagWeights = userProfile.tagWeights || {};
  const explored = userProfile.exploredCategoryCounts || {};

  const ranked = filtered.map((act, idx) => {
    const dVec = toVec(docs[idx + 1]);
    let dot = 0;
    for (const [t, w] of qVec.vec.entries()) {
      if (dVec.vec.has(t)) dot += w * dVec.vec.get(t);
    }
    const cosSim = dot / (qVec.norm * dVec.norm);
    const catW = Number(catWeights[act.category] ?? 0.75);
    const expBonus = Math.min(0.15, Number(explored[act.category] ?? 0) * 0.025);
    const durFit = Math.max(
      0,
      1 - Math.abs((act.durationMinutes || 30) - preferredDuration) / Math.max(availableMinutes, 30)
    );
    const tagBoost = (act.tags || []).reduce(
      (sum, t) => sum + (Number(tagWeights[t] ?? 1.0) - 1.0) * 0.12,
      0
    );

    const rawScore = cosSim * 0.6 + (Math.min(catW, 2.4) / 2.4) * 0.25 + durFit * 0.12 + expBonus + tagBoost;
    const relevanceScore = Math.max(35, Math.min(99, Math.round(rawScore * 100)));

    return {
      ...act,
      cosineSimilarity: Number(cosSim.toFixed(4)),
      relevanceScore,
      rawScore: Number(rawScore.toFixed(4)),
      sourceEngine: 'ml-tfidf',
      matchReason: `TF-IDF ${relevanceScore}% match (cosine ${cosSim.toFixed(2)}, ${act.durationMinutes}m fit)`,
    };
  });

  ranked.sort((a, b) => b.rawScore - a.rawScore);
  return {
    engine: 'node-tfidf-fallback',
    totalCandidates: activities.length,
    filteredCount: filtered.length,
    recommendations: ranked.slice(0, topK),
  };
}

/**
 * Builds rich user profile context including positive & negative feedback signals,
 * then queries Python FastAPI TF-IDF recommender (falling back cleanly if offline).
 */
export async function getMlRecommendations({
  user,
  activities,
  availableMinutes = 60,
  preferredDuration = 30,
  category = 'all',
  difficulty = 'all',
  searchQuery = '',
  topK = 6,
}) {
  const feedbackRows = await UserFeedback.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .limit(40)
    .lean();

  const dislikedTitles = feedbackRows
    .filter((f) => f.action === 'dislike' || f.action === 'dismiss')
    .map((f) => f.activityTitle);

  const likedSignals = feedbackRows
    .filter((f) => ['like', 'save'].includes(f.action))
    .flatMap((f) => [f.activityTitle, ...(f.tags || [])])
    .slice(0, 25);

  const completedSignals = feedbackRows
    .filter((f) => ['complete', 'schedule'].includes(f.action))
    .flatMap((f) => [f.activityTitle, ...(f.tags || [])])
    .slice(0, 20);

  const userProfile = {
    interests: user.preferences?.interests || [],
    preferredCategories: user.preferences?.categories || [],
    learningPreferences: user.preferences?.learningPreferences || [],
    goals: user.preferences?.goals || [],
    likedSignals,
    completedSignals,
    positiveSignals: [...likedSignals, ...completedSignals],
    categoryWeights: Object.fromEntries(user.categoryWeights || []),
    tagWeights: Object.fromEntries(user.tagWeights || []),
    exploredCategoryCounts: Object.fromEntries(user.exploredCategoryCounts || []),
    dislikedTitles,
    dislikedIds: (user.dislikedActivityIds || []).map(String),
  };

  const serializedActivities = activities.map((act) => ({
    ...act,
    _id: String(act._id),
    createdForUserId: act.createdForUserId ? String(act.createdForUserId) : null,
  }));

  try {
    const controller = new AbortController();
    const timeoutMs = Number(process.env.ML_TIMEOUT_MS) || 25000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${getMlBaseUrl()}/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        userProfile,
        activities: serializedActivities,
        availableMinutes,
        preferredDuration,
        category,
        difficulty,
        searchQuery,
        topK,
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('[MLService] FastAPI unavailable, using Node TF-IDF fallback:', err.message);
  }

  return fallbackTfIdfRank({
    userProfile,
    activities: serializedActivities,
    availableMinutes,
    preferredDuration,
    category,
    difficulty,
    searchQuery,
    topK,
  });
}
