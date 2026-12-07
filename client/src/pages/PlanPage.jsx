import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  Trash2,
  Edit3,
  ListChecks,
  CalendarOff,
  Check,
  X,
  Plus,
  Calendar,
  Wand2,
} from 'lucide-react';
import { CategoryBadge, PriorityBadge } from '../components/CategoryBadge';
import { CATEGORY_META, formatDuration, formatTime12 } from '../lib/theme';

export function PlanPage({
  clock,
  tasksData,
  selectedDate,
  onChangeDate,
  onNewTask,
  onEditTask,
  onToggleTask,
  onDeleteTask,
  onUnscheduleTask,
  onToggleSubtask,
  onBreakdownTask,
  onRequestAiSchedule,
  onRequestNlPlan,
  onApplyAiSchedule,
}) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [availableMinutesLimit, setAvailableMinutesLimit] = useState('');
  const [nlPrompt, setNlPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [nlLoading, setNlLoading] = useState(false);
  const [breakdownLoadingId, setBreakdownLoadingId] = useState(null);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [selectedProposals, setSelectedProposals] = useState({});
  const [applyBusy, setApplyBusy] = useState(false);
  const [bannerError, setBannerError] = useState('');

  const tasks = tasksData?.tasks || [];
  const freeSlots = tasksData?.freeSlots || [];

  const scheduledForDay = tasks
    .filter((t) => t.scheduledDate === selectedDate && t.startTime)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const filteredTasks = tasks.filter((t) => {
    if (filterStatus === 'pending' && t.status === 'completed') return false;
    if (filterStatus === 'completed' && t.status !== 'completed') return false;
    if (filterStatus === 'unscheduled' && t.scheduledDate) return false;
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false;
    return true;
  });

  const openProposalDrawer = (res) => {
    setAiSuggestion(res);
    const initialSel = {};
    for (const p of res.proposals || []) {
      initialSel[p.taskId] = true;
    }
    setSelectedProposals(initialSel);
  };

  const handleAskAi = async () => {
    setBannerError('');
    setAiLoading(true);
    try {
      const limit = availableMinutesLimit ? Number(availableMinutesLimit) : null;
      const res = await onRequestAiSchedule(selectedDate, limit);
      openProposalDrawer(res);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleNlPlan = async (e) => {
    e.preventDefault();
    if (!nlPrompt.trim()) return;
    setBannerError('');
    setNlLoading(true);
    try {
      const limit = availableMinutesLimit ? Number(availableMinutesLimit) : null;
      const res = await onRequestNlPlan(selectedDate, nlPrompt.trim(), limit);
      openProposalDrawer(res);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setNlLoading(false);
    }
  };

  const handleApplySelected = async () => {
    if (!aiSuggestion?.proposals) return;
    const chosen = aiSuggestion.proposals.filter((p) => selectedProposals[p.taskId]);
    if (chosen.length === 0) return;

    setBannerError('');
    setApplyBusy(true);
    try {
      await onApplyAiSchedule(selectedDate, chosen);
      setAiSuggestion(null);
      setNlPrompt('');
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setApplyBusy(false);
    }
  };

  const handleBreakdown = async (taskId) => {
    setBreakdownLoadingId(taskId);
    setBannerError('');
    try {
      await onBreakdownTask(taskId);
    } catch (err) {
      setBannerError(err.message);
    } finally {
      setBreakdownLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card lg:flex-row lg:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">PLAN — Daily Tasks & Schedule</h2>
          <p className="text-xs text-slate-500">
            Local time: <strong className="text-slate-700">{clock.time12} {clock.tzShort}</strong> · Only upcoming future slots are scheduled.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Calendar className="h-4 w-4 text-slate-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onChangeDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
            />
          </div>

          <select
            value={availableMinutesLimit}
            onChange={(e) => setAvailableMinutesLimit(e.target.value)}
            title="Available time window from current local time"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="">All remaining day</option>
            <option value="60">Next 1 hour</option>
            <option value="120">Next 2 hours</option>
            <option value="180">Next 3 hours</option>
          </select>

          <button
            onClick={handleAskAi}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {aiLoading ? 'Scheduling...' : 'Suggest Schedule'}
          </button>

          <button
            onClick={onNewTask}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Task
          </button>
        </div>
      </div>

      {/* Natural Language Gemini-Assisted Planner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
        <form onSubmit={handleNlPlan} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 focus-within:border-indigo-500 focus-within:bg-white">
            <Wand2 className="h-4 w-4 shrink-0 text-indigo-600" />
            <input
              type="text"
              value={nlPrompt}
              onChange={(e) => setNlPrompt(e.target.value)}
              placeholder='Describe your free time: "I have two hours free today. I want to study AI, exercise and read."'
              className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={nlLoading || !nlPrompt.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-600 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {nlLoading ? 'Building Plan...' : 'Plan with Gemini'}
          </button>
        </form>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span className="font-semibold">Try:</span>
          {[
            'I have two hours free today. I want to study AI, exercise and read.',
            'I have 90 minutes tonight to practice Python and stretch.',
          ].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setNlPrompt(sample)}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50"
            >
              “{sample}”
            </button>
          ))}
        </div>
      </div>

      {bannerError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {bannerError}
        </div>
      )}

      {/* User-Controlled Schedule Proposal Preview */}
      {aiSuggestion && (
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 to-cyan-50/70 p-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 shadow-2xs">
                <Sparkles className="h-3 w-3" />
                {aiSuggestion.aiMode === 'gemini' ? 'Gemini + Deterministic Scheduler' : 'Smart Parser + Deterministic Scheduler'} · Review Before Applying
              </div>
              <h3 className="mt-2 text-base font-bold text-slate-900">
                Proposed Time Blocks for {selectedDate}
              </h3>
              <p className="mt-0.5 text-xs text-slate-700">{aiSuggestion.coachTip}</p>
              {aiSuggestion.aiNotice && (
                <p className="mt-1 text-[11px] font-medium text-amber-700">{aiSuggestion.aiNotice}</p>
              )}
            </div>
            <button
              onClick={() => setAiSuggestion(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {aiSuggestion.proposals?.length > 0 ? (
            <>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {aiSuggestion.proposals.map((prop) => {
                  const checked = Boolean(selectedProposals[prop.taskId]);
                  return (
                    <label
                      key={prop.taskId}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                        checked
                          ? 'border-indigo-400 bg-white shadow-2xs'
                          : 'border-slate-200/80 bg-white/60 opacity-75'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedProposals((prev) => ({
                            ...prev,
                            [prop.taskId]: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 rounded accent-indigo-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-slate-900">
                            {prop.title}
                          </span>
                          <span className="shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            {prop.startTime}–{prop.endTime}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <CategoryBadge category={prop.category} size="xs" />
                          <span className="text-[11px] text-slate-500">
                            {prop.estimatedMinutes}m
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">{prop.reason}</p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <button
                  onClick={() => setAiSuggestion(null)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Dismiss
                </button>
                <button
                  onClick={handleApplySelected}
                  disabled={applyBusy || Object.values(selectedProposals).every((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {applyBusy ? 'Applying...' : 'Approve & Apply Selected Slots'}
                </button>
              </div>
            </>
          ) : (
            <div className="mt-3 rounded-xl bg-white/80 p-3 text-xs text-slate-600">
              No unscheduled tasks fit inside today’s remaining open slots. Try freeing a slot or picking another date.
            </div>
          )}
        </div>
      )}

      {/* Main Split: Left Task Backlog / Right Day Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-card">
            <div className="flex flex-wrap gap-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'unscheduled', label: 'Unscheduled' },
                { id: 'completed', label: 'Completed' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFilterStatus(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    filterStatus === tab.id
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>

          <div className="space-y-3">
            {filteredTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-medium text-slate-500">
                  No tasks match this filter.
                </p>
              </div>
            ) : (
              filteredTasks.map((task) => {
                const done = task.status === 'completed';
                return (
                  <div
                    key={task._id}
                    className={`rounded-2xl border bg-white p-4 shadow-card transition ${
                      done ? 'border-slate-200/70 opacity-75' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          onClick={() => onToggleTask(task)}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-indigo-600"
                        >
                          {done ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                          ) : (
                            <Circle className="h-5 w-5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-bold ${
                              done ? 'text-slate-400 line-through' : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </div>
                          {task.notes && (
                            <p className="mt-0.5 text-xs text-slate-500">{task.notes}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <CategoryBadge category={task.category} size="xs" />
                            <PriorityBadge priority={task.priority} />
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <Clock className="h-3 w-3" />
                              {formatDuration(task.estimatedMinutes)}
                            </span>
                            {task.dueDate && (
                              <span className="text-[11px] text-slate-400">
                                Due {task.dueDate}
                              </span>
                            )}
                            {task.scheduledDate && task.startTime && (
                              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                {task.scheduledDate} · {formatTime12(task.startTime)}
                              </span>
                            )}
                            {task.source === 'starter' && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                Starter Example
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => handleBreakdown(task._id)}
                          disabled={breakdownLoadingId === task._id}
                          title="AI Breakdown into Subtasks"
                          className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
                        >
                          <ListChecks className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => onEditTask(task)}
                          title="Edit task"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => onDeleteTask(task._id)}
                          title="Delete task"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {task.subtasks?.length > 0 && (
                      <div className="mt-3 space-y-1.5 border-t border-slate-100 pl-8 pt-2.5">
                        {task.subtasks.map((sub, idx) => (
                          <label
                            key={sub._id || idx}
                            className="flex cursor-pointer items-center gap-2 text-xs text-slate-600"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(sub.done)}
                              onChange={() => onToggleSubtask(task, idx)}
                              className="h-3.5 w-3.5 rounded accent-indigo-600"
                            />
                            <span className={sub.done ? 'text-slate-400 line-through' : ''}>
                              {sub.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <h3 className="text-base font-bold text-slate-900">
              Time Blocks ({selectedDate})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Conflict-checked schedule blocks. Click the calendar-off icon to move back to backlog.
            </p>

            <div className="mt-4 space-y-2.5">
              {scheduledForDay.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                  No time blocks scheduled for {selectedDate}.
                </div>
              ) : (
                scheduledForDay.map((task) => {
                  const meta = CATEGORY_META[task.category] || CATEGORY_META.personal;
                  return (
                    <div
                      key={task._id}
                      className={`flex items-center justify-between gap-2 rounded-xl border border-slate-200 border-l-4 ${meta.accentBorder} bg-slate-50/50 px-3.5 py-2.5`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-indigo-700">
                          {formatTime12(task.startTime)} – {formatTime12(task.endTime)}
                        </div>
                        <div
                          className={`truncate text-sm font-semibold ${
                            task.status === 'completed'
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                      </div>
                      <button
                        onClick={() => onUnscheduleTask(task)}
                        title="Remove from timeline"
                        className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                      >
                        <CalendarOff className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Available Open Windows
                </span>
                <span className="text-xs font-semibold text-emerald-700">
                  {freeSlots.reduce((s, x) => s + x.durationMinutes, 0)}m free
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {freeSlots.map((slot) => (
                  <span
                    key={`${slot.startTime}-${slot.endTime}`}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                  >
                    {formatTime12(slot.startTime)} – {formatTime12(slot.endTime)} ({slot.durationMinutes}m)
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
