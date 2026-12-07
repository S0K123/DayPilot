import {
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  Flame,
  Calendar,
  TrendingUp,
  Plus,
  Sparkles,
} from 'lucide-react';
import { CategoryBadge, PriorityBadge } from '../components/CategoryBadge';
import { CATEGORY_META, DISCOVER_CATEGORIES, formatDuration, formatTime12 } from '../lib/theme';

export function DashboardPage({
  user,
  clock,
  tasksData,
  discoverQuickPicks,
  onToggleTask,
  onNavigate,
  onQuickDiscover,
  onScheduleActivity,
  onNewTask,
}) {
  const tasks = tasksData?.tasks || [];
  const freeSlots = tasksData?.freeSlots || [];
  const stats = tasksData?.stats || {
    totalTasks: 0,
    completedCount: 0,
    pendingCount: 0,
    carriedOverCount: 0,
    scheduledTodayCount: 0,
    totalMinutesScheduled: 0,
    freeMinutesRemaining: 0,
    genuineStreakDays: 0,
    completedActivitiesCount: 0,
    savedActivitiesCount: 0,
  };
  const genuineStreak = stats.genuineStreakDays || 0;

  const today = tasksData?.date || clock.dateStr;
  const scheduledToday = tasks
    .filter((t) => t.scheduledDate === today && t.startTime)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const priorityQueue = tasks
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => {
      const rank = { high: 3, medium: 2, low: 1 };
      return (rank[b.priority] || 2) - (rank[a.priority] || 2);
    })
    .slice(0, 5);

  const completionPct =
    stats.totalTasks > 0 ? Math.round((stats.completedCount / stats.totalTasks) * 100) : 0;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionPct / 100) * circumference;

  const weights = user?.categoryWeights || {};
  const maxWeight = Math.max(1.5, ...Object.values(weights));

  return (
    <div className="space-y-6">
      {/* Reorganised Top Welcome & Quick Actions Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-card md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span>{clock.dateLabel}</span>
            <span>·</span>
            <span className="font-semibold tabular-nums text-slate-700">
              {clock.time12} {clock.tzShort}
            </span>
            <span>·</span>
            <span>
              Daily free-time budget:{' '}
              <strong className="text-slate-700">
                {formatDuration(user?.preferences?.availableFreeTimeMinutes || 60)}
              </strong>
            </span>
          </div>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {clock.greeting}, {user?.name?.split(' ')[0]}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onNewTask}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Task
          </button>
          <button
            onClick={() => onNavigate('plan')}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Plan Day
          </button>
          <button
            onClick={() =>
              onQuickDiscover(user?.preferences?.preferredActivityDuration || 30)
            }
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Match Free Time
          </button>
          <button
            onClick={() => onNavigate('explore')}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Explore Topics
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Task Progress
            </div>
            <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
              {stats.completedCount}/{stats.totalTasks}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {stats.totalTasks === 0
                ? 'Add your first task to track progress'
                : `${stats.pendingCount} pending${stats.carriedOverCount > 0 ? ` (${stats.carriedOverCount} carried over)` : ''}`}
            </div>
          </div>
          <div className="relative flex h-18 w-18 items-center justify-center">
            <svg className="h-18 w-18 -rotate-90" viewBox="0 0 76 76">
              <circle
                cx="38"
                cy="38"
                r={radius}
                stroke="#e2e8f0"
                strokeWidth="6.5"
                fill="none"
              />
              <circle
                cx="38"
                cy="38"
                r={radius}
                stroke="#4f46e5"
                strokeWidth="6.5"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute text-xs font-extrabold tabular-nums text-slate-900">
              {completionPct}%
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Planned Today
            </span>
            <Calendar className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
            {formatDuration(stats.totalMinutesScheduled)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats.scheduledTodayCount} scheduled block{stats.scheduledTodayCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Remaining Open Time
            </span>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
            {formatDuration(stats.freeMinutesRemaining)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {freeSlots[0]
              ? `Next slot: ${formatTime12(freeSlots[0].startTime)} (${freeSlots[0].durationMinutes}m)`
              : `No slots left after ${clock.time12}`}
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-indigo-600 p-5 text-white shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-100">
              Activity Streak
            </span>
            <Flame className="h-4 w-4 text-amber-300" />
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">
            {genuineStreak > 0 ? `${genuineStreak} ${genuineStreak === 1 ? 'Day' : 'Days'}` : 'No streak yet'}
          </div>
          <div className="mt-1 text-xs text-indigo-100">
            {genuineStreak > 0
              ? `${stats.completedActivitiesCount || 0} activities completed · Focus: ${user?.preferences?.focusStyle?.replace('_', ' ') || 'Balanced'}`
              : 'Complete a task or activity today to begin'}
          </div>
        </div>
      </div>

      {/* Main 12-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Daily Overview & Up Next Queue */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Today’s Schedule</h2>
                <p className="text-xs text-slate-500">
                  Active window {user?.preferences?.dailyStartTime} – {user?.preferences?.dailyEndTime}
                </p>
              </div>
              <button
                onClick={() => onNavigate('plan')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Open PLAN <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {scheduledToday.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-medium text-slate-600">
                  No blocks scheduled for today yet.
                </p>
                <button
                  onClick={() => onNavigate('plan')}
                  className="mt-2.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Generate Schedule
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {scheduledToday.map((task) => {
                  const meta = CATEGORY_META[task.category] || CATEGORY_META.personal;
                  const done = task.status === 'completed';
                  return (
                    <div
                      key={task._id}
                      className={`flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 border-l-4 ${meta.accentBorder} bg-white px-3.5 py-3 transition-colors hover:bg-slate-50/70`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          onClick={() => onToggleTask(task)}
                          className="shrink-0 text-slate-400 hover:text-indigo-600"
                          aria-label="Toggle task completion"
                        >
                          {done ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
                          ) : (
                            <Circle className="h-4.5 w-4.5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`truncate text-sm font-semibold ${
                                done ? 'text-slate-400 line-through' : 'text-slate-900'
                              }`}
                            >
                              {task.title}
                            </span>
                            {task.source === 'starter' && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                Starter
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-500">
                            <span className="font-medium text-slate-700">
                              {formatTime12(task.startTime)} – {formatTime12(task.endTime)}
                            </span>
                            <span>·</span>
                            <span>{formatDuration(task.estimatedMinutes)}</span>
                          </div>
                        </div>
                      </div>
                      <CategoryBadge category={task.category} size="xs" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Priority Queue</h2>
                <p className="text-xs text-slate-500">Unfinished tasks preserved across days</p>
              </div>
              <button
                onClick={onNewTask}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                + Add
              </button>
            </div>

            {priorityQueue.length === 0 ? (
              <div className="rounded-xl bg-emerald-50/70 p-4 text-center text-xs font-semibold text-emerald-700">
                All tasks in your queue are completed.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {priorityQueue.map((task) => {
                  const isOverdue = task.dueDate && task.dueDate < clock.dateStr;
                  return (
                    <div
                      key={task._id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          onClick={() => onToggleTask(task)}
                          className="shrink-0 text-slate-400 hover:text-indigo-600"
                        >
                          <Circle className="h-4 w-4" />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900">
                              {task.title}
                            </span>
                            {task.source === 'starter' && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                Starter
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {formatDuration(task.estimatedMinutes)}
                            {task.scheduledDate
                              ? ` · ${task.scheduledDate} ${task.startTime}`
                              : ' · Unscheduled'}
                            {isOverdue && (
                              <span className="ml-1.5 font-semibold text-rose-600">
                                · Carried over from {task.dueDate}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <PriorityBadge priority={task.priority} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Recommended Activities & Interest Pulse */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Recommended Activities</h2>
                  <p className="text-xs text-slate-500">
                    Matched for {clock.time12} & your free time
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigate('discover')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                DISCOVER
              </button>
            </div>

            <div className="mb-4 flex gap-2">
              {[15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => onQuickDiscover(m)}
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {m === 60 ? '1h' : `${m}m`}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              {(discoverQuickPicks || []).slice(0, 2).map((act) => (
                <div
                  key={act._id || act.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 transition-colors hover:border-indigo-200 hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category={act.category} size="xs" />
                    <span className="text-[11px] font-semibold tabular-nums text-slate-500">
                      {act.durationMinutes} min
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{act.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{act.summary}</p>
                  <button
                    onClick={() => onScheduleActivity(act)}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    + Add to Today’s Plan
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">Interest Pulse</h2>
              </div>
              <button
                onClick={() => onNavigate('profile')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Manage
              </button>
            </div>
            <div className="space-y-2.5">
              {DISCOVER_CATEGORIES.slice(0, 6).map((cat) => {
                const val = Number(weights[cat] ?? 1.0);
                const pct = Math.min(100, Math.round((val / maxWeight) * 100));
                const meta = CATEGORY_META[cat];
                return (
                  <div key={cat}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{meta.label}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {val.toFixed(2)}x
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${meta.bar} transition-all duration-300`}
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
    </div>
  );
}
