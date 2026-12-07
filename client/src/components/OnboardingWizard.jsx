import { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  X,
  Clock,
  Target,
  GraduationCap,
  UserCheck,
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

const LEARNING_OPTIONS = [
  'Hands-on Projects',
  'Interactive Challenges',
  'Short Videos',
  'Deep Reading',
  'Audio / Podcasts',
];

const SUGGESTED_GOALS = [
  'Stay consistent with daily coursework',
  'Build a portfolio side project',
  'Maintain a daily fitness habit',
  'Read and learn outside classes',
  'Reduce aimless scrolling',
];

export function OnboardingWizard({ user, onComplete, onSkip }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState(user?.name || '');
  const [age, setAge] = useState(user?.age || 20);
  const [persona, setPersona] = useState(user?.persona || 'student');

  const [interests, setInterests] = useState(
    user?.preferences?.interests?.length ? user.preferences.interests : ['AI', 'Technology', 'Creativity']
  );
  const [customInterest, setCustomInterest] = useState('');
  const [categories, setCategories] = useState(
    user?.preferences?.categories?.length
      ? user.preferences.categories
      : ['technology', 'learning', 'creativity']
  );

  const [learningPreferences, setLearningPreferences] = useState(
    user?.preferences?.learningPreferences?.length
      ? user.preferences.learningPreferences
      : ['Hands-on Projects', 'Interactive Challenges']
  );
  const [availableFreeTimeMinutes, setAvailableFreeTimeMinutes] = useState(
    user?.preferences?.availableFreeTimeMinutes || 60
  );
  const [preferredActivityDuration, setPreferredActivityDuration] = useState(
    user?.preferences?.preferredActivityDuration || 30
  );
  const [dailyStartTime, setDailyStartTime] = useState(
    user?.preferences?.dailyStartTime || '08:00'
  );
  const [dailyEndTime, setDailyEndTime] = useState(user?.preferences?.dailyEndTime || '22:00');
  const [goals, setGoals] = useState(
    user?.preferences?.goals?.length
      ? user.preferences.goals
      : ['Stay consistent with daily coursework', 'Build a portfolio side project']
  );
  const [customGoal, setCustomGoal] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleItem = (setter, value) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const handleAddCustomInterest = (e) => {
    e?.preventDefault();
    const parts = customInterest
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    setInterests((prev) => {
      const next = [...prev];
      for (const p of parts) {
        if (!next.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
          next.push(p);
        }
      }
      return next;
    });
    setCustomInterest('');
  };

  const handleRemoveInterest = (target) => {
    setInterests((prev) => prev.filter((item) => item !== target));
  };

  const handleAddCustomGoal = (e) => {
    e?.preventDefault();
    const trimmed = customGoal.trim();
    if (!trimmed) return;
    if (!goals.includes(trimmed)) {
      setGoals((prev) => [...prev, trimmed]);
    }
    setCustomGoal('');
  };

  const handleFinish = async () => {
    setError('');
    setSaving(true);
    try {
      await onComplete({
        name,
        age: Number(age),
        persona,
        interests,
        categories,
        learningPreferences,
        availableFreeTimeMinutes: Number(availableFreeTimeMinutes),
        preferredActivityDuration: Number(preferredActivityDuration),
        dailyStartTime,
        dailyEndTime,
        goals,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        {/* Top Progress Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            DAYPILOT Personalisation Setup · Step {step} of 3
          </div>
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Skip for now
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mb-6 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all ${
                idx <= step ? 'bg-indigo-600' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* STEP 1: Name, Age, Persona */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <UserCheck className="h-5 w-5" />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Let’s tailor DAYPILOT to you
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Tell us a bit about yourself so schedules and discoveries fit your daily rhythm.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Age
                  </label>
                  <input
                    type="number"
                    min={13}
                    max={80}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700">
                  Which best describes you?
                </label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[
                    { id: 'student', label: 'Student', desc: 'Balancing classes, study & free time' },
                    { id: 'young_professional', label: 'Young Professional', desc: 'Work blocks & evening growth' },
                    { id: 'creator', label: 'Builder / Creator', desc: 'Side projects, art & deep focus' },
                    { id: 'explorer', label: 'Curious Explorer', desc: 'Trying new hobbies & skills' },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => setPersona(opt.id)}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        persona === opt.id
                          ? 'border-indigo-600 bg-indigo-50/70'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-sm font-bold text-slate-900">{opt.label}</div>
                      <div className="mt-0.5 text-xs text-slate-500">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Suggested + Custom Interests & Preferred Categories */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  What excites you right now?
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Pick from popular topics or add completely custom interests of your own.
                </p>
              </div>

              {/* Suggested Interests */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Suggested Interests
                </label>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_INTERESTS.map((topic) => {
                    const active = interests.some(
                      (i) => i.toLowerCase() === topic.toLowerCase()
                    );
                    return (
                      <button
                        type="button"
                        key={topic}
                        onClick={() => toggleItem(setInterests, topic)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                        {topic}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Interest Entry */}
              <div className="rounded-2xl border border-cyan-200/80 bg-cyan-50/50 p-4">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  Add Custom Interests or Niche Topics
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customInterest}
                    onChange={(e) => setCustomInterest(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomInterest();
                      }
                    }}
                    placeholder="e.g., Astrophysics, Skateboarding, Lo-Fi Beats, UI Motion..."
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomInterest}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                {interests.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {interests.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-800"
                      >
                        {item}
                        <button
                          type="button"
                          onClick={() => handleRemoveInterest(item)}
                          className="text-slate-400 hover:text-rose-600"
                          aria-label={`Remove ${item}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Preferred Activity Categories */}
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Preferred Activity Categories
                </label>
                <div className="flex flex-wrap gap-2">
                  {DISCOVER_CATEGORIES.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => toggleItem(setCategories, cat)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {CATEGORY_META[cat].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Learning Preferences, Available Time, Goals */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Your time & goals
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Help DAYPILOT size activities to your real free time and preferred way to learn.
                </p>
              </div>

              {/* Learning Preferences */}
              <div>
                <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <GraduationCap className="h-4 w-4 text-indigo-600" />
                  How do you prefer to learn & explore?
                </label>
                <div className="flex flex-wrap gap-2">
                  {LEARNING_OPTIONS.map((opt) => {
                    const active = learningPreferences.includes(opt);
                    return (
                      <button
                        type="button"
                        key={opt}
                        onClick={() => toggleItem(setLearningPreferences, opt)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-violet-600 bg-violet-50 text-violet-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Available Free Time & Preferred Activity Duration */}
              <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-cyan-600" />
                    Typical Daily Free Time
                  </label>
                  <select
                    value={availableFreeTimeMinutes}
                    onChange={(e) => setAvailableFreeTimeMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value={30}>30 minutes / day</option>
                    <option value={60}>1 hour / day</option>
                    <option value={90}>1.5 hours / day</option>
                    <option value={120}>2 hours / day</option>
                    <option value={180}>3+ hours / day</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Ideal Activity Session Length
                  </label>
                  <select
                    value={preferredActivityDuration}
                    onChange={(e) => setPreferredActivityDuration(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value={15}>15 min quick burst</option>
                    <option value={30}>30 min standard session</option>
                    <option value={45}>45 min focused block</option>
                    <option value={60}>60 min deep session</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Active Day Starts
                  </label>
                  <input
                    type="time"
                    value={dailyStartTime}
                    onChange={(e) => setDailyStartTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Active Day Ends
                  </label>
                  <input
                    type="time"
                    value={dailyEndTime}
                    onChange={(e) => setDailyEndTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              {/* Personal Goals */}
              <div>
                <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Target className="h-4 w-4 text-emerald-600" />
                  Personal Goals
                </label>
                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {Array.from(new Set([...SUGGESTED_GOALS, ...goals])).map((g) => {
                    const active = goals.includes(g);
                    return (
                      <button
                        type="button"
                        key={g}
                        onClick={() => toggleItem(setGoals, g)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customGoal}
                    onChange={(e) => setCustomGoal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomGoal();
                      }
                    }}
                    placeholder="Add a custom goal..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomGoal}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    + Add Goal
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                Continue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? 'Saving Profile...' : 'Complete Setup & Open Dashboard'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
