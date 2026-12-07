import { useEffect, useState } from 'react';
import { X, Clock, Calendar } from 'lucide-react';
import { ALL_TASK_CATEGORIES, CATEGORY_META, getTodayStr } from '../lib/theme';

export function TaskModal({ isOpen, task, freeSlots = [], defaultDate, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('academic');
  const [priority, setPriority] = useState('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [dueDate, setDueDate] = useState(getTodayStr());
  const [scheduleNow, setScheduleNow] = useState(false);
  const [scheduledDate, setScheduledDate] = useState(getTodayStr());
  const [startTime, setStartTime] = useState('14:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (task) {
      setTitle(task.title || '');
      setNotes(task.notes || '');
      setCategory(task.category || 'personal');
      setPriority(task.priority || 'medium');
      setEstimatedMinutes(task.estimatedMinutes || 30);
      setDueDate(task.dueDate || getTodayStr());
      setScheduleNow(Boolean(task.scheduledDate && task.startTime));
      setScheduledDate(task.scheduledDate || defaultDate || getTodayStr());
      setStartTime(task.startTime || (freeSlots[0]?.startTime ?? '14:00'));
    } else {
      setTitle('');
      setNotes('');
      setCategory('academic');
      setPriority('medium');
      setEstimatedMinutes(30);
      setDueDate(defaultDate || getTodayStr());
      setScheduleNow(false);
      setScheduledDate(defaultDate || getTodayStr());
      setStartTime(freeSlots[0]?.startTime ?? '14:00');
    }
  }, [isOpen, task, defaultDate, freeSlots]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSave({
        title,
        notes,
        category,
        priority,
        estimatedMinutes: Number(estimatedMinutes),
        dueDate,
        scheduledDate: scheduleNow ? scheduledDate : null,
        startTime: scheduleNow ? startTime : null,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-lg font-bold text-slate-900">
          {task ? 'Edit Task & Schedule' : 'Add New Task'}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Assign priority, estimate time, and optionally lock it onto your timeline.
        </p>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Task Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Draft lab report introduction"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Notes (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any context, links, or goal for this session..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {ALL_TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Duration</label>
              <select
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                {[15, 20, 30, 45, 60, 90, 120].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Deadline</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                  Schedule Time Block
                </span>
                <input
                  type="checkbox"
                  checked={scheduleNow}
                  onChange={(e) => setScheduleNow(e.target.checked)}
                  className="h-4 w-4 rounded accent-indigo-600"
                />
              </label>
            </div>
          </div>

          {scheduleNow && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-indigo-900">Date</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-indigo-900">Start Time</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              {freeSlots.length > 0 && (
                <div className="mt-2.5">
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-indigo-700">
                    <Clock className="h-3 w-3" />
                    Open slots today (click to fill):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {freeSlots.slice(0, 4).map((slot) => (
                      <button
                        type="button"
                        key={`${slot.startTime}-${slot.endTime}`}
                        onClick={() => setStartTime(slot.startTime)}
                        className="rounded-lg border border-indigo-200 bg-white px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                      >
                        {slot.startTime}–{slot.endTime} ({slot.durationMinutes}m)
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? 'Saving...' : task ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
