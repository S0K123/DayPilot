import express from 'express';
import { Task, TASK_CATEGORIES } from '../models/Task.js';
import { UserFeedback } from '../models/UserFeedback.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  computeEndTime,
  computeFreeSlots,
  findConflicts,
  findNextAvailableSlot,
  getCurrentTimeString,
  getTodayDateString,
  isValidTimeFormat,
} from '../utils/scheduler.js';
import {
  generateScheduleSuggestion,
  generateTaskBreakdown,
  parseNaturalLanguagePlan,
} from '../services/geminiService.js';

const router = express.Router();
router.use(requireAuth);

function resolveMinStartTime(targetDate, localDate, currentTime) {
  const today = localDate || getTodayDateString();
  if (targetDate > today) return null;
  if (targetDate < today) return '23:59';
  return isValidTimeFormat(currentTime) ? currentTime : getCurrentTimeString();
}

function computeGenuineStreakDays(allTasks, completionEvents, todayStr) {
  const activeDates = new Set();
  for (const t of allTasks) {
    if (t.status === 'completed' && t.completedAt) {
      activeDates.add(getTodayDateString(new Date(t.completedAt)));
    }
  }
  for (const ev of completionEvents) {
    if (ev.createdAt) {
      activeDates.add(getTodayDateString(new Date(ev.createdAt)));
    }
  }
  if (activeDates.size === 0) return 0;

  // Count consecutive days ending at todayStr (or yesterday if nothing completed today yet)
  const shiftDay = (dateStr, deltaDays) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    return getTodayDateString(dt);
  };

  let cursor = activeDates.has(todayStr) ? todayStr : shiftDay(todayStr, -1);
  if (!activeDates.has(cursor)) return 0;

  let streak = 0;
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

router.get('/', async (req, res, next) => {
  try {
    const localDate = req.query.localDate || getTodayDateString();
    const date = req.query.date || localDate;
    const currentTime = req.query.currentTime || getCurrentTimeString();
    const minStartTime = resolveMinStartTime(date, localDate, currentTime);

    const [allTasks, completionEvents] = await Promise.all([
      Task.find({ userId: req.user._id }).sort({
        status: 1,
        scheduledDate: 1,
        startTime: 1,
        createdAt: -1,
      }),
      UserFeedback.find({ userId: req.user._id, action: 'complete' })
        .select('createdAt')
        .lean(),
    ]);

    const scheduledForDate = allTasks.filter(
      (t) => t.scheduledDate === date && t.startTime && t.endTime
    );

    const freeSlots = computeFreeSlots(
      scheduledForDate,
      req.user.preferences?.dailyStartTime || '08:00',
      req.user.preferences?.dailyEndTime || '22:00',
      15,
      minStartTime
    );

    const completedCount = allTasks.filter((t) => t.status === 'completed').length;
    const carriedOverCount = allTasks.filter(
      (t) => t.status !== 'completed' && t.dueDate && t.dueDate < localDate
    ).length;
    const totalMinutesScheduled = scheduledForDate.reduce(
      (sum, t) => sum + (t.estimatedMinutes || 30),
      0
    );
    const genuineStreakDays = computeGenuineStreakDays(allTasks, completionEvents, localDate);

    res.json({
      date,
      currentTime,
      tasks: allTasks,
      freeSlots,
      stats: {
        totalTasks: allTasks.length,
        completedCount,
        pendingCount: allTasks.length - completedCount,
        carriedOverCount,
        scheduledTodayCount: scheduledForDate.length,
        totalMinutesScheduled,
        freeMinutesRemaining: freeSlots.reduce((sum, s) => sum + s.durationMinutes, 0),
        genuineStreakDays,
        completedActivitiesCount: (req.user.completedActivityIds || []).length,
        savedActivitiesCount: (req.user.savedActivityIds || []).length,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      title,
      notes,
      category,
      priority,
      estimatedMinutes,
      dueDate,
      scheduledDate,
      startTime,
      autoFindSlot,
      source,
      subtasks,
    } = req.body;

    if (!title || !String(title).trim()) {
      throw new AppError('Task title is required.', 400);
    }

    const duration = Math.max(5, Math.min(480, Number(estimatedMinutes) || 30));
    let finalScheduledDate = scheduledDate || null;
    let finalStartTime = startTime || null;
    let finalEndTime = null;

    if (finalScheduledDate && autoFindSlot && !finalStartTime) {
      const dayTasks = await Task.find({
        userId: req.user._id,
        scheduledDate: finalScheduledDate,
        startTime: { $ne: null },
      });
      const slot = findNextAvailableSlot(
        dayTasks,
        duration,
        req.user.preferences?.dailyStartTime || '08:00',
        req.user.preferences?.dailyEndTime || '22:00'
      );
      if (!slot) {
        throw new AppError(
          `No open ${duration}-minute slot left on ${finalScheduledDate}. Save it unscheduled or shorten the duration.`,
          409
        );
      }
      finalStartTime = slot.startTime;
      finalEndTime = slot.endTime;
    } else if (finalScheduledDate && finalStartTime) {
      if (!isValidTimeFormat(finalStartTime)) {
        throw new AppError('Start time must be in HH:mm format.', 400);
      }
      finalEndTime = computeEndTime(finalStartTime, duration);
      const dayTasks = await Task.find({
        userId: req.user._id,
        scheduledDate: finalScheduledDate,
        startTime: { $ne: null },
      });
      const conflicts = findConflicts(dayTasks, finalStartTime, finalEndTime);
      if (conflicts.length > 0) {
        throw new AppError(
          `Time slot ${finalStartTime}–${finalEndTime} overlaps with "${conflicts[0].title}" (${conflicts[0].startTime}–${conflicts[0].endTime}).`,
          409,
          { conflicts: conflicts.map((c) => ({ id: c._id, title: c.title, startTime: c.startTime, endTime: c.endTime })) }
        );
      }
    } else if (!finalScheduledDate) {
      finalStartTime = null;
      finalEndTime = null;
    }

    const task = await Task.create({
      userId: req.user._id,
      title: String(title).trim(),
      notes: notes ? String(notes).trim() : '',
      category: category || 'personal',
      priority: priority || 'medium',
      estimatedMinutes: duration,
      dueDate: dueDate || getTodayDateString(),
      scheduledDate: finalScheduledDate,
      startTime: finalStartTime,
      endTime: finalEndTime,
      source: source || 'manual',
      subtasks: Array.isArray(subtasks) ? subtasks : [],
    });

    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, userId: req.user._id });
    if (!task) {
      throw new AppError('Task not found.', 404);
    }

    const allowedFields = ['title', 'notes', 'category', 'priority', 'status', 'estimatedMinutes', 'dueDate', 'subtasks'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        task[field] = req.body[field];
      }
    }

    if (req.body.status === 'completed' && !task.completedAt) {
      task.completedAt = new Date();
    } else if (req.body.status && req.body.status !== 'completed') {
      task.completedAt = null;
    }

    const schedulingChanged =
      req.body.scheduledDate !== undefined ||
      req.body.startTime !== undefined ||
      (req.body.estimatedMinutes !== undefined && task.scheduledDate && task.startTime);

    if (schedulingChanged) {
      const nextDate = req.body.scheduledDate !== undefined ? req.body.scheduledDate : task.scheduledDate;
      const nextStart = req.body.startTime !== undefined ? req.body.startTime : task.startTime;

      if (!nextDate || !nextStart) {
        task.scheduledDate = null;
        task.startTime = null;
        task.endTime = null;
      } else {
        if (!isValidTimeFormat(nextStart)) {
          throw new AppError('Start time must be in HH:mm format.', 400);
        }
        const nextEnd = computeEndTime(nextStart, task.estimatedMinutes);
        const dayTasks = await Task.find({
          userId: req.user._id,
          scheduledDate: nextDate,
          startTime: { $ne: null },
        });
        const conflicts = findConflicts(dayTasks, nextStart, nextEnd, task._id);
        if (conflicts.length > 0) {
          throw new AppError(
            `Time slot ${nextStart}–${nextEnd} overlaps with "${conflicts[0].title}".`,
            409
          );
        }
        task.scheduledDate = nextDate;
        task.startTime = nextStart;
        task.endTime = nextEnd;
      }
    }

    await task.save();
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Task.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) {
      throw new AppError('Task not found.', 404);
    }
    res.json({ deletedId: req.params.id });
  } catch (err) {
    next(err);
  }
});

router.post('/ai-suggest', async (req, res, next) => {
  try {
    const localDate = req.body.localDate || getTodayDateString();
    const date = req.body.date || localDate;
    const currentTime = req.body.currentTime || getCurrentTimeString();
    const timezone = req.body.timezone || 'Local';
    const availableMinutes = req.body.availableMinutes ? Number(req.body.availableMinutes) : null;
    const minStartTime = resolveMinStartTime(date, localDate, currentTime);

    const allTasks = await Task.find({ userId: req.user._id, status: { $ne: 'completed' } });

    const scheduledTasks = allTasks.filter(
      (t) => t.scheduledDate === date && t.startTime && t.endTime
    );
    const unscheduledTasks = allTasks.filter((t) => !t.scheduledDate || !t.startTime);

    const freeSlots = computeFreeSlots(
      scheduledTasks,
      req.user.preferences?.dailyStartTime || '08:00',
      req.user.preferences?.dailyEndTime || '22:00',
      15,
      minStartTime,
      availableMinutes
    );

    const suggestion = await generateScheduleSuggestion({
      user: req.user,
      date,
      currentTime,
      timezone,
      availableMinutes,
      unscheduledTasks,
      scheduledTasks,
      freeSlots,
    });

    res.json({
      date,
      currentTime,
      freeSlots,
      ...suggestion,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Gemini-assisted natural-language planning endpoint.
 * Parses NL prompt -> deterministic future free-slot allocation -> returns previewable proposals.
 */
router.post('/nl-plan', async (req, res, next) => {
  try {
    const promptText = String(req.body.promptText || '').trim();
    if (!promptText) {
      throw new AppError('Please describe what you want to plan today.', 400);
    }

    const localDate = req.body.localDate || getTodayDateString();
    const date = req.body.date || localDate;
    const currentTime = req.body.currentTime || getCurrentTimeString();
    const timezone = req.body.timezone || 'Local';
    const explicitAvailable = req.body.availableMinutes ? Number(req.body.availableMinutes) : null;
    const minStartTime = resolveMinStartTime(date, localDate, currentTime);

    const scheduledTasks = await Task.find({
      userId: req.user._id,
      scheduledDate: date,
      startTime: { $ne: null },
    });

    const freeSlots = computeFreeSlots(
      scheduledTasks,
      req.user.preferences?.dailyStartTime || '08:00',
      req.user.preferences?.dailyEndTime || '22:00',
      15,
      minStartTime,
      explicitAvailable
    );

    const plan = await parseNaturalLanguagePlan({
      user: req.user,
      promptText,
      date,
      currentTime,
      timezone,
      availableMinutes: explicitAvailable,
      scheduledTasks,
      freeSlots,
      minStartTime,
    });

    res.json({
      date,
      currentTime,
      freeSlots: plan.effectiveFreeSlots || freeSlots,
      ...plan,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/apply-schedule', async (req, res, next) => {
  try {
    const { date, proposals } = req.body;
    const targetDate = date || getTodayDateString();

    if (!Array.isArray(proposals) || proposals.length === 0) {
      throw new AppError('Select at least one proposed time slot to apply.', 400);
    }

    const existingDayTasks = await Task.find({
      userId: req.user._id,
      scheduledDate: targetDate,
      startTime: { $ne: null },
    });

    const workingDayList = [...existingDayTasks];
    const updatedTasks = [];

    for (const proposal of proposals) {
      if (!isValidTimeFormat(proposal.startTime)) {
        throw new AppError(`Invalid start time for "${proposal.title || proposal.taskId}".`, 400);
      }

      if (proposal.isNewTask) {
        const duration = Math.max(15, Math.min(240, Number(proposal.estimatedMinutes) || 30));
        const endTime = proposal.endTime || computeEndTime(proposal.startTime, duration);
        const conflicts = findConflicts(workingDayList, proposal.startTime, endTime);
        if (conflicts.length > 0) {
          throw new AppError(
            `Cannot place "${proposal.title}" at ${proposal.startTime}–${endTime}: conflicts with "${conflicts[0].title}".`,
            409
          );
        }

        const created = await Task.create({
          userId: req.user._id,
          title: String(proposal.title || 'Planned Block').trim().slice(0, 140),
          notes: proposal.notes || '',
          category: TASK_CATEGORIES.includes(proposal.category) ? proposal.category : 'personal',
          priority: ['low', 'medium', 'high'].includes(proposal.priority) ? proposal.priority : 'medium',
          estimatedMinutes: duration,
          dueDate: targetDate,
          scheduledDate: targetDate,
          startTime: proposal.startTime,
          endTime,
          source: 'ai_suggested',
        });
        workingDayList.push(created);
        updatedTasks.push(created);
      } else {
        const task = await Task.findOne({ _id: proposal.taskId, userId: req.user._id });
        if (!task) continue;
        const endTime = proposal.endTime || computeEndTime(proposal.startTime, task.estimatedMinutes);
        const conflicts = findConflicts(workingDayList, proposal.startTime, endTime, task._id);
        if (conflicts.length > 0) {
          throw new AppError(
            `Cannot place "${task.title}" at ${proposal.startTime}–${endTime}: conflicts with "${conflicts[0].title}".`,
            409
          );
        }

        task.scheduledDate = targetDate;
        task.startTime = proposal.startTime;
        task.endTime = endTime;
        await task.save();
        workingDayList.push(task);
        updatedTasks.push(task);
      }
    }

    res.json({ updatedCount: updatedTasks.length, updatedTasks });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/breakdown', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, userId: req.user._id });
    if (!task) {
      throw new AppError('Task not found.', 404);
    }

    const result = await generateTaskBreakdown({
      title: task.title,
      notes: task.notes,
      estimatedMinutes: task.estimatedMinutes,
      category: task.category,
    });

    if (req.body.saveToTask !== false) {
      task.subtasks = result.subtasks.map((title) => ({ title, done: false }));
      await task.save();
    }

    res.json({
      task,
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
