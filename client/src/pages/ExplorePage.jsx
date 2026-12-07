import { useEffect, useState } from 'react';
import {
  Telescope,
  Sparkles,
  Flame,
  GraduationCap,
  Bookmark,
  CalendarPlus,
  CheckCircle2,
  Compass,
  Cpu,
  Palette,
  TrendingUp,
  Search,
  Plus,
  Check,
  ExternalLink,
} from 'lucide-react';
import { CategoryBadge } from '../components/CategoryBadge';
import { CATEGORY_META, DISCOVER_CATEGORIES } from '../lib/theme';

const EXPLORE_SECTIONS = [
  { id: 'discoverNew', label: 'Discover Something New', icon: Compass },
  { id: 'trending', label: 'Trending Topics', icon: Flame },
  { id: 'learnNew', label: 'Learn Something New', icon: GraduationCap },
  { id: 'creativeChallenges', label: 'Creative Challenges', icon: Palette },
  { id: 'techDiscovery', label: 'Technology Discovery', icon: Cpu },
  { id: 'hobbyDiscovery', label: 'Hobby Discovery', icon: Sparkles },
  { id: 'personalDevelopment', label: 'Personal Development', icon: TrendingUp },
  { id: 'savedItems', label: 'Saved', icon: Bookmark },
  { id: 'completedItems', label: 'Completed', icon: Check },
];

export function ExplorePage({
  clock,
  onFetchExplore,
  onGenerateSpark,
  onCreateCustomIdea,
  onFeedback,
  onScheduleActivity,
}) {
  const [section, setSection] = useState('discoverNew');
  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [topicPrompt, setTopicPrompt] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customIdeaTitle, setCustomIdeaTitle] = useState('');
  const [customIdeaSummary, setCustomIdeaSummary] = useState('');
  const [customIdeaCategory, setCustomIdeaCategory] = useState('learning');
  const [customIdeaDuration, setCustomIdeaDuration] = useState(30);

  const [loading, setLoading] = useState(true);
  const [sparkLoading, setSparkLoading] = useState(false);
  const [catalog, setCatalog] = useState({
    totalCount: 0,
    sections: {},
    savedIds: [],
    completedIds: [],
    relatedTopics: [],
  });
  const [sparkResult, setSparkResult] = useState(null);
  const [scheduledMap, setScheduledMap] = useState({});
  const [error, setError] = useState('');

  const loadExplore = async (cat = category, search = searchQuery) => {
    setLoading(true);
    setError('');
    try {
      const data = await onFetchExplore(cat, search);
      setCatalog(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExplore(category, searchQuery);
  }, [category]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadExplore(category, searchQuery);
  };

  const handleSpark = async (e, overrideTopic = null) => {
    e?.preventDefault();
    const prompt = overrideTopic !== null ? overrideTopic : topicPrompt;
    setSparkLoading(true);
    setError('');
    try {
      const res = await onGenerateSpark({
        mode:
          section === 'learnNew'
            ? 'learning_path'
            : section === 'creativeChallenges'
            ? 'challenge'
            : 'surprise',
        category,
        topicPrompt: prompt,
      });
      setSparkResult(res);
      await loadExplore(category, searchQuery);
    } catch (err) {
      setError(err.message);
    } finally {
      setSparkLoading(false);
    }
  };

  const handleCreateCustom = async (e) => {
    e.preventDefault();
    if (!customIdeaTitle.trim()) return;
    setError('');
    try {
      await onCreateCustomIdea({
        title: customIdeaTitle.trim(),
        summary: customIdeaSummary.trim(),
        category: customIdeaCategory,
        durationMinutes: Number(customIdeaDuration),
      });
      setCustomIdeaTitle('');
      setCustomIdeaSummary('');
      setShowCustomForm(false);
      setSection('discoverNew');
      await loadExplore(category, searchQuery);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSchedule = async (item) => {
    try {
      await onScheduleActivity(item);
      setScheduledMap((prev) => ({ ...prev, [item._id || item.title]: true }));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFeedbackAction = async (item, action) => {
    try {
      await onFeedback({
        activityId: item._id,
        activityTitle: item.title,
        category: item.category,
        tags: item.tags,
        action,
      });
      await loadExplore(category, searchQuery);
    } catch (err) {
      setError(err.message);
    }
  };

  const savedSet = new Set(catalog.savedIds || []);
  const completedSet = new Set(catalog.completedIds || []);
  const displayedItems = catalog.sections?.[section] || [];

  return (
    <div className="space-y-6">
      {/* Curiosity Spark Generator */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Telescope className="h-3.5 w-3.5" />
              EXPLORE · {clock?.time12} {clock?.tzShort}
            </div>
            <h2 className="mt-2.5 text-xl font-bold text-slate-900 sm:text-2xl">
              Explore Any Topic or Idea
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Search trending topics, generate contextual sparks for your current time, or log your own custom exploration activity.
            </p>
          </div>

          <div className="w-full max-w-md space-y-2">
            <form onSubmit={(e) => handleSpark(e)} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={topicPrompt}
                onChange={(e) => setTopicPrompt(e.target.value)}
                placeholder="e.g., Quantum computing, urban sketching, jazz chords..."
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sparkLoading}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {sparkLoading ? 'Sparking...' : topicPrompt ? 'Generate' : 'Surprise Me'}
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Want to save your own idea?</span>
              <button
                type="button"
                onClick={() => setShowCustomForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Plus className="h-3 w-3" /> Add Custom Exploration Idea
              </button>
            </div>
          </div>
        </div>

        {/* Custom Idea Entry Form */}
        {showCustomForm && (
          <form
            onSubmit={handleCreateCustom}
            className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              value={customIdeaTitle}
              onChange={(e) => setCustomIdeaTitle(e.target.value)}
              placeholder="Exploration idea title"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 sm:col-span-2"
            />
            <select
              value={customIdeaCategory}
              onChange={(e) => setCustomIdeaCategory(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              {DISCOVER_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c].label}
                </option>
              ))}
            </select>
            <select
              value={customIdeaDuration}
              onChange={(e) => setCustomIdeaDuration(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              {[15, 30, 45, 60].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
            <input
              type="text"
              value={customIdeaSummary}
              onChange={(e) => setCustomIdeaSummary(e.target.value)}
              placeholder="Short description or goal (optional)"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 sm:col-span-3"
            />
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
            >
              Save Idea
            </button>
          </form>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Freshly Generated Sparks */}
      {sparkResult?.items?.length > 0 && (
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700">
                {sparkResult.aiMode === 'gemini' ? 'Gemini Fresh Sparks' : 'Contextual Sparks'}
              </span>
              <h3 className="text-base font-extrabold text-slate-900">
                {sparkResult.sparkHeadline}
              </h3>
            </div>
            <button
              onClick={() => setSparkResult(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Clear
            </button>
          </div>

          {sparkResult.relatedTopics?.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Explore related:</span>
              {sparkResult.relatedTopics.map((rt) => (
                <button
                  key={rt}
                  onClick={() => {
                    setTopicPrompt(rt);
                    handleSpark(null, rt);
                  }}
                  className="rounded-full border border-cyan-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-cyan-800 hover:bg-cyan-100"
                >
                  {rt}
                </button>
              ))}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            {sparkResult.items.map((item) => {
              const key = item._id || item.title;
              const isScheduled = scheduledMap[key];
              return (
                <div
                  key={key}
                  className="flex flex-col justify-between rounded-xl border border-cyan-200/80 bg-white p-4 shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <CategoryBadge category={item.category} size="xs" />
                      <span className="text-[11px] font-semibold text-slate-500">
                        {item.durationMinutes}m
                      </span>
                    </div>
                    <h4 className="mt-2.5 text-sm font-bold text-slate-900">{item.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.summary}</p>
                    {item.resources?.[0] && (
                      <a
                        href={item.resources[0].url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
                      >
                        {item.resources[0].label} <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>
                  <button
                    onClick={() => handleSchedule(item)}
                    disabled={isScheduled}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:bg-emerald-600"
                  >
                    {isScheduled ? 'Scheduled Today' : 'Try This Today'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search + Section Tabs + Category Filter */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={handleSearch} className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-indigo-500 focus-within:bg-white">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter catalog by topic, tag, or keyword..."
              className="w-full bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  loadExplore(category, '');
                }}
                className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
              >
                Clear
              </button>
            )}
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-600"
            >
              Search
            </button>
          </form>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="all">All Categories ({catalog.totalCount || 0})</option>
            {DISCOVER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_META[c].label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {EXPLORE_SECTIONS.map((tab) => {
            const Icon = tab.icon;
            const count = catalog.sections?.[tab.id]?.length ?? 0;
            return (
              <button
                key={tab.id}
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  section === tab.id
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {catalog.relatedTopics?.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            <span className="text-[11px] font-semibold text-slate-400">Related topics:</span>
            {catalog.relatedTopics.map((tag) => (
              <button
                key={tag}
                onClick={() => {
                  setSearchQuery(tag);
                  loadExplore(category, tag);
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : displayedItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No activities matched here. Try clearing search or generating a Curiosity Spark above!
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {displayedItems.map((item) => {
            const key = item._id || item.title;
            const isSaved = savedSet.has(String(item._id));
            const isDone = completedSet.has(String(item._id));
            const isScheduled = scheduledMap[key];

            return (
              <div
                key={key}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition hover:border-indigo-200 hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <CategoryBadge category={item.category} size="xs" />
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          (item.tags || []).includes('custom-idea')
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : item.isAiGenerated
                            ? 'border-cyan-200 bg-cyan-50 text-cyan-800'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {(item.tags || []).includes('custom-idea')
                          ? 'User Created'
                          : item.isAiGenerated
                          ? 'Gemini AI'
                          : 'Dataset'}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {item.durationMinutes}m · {item.difficulty}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.summary}</p>

                  {item.steps?.length > 0 && (
                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                      {item.steps.slice(0, 3).map((s, idx) => (
                        <div key={idx} className="flex items-start gap-1.5">
                          <span className="font-bold text-indigo-600">•</span>
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {item.resources?.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {item.resources.slice(0, 2).map((res, idx) => (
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

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleFeedbackAction(item, 'save')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                        isSaved
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      {isSaved ? 'Saved' : 'Save'}
                    </button>

                    <button
                      onClick={() => handleFeedbackAction(item, 'complete')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                        isDone
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isDone ? 'Done' : 'Complete'}
                    </button>
                  </div>

                  <button
                    onClick={() => handleSchedule(item)}
                    disabled={isScheduled}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isScheduled
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-900 text-white hover:bg-indigo-600'
                    }`}
                  >
                    {isScheduled ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Scheduled
                      </>
                    ) : (
                      <>
                        <CalendarPlus className="h-3.5 w-3.5" /> Plan Today
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
