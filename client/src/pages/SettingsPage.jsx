import { useEffect, useState } from 'react';
import { Save, RotateCcw, Clock, GraduationCap, Settings } from 'lucide-react';

const LEARNING_OPTIONS = [
  'Hands-on Projects',
  'Interactive Challenges',
  'Short Videos',
  'Deep Reading',
  'Audio / Podcasts',
];

export function SettingsPage({ user, onFetchPreferences, onSavePreferences, onResetWeights }) {
  const [dailyStartTime, setDailyStartTime] = useState(user?.preferences?.dailyStartTime || '08:00');
  const [dailyEndTime, setDailyEndTime] = useState(user?.preferences?.dailyEndTime || '22:00');
  const [availableFreeTimeMinutes, setAvailableFreeTimeMinutes] = useState(
    user?.preferences?.availableFreeTimeMinutes || 60
  );
  const [preferredActivityDuration, setPreferredActivityDuration] = useState(
    user?.preferences?.preferredActivityDuration || 30
  );
  const [focusStyle, setFocusStyle] = useState(user?.preferences?.focusStyle || 'balanced');
  const [learningPreferences, setLearningPreferences] = useState(
    user?.preferences?.learningPreferences || []
  );
  const [recentFeedback, setRecentFeedback] = useState([]);
  const [history, setHistory] = useState([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setDailyStartTime(user?.preferences?.dailyStartTime || '08:00');
    setDailyEndTime(user?.preferences?.dailyEndTime || '22:00');
    setAvailableFreeTimeMinutes(user?.preferences?.availableFreeTimeMinutes || 60);
    setPreferredActivityDuration(user?.preferences?.preferredActivityDuration || 30);
    setFocusStyle(user?.preferences?.focusStyle || 'balanced');
    setLearningPreferences(user?.preferences?.learningPreferences || []);
  }, [user]);

  useEffect(() => {
    onFetchPreferences()
      .then((data) => {
        setRecentFeedback(data.recentFeedback || []);
        setHistory(data.recommendationHistory || []);
      })
      .catch(() => {});
  }, [onFetchPreferences]);

  const toggleLearning = (opt) => {
    setLearningPreferences((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      await onSavePreferences({
        dailyStartTime,
        dailyEndTime,
        availableFreeTimeMinutes: Number(availableFreeTimeMinutes),
        preferredActivityDuration: Number(preferredActivityDuration),
        focusStyle,
        learningPreferences,
      });
      setStatusMsg('Settings saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setStatusMsg('');
    try {
      await onResetWeights();
      setStatusMsg('Adaptive recommendation weights reset.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-7"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Schedule & Personalisation Settings</h2>
              <p className="text-xs text-slate-500">
                Configure your daily free time, preferred activity length, and learning format.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5 text-cyan-600" />
              Available Daily Free Time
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
              <option value={180}>3 hours / day</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Preferred Activity Duration
            </label>
            <select
              value={preferredActivityDuration}
              onChange={(e) => setPreferredActivityDuration(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
              <option value={90}>90 minutes</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Day Starts</label>
            <input
              type="time"
              value={dailyStartTime}
              onChange={(e) => setDailyStartTime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Day Ends</label>
            <input
              type="time"
              value={dailyEndTime}
              onChange={(e) => setDailyEndTime(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Focus Style</label>
            <select
              value={focusStyle}
              onChange={(e) => setFocusStyle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="balanced">Balanced Mix</option>
              <option value="deep_work">Deep Work</option>
              <option value="sprint">Short Sprints</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <GraduationCap className="h-4 w-4 text-violet-600" />
            Learning Preferences
          </label>
          <div className="flex flex-wrap gap-2">
            {LEARNING_OPTIONS.map((opt) => {
              const active = learningPreferences.includes(opt);
              return (
                <button
                  type="button"
                  key={opt}
                  onClick={() => toggleLearning(opt)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-violet-500 bg-violet-50 text-violet-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Adaptive Weights to Default
          </button>
        </div>
      </form>

      {/* Right: Recommendation History & Recent Feedback */}
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-base font-bold text-slate-900">Recent Feedback Signals</h3>
          <p className="mb-3 text-xs text-slate-500">
            Stored in MongoDB <code className="rounded bg-slate-100 px-1">userfeedbacks</code>.
          </p>
          {recentFeedback.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
              Interact with recommendations in DISCOVER to log feedback here.
            </div>
          ) : (
            <div className="space-y-2">
              {recentFeedback.slice(0, 5).map((fb) => (
                <div
                  key={fb._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-800">{fb.activityTitle}</div>
                    <div className="text-[11px] capitalize text-slate-500">
                      {fb.action} · {fb.category}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                      fb.delta >= 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {fb.delta >= 0 ? `+${fb.delta}` : fb.delta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-base font-bold text-slate-900">Recommendation History</h3>
          <p className="mb-3 text-xs text-slate-500">
            Recent recommendation batches generated for you.
          </p>
          {history.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
              No recommendation history recorded yet.
            </div>
          ) : (
            <div className="space-y-2">
              {history.slice(0, 4).map((entry) => (
                <div
                  key={entry._id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-800">
                    <span className="capitalize">{entry.contextType.replace('_', ' ')}</span>
                    <span className="text-[11px] text-indigo-600">{entry.availableMinutes}m</span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                    {(entry.items || []).map((i) => i.title).join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
