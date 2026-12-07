import { GoogleGenAI } from '@google/genai';
import {
  buildDeterministicPlan,
  computeEndTime,
  computeFreeSlots,
  findConflicts,
  getCurrentTimeString,
  getTodayDateString,
  timeToMinutes,
} from '../utils/scheduler.js';
import { ALL_ACTIVITY_CATEGORIES } from '../data/activitiesDataset.js';

const VALID_CATEGORY_SET = new Set(ALL_ACTIVITY_CATEGORIES);

// Short in-memory response cache & rate-limit cooldown to protect free-tier Gemini quota
const RESPONSE_CACHE = new Map();
const CACHE_TTL_MS = 2 * 60 * 1000;
let rateLimitedUntil = 0;

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export function getModelName() {
  return process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
}

export function classifyGeminiError(err) {
  const msg = String(err?.message || err || '');
  const status = err?.status || err?.code;
  const isQuota =
    status === 429 ||
    /429|quota|resource_exhausted|rate.?limit|too many requests/i.test(msg);

  if (isQuota) {
    return {
      isQuotaError: true,
      userMessage:
        'Gemini free-tier rate limit or quota reached. Switched cleanly to smart adaptive fallback.',
    };
  }

  return {
    isQuotaError: false,
    userMessage: 'Gemini API temporarily unavailable. Switched cleanly to smart adaptive fallback.',
  };
}

function parseJsonResponse(rawText) {
  if (!rawText) throw new Error('Empty AI response');
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function callGeminiJson(prompt, cacheKey = null, timeoutMs = 15000) {
  const client = getGeminiClient();
  if (!client) {
    return {
      ok: false,
      reason: 'missing_api_key',
      isQuotaError: false,
      userMessage: 'Gemini API key is not configured. Using smart adaptive fallback.',
    };
  }

  const nowMs = Date.now();
  if (nowMs < rateLimitedUntil) {
    const secs = Math.ceil((rateLimitedUntil - nowMs) / 1000);
    return {
      ok: false,
      reason: 'rate_limit_cooldown',
      isQuotaError: true,
      userMessage: `Gemini free-tier cooldown active (${secs}s remaining). Using smart adaptive fallback.`,
    };
  }

  if (cacheKey && RESPONSE_CACHE.has(cacheKey)) {
    const cached = RESPONSE_CACHE.get(cacheKey);
    if (nowMs - cached.ts < CACHE_TTL_MS) {
      return { ok: true, data: cached.data, cached: true };
    }
    RESPONSE_CACHE.delete(cacheKey);
  }

  try {
    const response = await Promise.race([
      client.models.generateContent({
        model: getModelName(),
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Gemini request timed out')), timeoutMs)
      ),
    ]);

    const data = parseJsonResponse(response.text);
    if (cacheKey) {
      if (RESPONSE_CACHE.size > 40) {
        const firstKey = RESPONSE_CACHE.keys().next().value;
        RESPONSE_CACHE.delete(firstKey);
      }
      RESPONSE_CACHE.set(cacheKey, { ts: nowMs, data });
    }
    return { ok: true, data };
  } catch (err) {
    const classified = classifyGeminiError(err);
    if (classified.isQuotaError) {
      rateLimitedUntil = Date.now() + 60 * 1000;
    }
    console.warn('[GeminiService] Falling back due to AI error:', err.message);
    return {
      ok: false,
      reason: err.message,
      isQuotaError: classified.isQuotaError,
      userMessage: classified.userMessage,
    };
  }
}

export function getAiStatus() {
  const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const inCooldown = Date.now() < rateLimitedUntil;
  return {
    configured,
    model: getModelName(),
    tier: 'free-tier-eligible',
    inCooldown,
    mode: configured && !inCooldown ? 'gemini' : 'smart-fallback',
  };
}

/**
 * Generates a user-reviewable schedule proposal for unscheduled backlog tasks inside real future freeSlots.
 */
export async function generateScheduleSuggestion({
  user,
  date,
  currentTime = getCurrentTimeString(),
  timezone = 'Local',
  availableMinutes = null,
  unscheduledTasks,
  scheduledTasks,
  freeSlots,
}) {
  if (unscheduledTasks.length === 0 || freeSlots.length === 0) {
    return {
      aiMode: getAiStatus().mode,
      aiNotice: null,
      coachTip:
        unscheduledTasks.length === 0
          ? 'All tasks are already scheduled or completed for this view.'
          : `No open slots remain after ${currentTime}. Try picking tomorrow or adjusting your active hours.`,
      proposals: [],
      unplacedTaskIds: unscheduledTasks.map((t) => String(t._id)),
    };
  }

  const taskSummary = unscheduledTasks.map((t) => ({
    id: String(t._id),
    title: t.title,
    category: t.category,
    priority: t.priority,
    estimatedMinutes: t.estimatedMinutes,
    dueDate: t.dueDate,
  }));

  const totalFree = freeSlots.reduce((s, f) => s + f.durationMinutes, 0);

  const prompt = `You are DAYPILOT, an everyday planning assistant for a ${user.age}-year-old (${user.persona}).
Context:
- Current local date: ${date}
- Current local time: ${currentTime}
- User timezone: ${timezone}
- Available free time remaining: ${availableMinutes || totalFree} minutes
- User focus style: ${user.preferences?.focusStyle || 'balanced'}
- User interests: ${(user.preferences?.interests || []).join(', ')}
- User goals: ${(user.preferences?.goals || []).join(', ')}

Available conflict-free FUTURE time slots today (DO NOT schedule before ${currentTime}, outside these windows, or overlap):
${JSON.stringify(freeSlots, null, 2)}

Unscheduled tasks to prioritize and place:
${JSON.stringify(taskSummary, null, 2)}

Return ONLY valid JSON:
{
  "coachTip": "One concise, practical sentence reflecting current local time (${currentTime}) and priorities.",
  "proposals": [
    {
      "taskId": "exact id from unscheduled tasks",
      "startTime": "HH:mm",
      "endTime": "HH:mm",
      "reason": "Brief 8-14 word explanation why this future slot fits"
    }
  ]
}`;

  const aiResult = await callGeminiJson(prompt);

  if (aiResult.ok && Array.isArray(aiResult.data?.proposals)) {
    const taskMap = new Map(unscheduledTasks.map((t) => [String(t._id), t]));
    const acceptedProposals = [];
    const simulatedScheduled = [...scheduledTasks];

    for (const item of aiResult.data.proposals) {
      const task = taskMap.get(String(item.taskId));
      if (!task) continue;
      try {
        const startTime = item.startTime;
        const duration = task.estimatedMinutes || 30;
        const endTime = item.endTime || computeEndTime(startTime, duration);
        const sMin = timeToMinutes(startTime);
        const eMin = timeToMinutes(endTime);
        const fitsFreeSlot = freeSlots.some(
          (slot) => sMin >= timeToMinutes(slot.startTime) && eMin <= timeToMinutes(slot.endTime)
        );
        const conflicts = findConflicts(simulatedScheduled, startTime, endTime);
        if (!fitsFreeSlot || conflicts.length > 0) continue;

        acceptedProposals.push({
          taskId: String(task._id),
          title: task.title,
          category: task.category,
          priority: task.priority,
          estimatedMinutes: eMin - sMin,
          startTime,
          endTime,
          reason: item.reason || 'Suggested by Gemini based on your priorities and current time.',
        });
        simulatedScheduled.push({ startTime, endTime });
        taskMap.delete(String(task._id));
      } catch {
        // Ignore invalid slot
      }
    }

    if (acceptedProposals.length > 0) {
      return {
        aiMode: 'gemini',
        aiNotice: null,
        coachTip:
          aiResult.data.coachTip ||
          'Prioritized your high-impact tasks in your upcoming open focus windows.',
        proposals: acceptedProposals,
        unplacedTaskIds: Array.from(taskMap.keys()),
      };
    }
  }

  const fallback = buildDeterministicPlan(unscheduledTasks, freeSlots);
  return {
    aiMode: 'smart-fallback',
    aiNotice: aiResult.ok ? null : aiResult.userMessage,
    coachTip:
      fallback.proposals.length > 0
        ? `Placed ${fallback.proposals.length} task${fallback.proposals.length > 1 ? 's' : ''} into future slots starting from ${freeSlots[0].startTime}.`
        : `No open future slot after ${currentTime} fits your remaining unscheduled tasks.`,
    ...fallback,
  };
}

/**
 * Parses a natural-language planning request using Gemini + deterministic future-slot allocation.
 */
export async function parseNaturalLanguagePlan({
  user,
  promptText,
  date,
  currentTime = getCurrentTimeString(),
  timezone = 'Local',
  availableMinutes = null,
  scheduledTasks = [],
  freeSlots = [],
  minStartTime = null,
}) {
  const prompt = `You are DAYPILOT's planning parser for a ${user.age}-year-old (${user.persona}).
Context:
- Current local date: ${date}
- Current local time: ${currentTime}
- User timezone: ${timezone}
- Explicit available time override: ${availableMinutes ? availableMinutes + ' minutes' : 'infer from request'}
- User interests: ${(user.preferences?.interests || []).join(', ')}
- Actual user request: "${promptText}"

Extract the user's intended activities and stated available time budget (in minutes, default 120 if unspecified).
Break the total time cleanly across concrete tasks (15-90 mins each) relevant to the actual request.
Valid categories: ${ALL_ACTIVITY_CATEGORIES.join(', ')}, academic, personal.

Return ONLY valid JSON:
{
  "totalBudgetMinutes": 120,
  "coachTip": "Short practical summary referencing their local time (${currentTime}) and available window.",
  "tasks": [
    {
      "title": "Actionable task title (max 60 chars)",
      "category": "ai | fitness | reading | ...",
      "priority": "high | medium | low",
      "estimatedMinutes": 45,
      "notes": "Helpful 1-sentence starter note"
    }
  ]
}`;

  let extractedTasks = null;
  let coachTip = '';
  let totalBudgetMinutes = availableMinutes || 120;
  let aiMode = 'smart-fallback';
  let aiNotice = null;

  const cacheKey = `nl:${date}:${currentTime}:${availableMinutes || 'auto'}:${promptText.toLowerCase()}`;
  const aiResult = await callGeminiJson(prompt, cacheKey);

  if (aiResult.ok && Array.isArray(aiResult.data?.tasks) && aiResult.data.tasks.length > 0) {
    aiMode = 'gemini';
    totalBudgetMinutes =
      availableMinutes ||
      Math.max(15, Math.min(360, Number(aiResult.data.totalBudgetMinutes) || 120));
    coachTip =
      aiResult.data.coachTip ||
      `Structured your request into a ${totalBudgetMinutes}-minute window starting from ${currentTime}.`;
    extractedTasks = aiResult.data.tasks.slice(0, 6).map((t, idx) => ({
      _id: `nl_${idx + 1}`,
      title: String(t.title || 'Focused Session').slice(0, 120),
      category:
        VALID_CATEGORY_SET.has(t.category) || t.category === 'academic' || t.category === 'personal'
          ? t.category
          : 'personal',
      priority: ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium',
      estimatedMinutes: Math.max(15, Math.min(180, Number(t.estimatedMinutes) || 30)),
      notes: String(t.notes || ''),
      dueDate: date,
    }));
  } else {
    aiNotice = aiResult.ok ? null : aiResult.userMessage;
    const lower = promptText.toLowerCase();
    const hrMatch = /(\d+(?:\.\d+)?|one|two|three|four)\s*(?:hours?|hrs?)/i.exec(lower);
    const minMatch = /(\d+)\s*(?:minutes?|mins?)/i.exec(lower);
    const wordToNum = { one: 1, two: 2, three: 3, four: 4 };

    if (!availableMinutes) {
      if (hrMatch) {
        const hrs = wordToNum[hrMatch[1]] || parseFloat(hrMatch[1]) || 2;
        totalBudgetMinutes = Math.round(hrs * 60);
      } else if (minMatch) {
        totalBudgetMinutes = Math.max(15, parseInt(minMatch[1], 10));
      }
    }

    const cleaned = promptText
      .replace(/i have.*?free\s*(?:today|now|tonight|this evening)?\.?/i, '')
      .replace(/i want to|i'd like to|help me|plan to/gi, '')
      .trim();

    const segments = cleaned
      .split(/,|and|then|plus/i)
      .map((s) => s.replace(/[.!?]+$/, '').trim())
      .filter((s) => s.length >= 2)
      .slice(0, 5);

    const activeSegments = segments.length > 0 ? segments : ['Focused work session'];
    const perTaskRaw = Math.max(
      15,
      Math.floor((totalBudgetMinutes - (activeSegments.length - 1) * 5) / activeSegments.length)
    );
    const perTaskRounded = Math.max(15, Math.floor(perTaskRaw / 5) * 5);

    const inferCategory = (text) => {
      const s = text.toLowerCase();
      if (/\b(ai|ml|gemini|neural|llm|machine learning)\b/.test(s)) return 'ai';
      if (/\b(code|program|python|react|js|java|debug|build)\b/.test(s)) return 'programming';
      if (/\b(exercise|workout|gym|run|jog|yoga|stretch|fitness|walk)\b/.test(s)) return 'fitness';
      if (/\b(read|book|chapter|article|essay)\b/.test(s)) return 'reading';
      if (/\b(music|guitar|beat|piano|sing)\b/.test(s)) return 'music';
      if (/\b(draw|design|write|photo|sketch|art|creative)\b/.test(s)) return 'creativity';
      if (/\b(study|learn|course|lecture|exam|math)\b/.test(s)) return 'learning';
      return 'personal';
    };

    extractedTasks = activeSegments.map((seg, idx) => {
      const capitalized = seg.charAt(0).toUpperCase() + seg.slice(1);
      return {
        _id: `nl_${idx + 1}`,
        title: capitalized,
        category: inferCategory(seg),
        priority: idx === 0 ? 'high' : 'medium',
        estimatedMinutes: perTaskRounded,
        notes: `Created from request at ${currentTime}: "${promptText}"`,
        dueDate: date,
      };
    });
    coachTip = `Split your ${totalBudgetMinutes}-minute request into ${extractedTasks.length} future block${extractedTasks.length > 1 ? 's' : ''} starting from ${currentTime}.`;
  }

  // Cap free slots strictly within [effectiveStart, effectiveStart + totalBudgetMinutes]
  const effectiveFreeSlots = computeFreeSlots(
    scheduledTasks,
    user.preferences?.dailyStartTime || '08:00',
    user.preferences?.dailyEndTime || '22:00',
    15,
    minStartTime,
    totalBudgetMinutes
  );

  const plan = buildDeterministicPlan(
    extractedTasks,
    effectiveFreeSlots.length > 0 ? effectiveFreeSlots : freeSlots
  );
  const taskMap = new Map(extractedTasks.map((t) => [t._id, t]));

  const proposals = plan.proposals.map((p) => {
    const src = taskMap.get(p.taskId);
    return {
      ...p,
      isNewTask: true,
      notes: src?.notes || '',
      reason: `${p.reason} (Window from ${currentTime})`,
    };
  });

  return {
    aiMode,
    aiNotice,
    totalBudgetMinutes,
    effectiveFreeSlots,
    coachTip,
    proposals,
    unplacedTaskIds: plan.unplacedTaskIds,
  };
}

/**
 * Breaks down a single task into 3-5 concrete subtasks.
 */
export async function generateTaskBreakdown({ title, notes, estimatedMinutes, category }) {
  const prompt = `You are DAYPILOT helping a student/young adult (16-25) start a task without procrastination.
Task: "${title}"
Category: ${category}
Estimated minutes: ${estimatedMinutes}
Notes: ${notes || 'None'}

Break this into 3 to 5 clear, concrete action steps that fit within ${estimatedMinutes} minutes total.
Return ONLY valid JSON:
{
  "tip": "One short tactical tip to build momentum",
  "subtasks": ["Step 1...", "Step 2...", "Step 3..."]
}`;

  const cacheKey = `breakdown:${title.toLowerCase()}:${estimatedMinutes}`;
  const aiResult = await callGeminiJson(prompt, cacheKey);
  if (aiResult.ok && Array.isArray(aiResult.data?.subtasks) && aiResult.data.subtasks.length > 0) {
    return {
      aiMode: 'gemini',
      aiNotice: null,
      tip: aiResult.data.tip || 'Start with the smallest concrete action for 5 minutes.',
      subtasks: aiResult.data.subtasks.slice(0, 5).map((s) => String(s).slice(0, 140)),
    };
  }

  return {
    aiMode: 'smart-fallback',
    aiNotice: aiResult.ok ? null : aiResult.userMessage,
    tip: 'Set a 10-minute timer for step one so starting feels effortless.',
    subtasks: [
      `Outline the core goal and gather what you need for "${title}"`,
      `Complete the main focused draft or practice block (${Math.max(10, Math.round(estimatedMinutes * 0.6))} min)`,
      'Review, wrap up loose ends, and mark done',
    ],
  };
}

function normalizeAiActivity(item, fallbackCategory, maxMinutes) {
  const normalizedCat = VALID_CATEGORY_SET.has(item.category)
    ? item.category
    : VALID_CATEGORY_SET.has(fallbackCategory)
    ? fallbackCategory
    : 'learning';

  const title = String(item.title || 'Contextual Discovery Activity').slice(0, 120);
  const tags =
    Array.isArray(item.tags) && item.tags.length > 0
      ? item.tags.slice(0, 5).map((t) => String(t).toLowerCase())
      : [normalizedCat, 'discovery'];

  const resources =
    Array.isArray(item.resources) && item.resources.length > 0
      ? item.resources.slice(0, 3).map((r) => ({
          label: String(r.label || 'Learning Guide'),
          url:
            typeof r.url === 'string' && r.url.startsWith('http')
              ? r.url
              : `https://www.google.com/search?q=${encodeURIComponent(title)}`,
          kind: String(r.kind || 'guide'),
        }))
      : [
          {
            label: `Explore "${title}"`,
            url: `https://www.google.com/search?q=${encodeURIComponent(title + ' beginner guide')}`,
            kind: 'guide',
          },
        ];

  return {
    title,
    summary: String(item.summary || '').slice(0, 500),
    category: normalizedCat,
    type: ['discover', 'challenge', 'learning_path', 'topic'].includes(item.type)
      ? item.type
      : 'discover',
    durationMinutes: Math.max(
      10,
      Math.min(maxMinutes, Number(item.durationMinutes) || Math.min(30, maxMinutes))
    ),
    difficulty: ['beginner', 'intermediate', 'advanced', 'stretch'].includes(item.difficulty)
      ? item.difficulty
      : 'beginner',
    energy: ['low', 'medium', 'high'].includes(item.energy) ? item.energy : 'medium',
    tags,
    steps: Array.isArray(item.steps) ? item.steps.slice(0, 4).map(String) : [],
    outcome: String(item.outcome || 'Tangible progress and new insight'),
    resources,
    matchReason: String(item.matchReason || 'Generated dynamically by Gemini for your request'),
    sourceEngine: 'gemini-ai',
    isAiGenerated: true,
  };
}

/**
 * Generates contextual Gemini suggestions for open-ended discovery or natural-language queries.
 */
export async function generateOpenEndedDiscover({
  user,
  searchQuery = '',
  availableMinutes = 45,
  category = 'all',
  difficulty = 'all',
  mood = 'any',
  localDate = getTodayDateString(),
  currentTime = getCurrentTimeString(),
  timezone = 'Local',
  dismissedTitles = [],
}) {
  const prompt = `You are DAYPILOT's AI Discovery Guide for ages 16-25.
Context:
- Current local date: ${localDate}
- Current local time: ${currentTime}
- User timezone: ${timezone}
- Available free time: <= ${availableMinutes} minutes
- Actual user request / search topic: "${searchQuery || 'personalized activity discovery'}"
- Category filter: ${category}
- Difficulty preference: ${difficulty}
- Energy/mood: ${mood}
- User interests: ${(user.preferences?.interests || []).join(', ')}
- Learning preferences: ${(user.preferences?.learningPreferences || []).join(', ')}
- Avoid dismissed titles: ${dismissedTitles.join(' | ') || 'none'}

Generate 3 distinct, realistic, time-suitable activities directly addressing "${searchQuery || 'their interests'}" for ${currentTime} (${timezone}) within ${availableMinutes} minutes.
Valid categories: ${ALL_ACTIVITY_CATEGORIES.join(', ')}.

Return ONLY valid JSON:
{
  "intro": "1-sentence contextual insight connecting their request, current time (${currentTime}), and available minutes.",
  "relatedTopics": ["Topic 1", "Topic 2", "Topic 3", "Topic 4"],
  "recommendations": [
    {
      "title": "Specific compelling title",
      "summary": "2-sentence description of what the user will do and learn",
      "category": "one of valid categories",
      "durationMinutes": 15 to ${availableMinutes},
      "difficulty": "beginner | intermediate | advanced",
      "energy": "low | medium | high",
      "tags": ["tag1", "tag2", "tag3"],
      "steps": ["Step 1", "Step 2", "Step 3"],
      "outcome": "What they finish with",
      "matchReason": "Clear explanation referencing their request, time of day, and interests",
      "resources": [{"label": "Helpful resource title", "url": "https://...", "kind": "guide"}]
    }
  ]
}`;

  const cacheKey = `discover:${String(user._id)}:${searchQuery.toLowerCase()}:${availableMinutes}:${category}:${difficulty}`;
  const aiResult = await callGeminiJson(prompt, cacheKey);

  if (
    aiResult.ok &&
    Array.isArray(aiResult.data?.recommendations) &&
    aiResult.data.recommendations.length > 0
  ) {
    const items = aiResult.data.recommendations
      .slice(0, 3)
      .map((item) => normalizeAiActivity(item, category, availableMinutes));
    return {
      aiMode: 'gemini',
      aiNotice: null,
      intro:
        aiResult.data.intro ||
        `Contextual suggestions generated by Gemini at ${currentTime} for "${searchQuery || 'your profile'}".`,
      relatedTopics: Array.isArray(aiResult.data.relatedTopics)
        ? aiResult.data.relatedTopics.slice(0, 5).map(String)
        : [],
      items,
    };
  }

  if (searchQuery && searchQuery.trim()) {
    const rawTopic = searchQuery
      .trim()
      .replace(/^i want to (?:explore|learn|try)\s+/i, '')
      .replace(/[.!?]+$/, '')
      .trim();
    const topic = rawTopic.replace(/\b\w/g, (c) => c.toUpperCase());
    const inferredCat =
      category !== 'all'
        ? category
        : /\b(quantum|physics|math|history|science|biology|philosophy)\b/i.test(topic)
        ? 'learning'
        : /\b(ai|llm|neural|gpt|ml)\b/i.test(topic)
        ? 'ai'
        : /\b(code|python|rust|web|app|react)\b/i.test(topic)
        ? 'programming'
        : /\b(music|guitar|beat|synth|piano)\b/i.test(topic)
        ? 'music'
        : /\b(art|draw|design|photo|film|write)\b/i.test(topic)
        ? 'creativity'
        : /\b(workout|run|yoga|gym|fitness)\b/i.test(topic)
        ? 'fitness'
        : 'learning';

    const dur = Math.min(availableMinutes, user.preferences?.preferredActivityDuration || 30);
    const topicSlug = topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);

    const synthetic = [
      {
        title: `${topic} Visual Primer & Concept Map`,
        summary: `Explore the foundational ideas behind ${topic} using a visual explainer and create a 5-bullet intuition map in your own words.`,
        category: inferredCat,
        type: 'topic',
        durationMinutes: Math.max(15, Math.min(availableMinutes, dur)),
        difficulty: difficulty !== 'all' ? difficulty : 'beginner',
        tags: [topicSlug, inferredCat, 'primer', 'exploration'],
        steps: [
          `Find a 10-minute visual overview on ${topic}`,
          'Sketch 3 core concepts and how they connect',
          'Write one real-world question you want to explore next',
        ],
        outcome: `Clear mental model of ${topic}`,
        matchReason: `Contextual discovery for "${topic}" at ${currentTime} (${availableMinutes}m window)`,
      },
      {
        title: `Hands-On Mini Experiment: ${topic}`,
        summary: `Go beyond passive reading by running a practical ${Math.min(availableMinutes, 40)}-minute exercise or micro-project in ${topic}.`,
        category: inferredCat,
        type: 'challenge',
        durationMinutes: Math.max(20, Math.min(availableMinutes, 40)),
        difficulty: difficulty !== 'all' ? difficulty : 'intermediate',
        tags: [topicSlug, 'hands-on', 'practice', inferredCat],
        steps: [
          `Pick one beginner interactive sandbox or prompt for ${topic}`,
          'Test 2 variations and observe what changes',
          'Save your notes as a reusable reference',
        ],
        outcome: `First practical artifact in ${topic}`,
        matchReason: `Tailored to your hands-on preference & ${availableMinutes}m free window`,
      },
    ].map((item) => ({
      ...normalizeAiActivity(item, inferredCat, availableMinutes),
      sourceEngine: 'gemini-fallback',
    }));

    return {
      aiMode: 'smart-fallback',
      aiNotice: aiResult.ok ? null : aiResult.userMessage,
      intro: `Contextual suggestions for "${topic}" at ${currentTime} (tagged and added to your ML activity pool).`,
      relatedTopics: [`${topic} fundamentals`, `${topic} projects`, `${topic} real-world uses`],
      items: synthetic,
    };
  }

  return {
    aiMode: 'smart-fallback',
    aiNotice: aiResult.ok ? null : aiResult.userMessage,
    intro: '',
    relatedTopics: [],
    items: [],
  };
}

/**
 * Generates fresh Explore challenges, learning paths, curiosity sparks, and related topics.
 */
export async function generateExploreSpark({
  user,
  mode = 'surprise',
  category = 'all',
  topicPrompt = '',
  localDate = getTodayDateString(),
  currentTime = getCurrentTimeString(),
  timezone = 'Local',
  availableMinutes = 45,
}) {
  const prompt = `You are DAYPILOT's Explore Curator for curious 16-25 year olds.
Context:
- Current local date: ${localDate}
- Current local time: ${currentTime}
- User timezone: ${timezone}
- Typical free-time budget: ${availableMinutes} minutes
- Category preference: ${category === 'all' ? (user.preferences?.categories || ['technology', 'ai', 'creativity', 'learning']).join(', ') : category}
- User interests: ${(user.preferences?.interests || []).join(', ')}
- Actual user topic request: "${topicPrompt || 'Surprise curiosity spark'}"

Generate 3 inspiring, time-suitable ${
    mode === 'challenge'
      ? 'creative micro-challenges'
      : mode === 'learning_path'
      ? 'mini learning sprints'
      : 'fresh curiosity sparks'
  } suited to ${currentTime} (${timezone}).

Return ONLY valid JSON:
{
  "sparkHeadline": "Short exciting headline",
  "relatedTopics": ["Related topic 1", "Related topic 2", "Related topic 3", "Related topic 4"],
  "items": [
    {
      "title": "Compelling title",
      "summary": "2-sentence hook explaining why this is cool and worth trying",
      "category": "one of ${ALL_ACTIVITY_CATEGORIES.join(' | ')}",
      "type": "challenge | learning_path | topic",
      "durationMinutes": 20 to ${Math.max(30, Math.min(90, availableMinutes))},
      "difficulty": "beginner | intermediate | advanced",
      "tags": ["tag1", "tag2", "tag3"],
      "steps": ["Actionable step 1", "Actionable step 2", "Actionable step 3"],
      "outcome": "Tangible result or skill unlocked",
      "resources": [{"label": "Resource guide", "url": "https://...", "kind": "guide"}]
    }
  ]
}`;

  const cacheKey = `explore:${String(user._id)}:${mode}:${category}:${topicPrompt.toLowerCase()}`;
  const aiResult = await callGeminiJson(prompt, cacheKey);

  if (aiResult.ok && Array.isArray(aiResult.data?.items) && aiResult.data.items.length > 0) {
    const items = aiResult.data.items
      .slice(0, 3)
      .map((item) => normalizeAiActivity(item, category, 90));

    return {
      aiMode: 'gemini',
      aiNotice: null,
      sparkHeadline: aiResult.data.sparkHeadline || 'Fresh sparks tailored to your curiosity',
      relatedTopics: Array.isArray(aiResult.data.relatedTopics)
        ? aiResult.data.relatedTopics.slice(0, 5).map(String)
        : [],
      items,
    };
  }

  return {
    aiMode: 'smart-fallback',
    aiNotice: aiResult.ok ? null : aiResult.userMessage,
    items: null,
  };
}
