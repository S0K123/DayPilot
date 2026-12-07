import { useEffect, useState } from 'react';
import {
  Sparkles,
  Clock,
  ThumbsUp,
  ThumbsDown,
  Bookmark,
  CalendarPlus,
  RefreshCw,
  CheckCircle2,
  Search,
  Cpu,
  Check,
  ExternalLink,
} from 'lucide-react';
import { CategoryBadge } from '../components/CategoryBadge';
import { CATEGORY_META, DISCOVER_CATEGORIES } from '../lib/theme';

const TIME_OPTIONS = [15, 30, 45, 60, 90, 120];
const DIFFICULTY_OPTIONS = [
  { id: 'all', label: 'All Levels' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export function DiscoverPage({
  user,
  clock,
  initialMinutes = 60,
  onFetchRecommendations,
  onFeedback,
  onScheduleActivity,
}) {
  const [availableMinutes, setAvailableMinutes] = useState(initialMinutes);
  const [preferredDuration, setPreferredDuration] = useState(
    user?.preferences?.preferredActivityDuration || 30
  );
  const [category, setCategory] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({
    mlEngine: 'fastapi-sklearn-tfidf',
    totalDatasetCount: 105,
    mlRecommendations: [],
    aiDiscovery: { aiMode: 'not-requested', intro: '', relatedTopics: [], items: [] },
  });
  const [likedIds, setLikedIds] = useState({});
  const [completedIds, setCompletedIds] = useState(
    () =>
      Object.fromEntries((user?.completedActivityIds || []).map((id) => [String(id), true]))
  );
  const [scheduledIds, setScheduledIds] = useState({});
  const [error, setError] = useState('');

  useEffect(() => {
    setAvailableMinutes(initialMinutes);
  }, [initialMinutes]);

  useEffect(() => {
    setCompletedIds(
      Object.fromEntries((user?.completedActivityIds || []).map((id) => [String(id), true]))
    );
  }, [user?.completedActivityIds]);

  const loadRecommendations = async ({
    mins = availableMinutes,
    prefDur = preferredDuration,
    cat = category,
    diff = difficulty,
    query = activeSearch,
    includeAiDiscovery = Boolean(activeSearch),
  } = {}) => {
    setError('');
    setLoading(true);
    try {
      const res = await onFetchRecommendations({
        availableMinutes: mins,
        preferredDuration: prefDur,
        category: cat,
        difficulty: diff,
        searchQuery: query,
        includeAiDiscovery,
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecommendations({
      mins: availableMinutes,
      prefDur: preferredDuration,
      cat: category,
      diff: difficulty,
      query: activeSearch,
      includeAiDiscovery: Boolean(activeSearch),
    });
  }, [availableMinutes, preferredDuration, category, difficulty, activeSearch]);

  const savedSet = new Set((user?.savedActivityIds || []).map(String));

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveSearch(searchQuery.trim());
  };

  const handleAction = async (act, action) => {
    const key = act._id || act.title;
    try {
      await onFeedback({
        activityId: act._id,
        activityTitle: act.title,
        category: act.category,
        tags: act.tags,
        action,
      });
      if (action === 'like') {
        setLikedIds((prev) => ({ ...prev, [key]: true }));
      }
      if (action === 'complete') {
        setCompletedIds((prev) => ({ ...prev, [key]: true }));
      }
      if (action === 'dislike' || action === 'dismiss') {
        setData((prev) => ({
          ...prev,
          mlRecommendations: prev.mlRecommendations.filter(
            (item) => (item._id || item.title) !== key
          ),
          aiDiscovery: {
            ...prev.aiDiscovery,
            items: (prev.aiDiscovery?.items || []).filter(
              (item) => (item._id || item.title) !== key
            ),
          },
        }));
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSchedule = async (act) => {
    try {
      await onScheduleActivity(act);
      setScheduledIds((prev) => ({ ...prev, [act._id || act.title]: true }));
    } catch (err) {
      setError(err.message);
    }
  };

  const renderActivityCard = (act, isAiCard = false) => {
    const key = act._id || act.title;
    const isSaved = act._id && savedSet.has(String(act._id));
    const isLiked = likedIds[key];
    const isDone = completedIds[key] || (act._id && completedIds[String(act._id)]);
    const isScheduled = scheduledIds[key];
    const isUserCreated =
      (act.tags || []).includes('custom-idea') || act.sourceEngine === 'user-created';

    return (
      <div
        key={`${isAiCard ? 'ai' : 'ml'}-${key}`}
        className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-card transition-colors ${
          isAiCard ? 'border-cyan-200 hover:border-cyan-400' : 'border-slate-200 hover:border-indigo-300'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryBadge category={act.category} />
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  isUserCreated
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : isAiCard
                    ? 'border-cyan-200 bg-cyan-50 text-cyan-800'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                }`}
              >
                {isUserCreated ? (
                  'User Created'
                ) : isAiCard ? (
                  <>
                    <Sparkles className="h-2.5 w-2.5" /> Gemini AI
                  </>
                ) : (
                  <>
                    <Cpu className="h-2.5 w-2.5" /> ML Ranked
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {act.relevanceScore && (
                <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700">
                  {act.relevanceScore}% Match
                </span>
              )}
              <span className="text-xs font-semibold text-slate-500">
                {act.durationMinutes}m · <span className="capitalize">{act.difficulty}</span>
              </span>
            </div>
          </div>

          <h3 className="mt-3 text-base font-extrabold text-slate-900">{act.title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{act.summary}</p>

          {act.tags?.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {act.tags.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}

          {act.matchReason && (
            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-medium text-indigo-800">
              <strong>Why this fits:</strong> {act.matchReason}
            </div>
          )}

          {act.resources?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {act.resources.slice(0, 2).map((res, idx) => (
                <a
                  key={idx}
                  href={res.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
                >
                  {res.label} <ExternalLink className="h-2.5 w-2.5" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleAction(act, 'like')}
              title="Like (boosts future ML recommendations)"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                isLiked
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => handleAction(act, 'dislike')}
              title="Dislike (lowers weight & hides)"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => handleAction(act, 'save')}
              title="Save activity"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                isSaved
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
            </button>

            <button
              onClick={() => handleAction(act, 'complete')}
              title="Mark completed"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                isDone
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {isDone ? 'Done' : ''}
            </button>
          </div>

          <button
            onClick={() => handleSchedule(act)}
            disabled={isScheduled}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              isScheduled
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-900 text-white hover:bg-indigo-600'
            }`}
          >
            {isScheduled ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Added to Plan
              </>
            ) : (
              <>
                <CalendarPlus className="h-3.5 w-3.5" /> Add to Plan
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Open-Ended Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
              <Cpu className="h-3 w-3" />
              {data.mlEngine === 'fastapi-sklearn-tfidf'
                ? 'FastAPI Scikit-learn TF-IDF Active'
                : 'Adaptive TF-IDF Engine'}{' '}
              · {data.totalDatasetCount || 105} Activities
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              DISCOVER — Time-Aware & Open-Ended Discovery
            </h2>
            <p className="text-xs text-slate-500">
              Matched for <strong className="text-slate-700">{clock?.time12}</strong> within your{' '}
              <strong className="text-slate-700">{availableMinutes}m</strong> window, or search any custom topic.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() =>
                loadRecommendations({
                  includeAiDiscovery: true,
                  query: activeSearch,
                })
              }
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3.5 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask Gemini for More
            </button>
            <button
              onClick={() => loadRecommendations()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh ML
            </button>
          </div>
        </div>

        {/* Open-Ended Discovery Search Bar */}
        <form onSubmit={handleSearchSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 focus-within:border-indigo-500 focus-within:bg-white">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Search any topic or natural request, e.g., "I want to explore quantum computing"'
              className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {activeSearch && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveSearch('');
                }}
                className="text-xs font-semibold text-slate-400 hover:text-slate-700"
              >
                Clear
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
          >
            Explore Topic
          </button>
        </form>

        {/* Time + Preferred Duration + Difficulty Filters */}
        <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-400">
              <Clock className="h-3.5 w-3.5" /> Available Time (Max)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TIME_OPTIONS.map((m) => (
                <button
                  key={m}
                  onClick={() => setAvailableMinutes(m)}
                  className={`rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                    availableMinutes === m
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m >= 60 ? `${m / 60}h` : `${m}m`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
              Preferred Duration
            </label>
            <select
              value={preferredDuration}
              onChange={(e) => setPreferredDuration(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              {[15, 20, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  Target ~{m} minutes
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
              Difficulty
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DIFFICULTY_OPTIONS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                    difficulty === d.id
                      ? 'border-cyan-600 bg-cyan-50 text-cyan-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 10 Category Chips */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          <button
            onClick={() => setCategory('all')}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
              category === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Categories
          </button>
          {DISCOVER_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                category === cat
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {CATEGORY_META[cat].label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Gemini Open-Ended Discovery Results */}
      {data.aiDiscovery?.items?.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-cyan-200 bg-cyan-50/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-cyan-700">
                <Sparkles className="h-3.5 w-3.5" />
                Gemini Contextual Discovery ({data.aiDiscovery.aiMode})
              </span>
              <p className="mt-0.5 text-xs text-slate-700">{data.aiDiscovery.intro}</p>
              {data.aiDiscovery.aiNotice && (
                <p className="mt-0.5 text-[11px] font-medium text-amber-700">
                  {data.aiDiscovery.aiNotice}
                </p>
              )}
            </div>
            <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-cyan-800">
              Tagged & added to your ML activity pool
            </span>
          </div>

          {data.aiDiscovery.relatedTopics?.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Related topics:</span>
              {data.aiDiscovery.relatedTopics.map((topic) => (
                <button
                  key={topic}
                  onClick={() => {
                    setSearchQuery(topic);
                    setActiveSearch(topic);
                  }}
                  className="rounded-full border border-cyan-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-cyan-800 hover:bg-cyan-100"
                >
                  {topic}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {data.aiDiscovery.items.map((act) => renderActivityCard(act, true))}
          </div>
        </div>
      )}

      {/* ML Content-Based Dataset Recommendations */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
            Dataset-Based ML Recommendations ({data.mlRecommendations?.length || 0} shown of{' '}
            {data.filteredCount ?? 0} eligible)
          </h3>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : data.mlRecommendations?.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              No dataset items matched that exact filter—try increasing available time or click{' '}
              <strong>Ask Gemini for More</strong> above.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {data.mlRecommendations.map((act) => renderActivityCard(act, false))}
          </div>
        )}
      </div>
    </div>
  );
}
