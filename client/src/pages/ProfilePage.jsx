import { useEffect, useState } from 'react';
import {
  UserCircle2,
  Plus,
  X,
  Check,
  Save,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { CATEGORY_META, DISCOVER_CATEGORIES } from '../lib/theme';

const SUGGESTED_INTERESTS = [
  'AI',
  'Technology',
  'Programming',
  'Fitness',
  'Reading',
  'Music',
  'Creativity',
  'Travel',
  'Gaming',
  'Personal Development',
];

export function ProfilePage({
  user,
  onSavePreferences,
  onAddInterest,
  onRemoveInterest,
  onLaunchOnboarding,
}) {
  const [name, setName] = useState(user?.name || '');
  const [age, setAge] = useState(user?.age || 20);
  const [persona, setPersona] = useState(user?.persona || 'student');
  const [categories, setCategories] = useState(user?.preferences?.categories || []);
  const [goals, setGoals] = useState(user?.preferences?.goals || []);
  const [customInterest, setCustomInterest] = useState('');
  const [customGoal, setCustomGoal] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setAge(user?.age || 20);
    setPersona(user?.persona || 'student');
    setCategories(user?.preferences?.categories || []);
    setGoals(user?.preferences?.goals || []);
  }, [user]);

  const interests = user?.preferences?.interests || [];
  const weights = user?.categoryWeights || {};

  const toggleCategory = (cat) => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      await onSavePreferences({
        name,
        age: Number(age),
        persona,
        categories,
        goals,
      });
      setStatusMsg('Profile & goals saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCustomInterestSubmit = async (e) => {
    e.preventDefault();
    const val = customInterest.trim();
    if (!val) return;
    setError('');
    try {
      await onAddInterest(val);
      setCustomInterest('');
      setStatusMsg(`Added custom interest "${val}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSuggestedToggle = async (topic) => {
    setError('');
    const exists = interests.some((i) => i.toLowerCase() === topic.toLowerCase());
    try {
      if (exists) {
        await onRemoveInterest(topic);
      } else {
        await onAddInterest(topic);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddGoal = (e) => {
    e.preventDefault();
    const g = customGoal.trim();
    if (!g || goals.includes(g)) return;
    setGoals((prev) => [...prev, g]);
    setCustomGoal('');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Profile Info + Custom Interests */}
      <div className="space-y-6 lg:col-span-7">
        <form
          onSubmit={handleSaveProfile}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <UserCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Your Profile</h2>
                <p className="text-xs text-slate-500">
                  Manage your identity, categories, and personal goals.
                </p>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>

          {statusMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
              {statusMsg}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Age</label>
              <input
                type="number"
                min={13}
                max={80}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Role</label>
              <select
                value={persona}
                onChange={(e) => setPersona(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="student">Student</option>
                <option value="young_professional">Young Professional</option>
                <option value="creator">Creator</option>
                <option value="explorer">Explorer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">
              Preferred Categories
            </label>
            <div className="flex flex-wrap gap-2">
              {DISCOVER_CATEGORIES.map((cat) => {
                const active = categories.includes(cat);
                return (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    {CATEGORY_META[cat].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Target className="h-3.5 w-3.5 text-emerald-600" />
              Personal Goals
            </label>
            <div className="space-y-1.5">
              {goals.map((goal) => (
                <div
                  key={goal}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
                >
                  <span>{goal}</span>
                  <button
                    type="button"
                    onClick={() => setGoals((prev) => prev.filter((g) => g !== goal))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
                placeholder="Add a personal goal..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleAddGoal}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                + Add Goal
              </button>
            </div>
          </div>
        </form>

        {/* Custom & Suggested Interests Manager */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <h3 className="text-base font-extrabold text-slate-900">
            Your Interests & Custom Topics
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Add any topic—even niche ones not listed below—and remove interests anytime.
          </p>

          <form onSubmit={handleCustomInterestSubmit} className="mt-4 flex gap-2">
            <input
              type="text"
              value={customInterest}
              onChange={(e) => setCustomInterest(e.target.value)}
              placeholder="Enter any custom interest (e.g., Astrophysics, Origami, Calisthenics)"
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Custom
            </button>
          </form>

          <div className="mt-4">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Interests ({interests.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {interests.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-900"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => onRemoveInterest(item)}
                    className="text-cyan-700 hover:text-rose-600"
                    aria-label={`Remove ${item}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick-Toggle Suggested Interests
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_INTERESTS.map((topic) => {
                const active = interests.some((i) => i.toLowerCase() === topic.toLowerCase());
                return (
                  <button
                    type="button"
                    key={topic}
                    onClick={() => handleSuggestedToggle(topic)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Onboarding Re-Run + Category Pulse */}
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-cyan-50 p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
            <Wand2 className="h-4 w-4 text-indigo-600" />
            Interactive Onboarding Wizard
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-indigo-800">
            Want a guided refresh of your interests, learning preferences, free time, and goals? Re-run the setup flow anytime.
          </p>
          <button
            type="button"
            onClick={onLaunchOnboarding}
            className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Launch Onboarding Setup
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="mb-2 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Adaptive Interest Weights</h3>
          </div>
          <p className="mb-3 text-[11px] leading-relaxed text-slate-500">
            Selected categories start at <strong>1.40x</strong> (unselected <strong>0.75x</strong>).
            Likes (<strong className="text-emerald-700">+0.25</strong>), Saves (<strong className="text-indigo-700">+0.18</strong>),
            Schedules (<strong className="text-indigo-700">+0.15</strong>), Completed (<strong className="text-emerald-700">+0.12</strong>),
            Repeated Explores (<strong className="text-sky-700">+0.06</strong>), and Dislikes (<strong className="text-rose-700">-0.30</strong>)
            adapt weights with diminishing returns inside [0.35, 2.40].
          </p>
          <div className="space-y-2.5">
            {DISCOVER_CATEGORIES.map((cat) => {
              const score = Number(weights[cat] ?? 1.0);
              const explored = user?.exploredCategoryCounts?.[cat] || 0;
              const pct = Math.min(100, Math.round((score / 2.5) * 100));
              const meta = CATEGORY_META[cat];
              return (
                <div key={cat}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {meta.label}
                      {explored > 0 && (
                        <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                          ({explored}x explored)
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-slate-500">{score.toFixed(2)}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${meta.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
