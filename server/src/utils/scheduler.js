/**
 * Deterministic, predictable, time-aware scheduling utilities for DAYPILOT.
 * Operates on local YYYY-MM-DD dates and HH:mm minutes since 00:00.
 */

export function getTodayDateString(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentTimeString(now = new Date()) {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function isValidTimeFormat(timeStr) {
  if (typeof timeStr !== 'string') return false;
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr);
  if (!match) return false;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function timeToMinutes(timeStr) {
  if (!isValidTimeFormat(timeStr)) {
    throw new Error(`Invalid time format "${timeStr}". Expected HH:mm.`);
  }
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Rounds an HH:mm time up to the next step-minute grid (default 5m) so
 * newly scheduled blocks never start in the past.
 */
export function roundUpTimeToGrid(timeStr, stepMinutes = 5) {
  const mins = timeToMinutes(timeStr);
  const rounded = Math.ceil(mins / stepMinutes) * stepMinutes;
  return minutesToTime(rounded);
}

export function computeEndTime(startTime, durationMinutes) {
  const startMins = timeToMinutes(startTime);
  const duration = Math.max(5, Math.min(480, Number(durationMinutes) || 30));
  const endMins = startMins + duration;
  if (endMins > 23 * 60 + 59) {
    throw new Error('Scheduled block extends past 23:59. Choose an earlier start time or shorter duration.');
  }
  return minutesToTime(endMins);
}

/**
 * Finds scheduled tasks that overlap with [startTime, endTime).
 */
export function findConflicts(tasks, startTime, endTime, excludeTaskId = null) {
  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);
  if (newEnd <= newStart) {
    throw new Error('End time must be after start time.');
  }

  return tasks.filter((task) => {
    if (excludeTaskId && String(task._id || task.id) === String(excludeTaskId)) {
      return false;
    }
    if (!task.startTime || !task.endTime) return false;
    const tStart = timeToMinutes(task.startTime);
    const tEnd = timeToMinutes(task.endTime);
    return newStart < tEnd && newEnd > tStart;
  });
}

/**
 * Computes conflict-free open intervals within [effectiveStart, effectiveEnd].
 * - If minStartTime is given (e.g. current local time on today's date), slots before it are excluded.
 * - If maxWindowMinutes is given (e.g. 120 mins available from current time), endBound is capped accordingly.
 */
export function computeFreeSlots(
  scheduledTasks,
  windowStart = '08:00',
  windowEnd = '22:00',
  minGapMinutes = 15,
  minStartTime = null,
  maxWindowMinutes = null
) {
  let startBound = timeToMinutes(windowStart);
  let endBound = timeToMinutes(windowEnd);

  if (minStartTime && isValidTimeFormat(minStartTime)) {
    const roundedNow = timeToMinutes(roundUpTimeToGrid(minStartTime, 5));
    startBound = Math.max(startBound, roundedNow);
  }

  if (maxWindowMinutes && Number(maxWindowMinutes) > 0) {
    endBound = Math.min(endBound, startBound + Number(maxWindowMinutes));
  }

  if (endBound <= startBound) {
    return [];
  }

  const busyIntervals = scheduledTasks
    .filter((t) => isValidTimeFormat(t.startTime) && isValidTimeFormat(t.endTime))
    .map((t) => ({
      start: timeToMinutes(t.startTime),
      end: timeToMinutes(t.endTime),
    }))
    .filter((interval) => interval.end > startBound && interval.start < endBound)
    .sort((a, b) => a.start - b.start);

  const merged = [];
  for (const interval of busyIntervals) {
    const clipped = {
      start: Math.max(startBound, interval.start),
      end: Math.min(endBound, interval.end),
    };
    if (merged.length === 0 || clipped.start > merged[merged.length - 1].end) {
      merged.push(clipped);
    } else {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, clipped.end);
    }
  }

  const freeSlots = [];
  let cursor = startBound;

  for (const busy of merged) {
    if (busy.start - cursor >= minGapMinutes) {
      freeSlots.push({
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(busy.start),
        durationMinutes: busy.start - cursor,
      });
    }
    cursor = Math.max(cursor, busy.end);
  }

  if (endBound - cursor >= minGapMinutes) {
    freeSlots.push({
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(endBound),
      durationMinutes: endBound - cursor,
    });
  }

  return freeSlots;
}

const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };

/**
 * Deterministically assigns unscheduled tasks into available future free slots.
 */
export function buildDeterministicPlan(unscheduledTasks, freeSlots, bufferMinutes = 5) {
  const sortedTasks = [...unscheduledTasks].sort((a, b) => {
    const pDiff = (PRIORITY_RANK[b.priority] || 2) - (PRIORITY_RANK[a.priority] || 2);
    if (pDiff !== 0) return pDiff;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    return (a.estimatedMinutes || 30) - (b.estimatedMinutes || 30);
  });

  const mutableSlots = freeSlots.map((slot) => ({
    start: timeToMinutes(slot.startTime),
    end: timeToMinutes(slot.endTime),
  }));

  const proposals = [];
  const unplacedTaskIds = [];

  for (const task of sortedTasks) {
    const duration = Math.max(15, Math.min(240, Number(task.estimatedMinutes) || 30));
    let placed = false;

    for (const slot of mutableSlots) {
      if (slot.end - slot.start >= duration) {
        const startTime = minutesToTime(slot.start);
        const endTime = minutesToTime(slot.start + duration);
        proposals.push({
          taskId: String(task._id || task.id),
          title: task.title,
          category: task.category,
          priority: task.priority,
          estimatedMinutes: duration,
          startTime,
          endTime,
          reason:
            task.priority === 'high'
              ? 'High-priority task placed in earliest open window.'
              : task.dueDate
              ? `Scheduled ahead of deadline (${task.dueDate}).`
              : 'Fits cleanly inside your open time block.',
        });
        slot.start = Math.min(slot.end, slot.start + duration + bufferMinutes);
        placed = true;
        break;
      }
    }

    if (!placed) {
      unplacedTaskIds.push(String(task._id || task.id));
    }
  }

  return { proposals, unplacedTaskIds };
}

/**
 * Finds the first open slot that fits a requested duration, respecting minStartTime.
 */
export function findNextAvailableSlot(
  scheduledTasks,
  durationMinutes,
  windowStart = '08:00',
  windowEnd = '22:00',
  minStartTime = null
) {
  const slots = computeFreeSlots(
    scheduledTasks,
    windowStart,
    windowEnd,
    durationMinutes,
    minStartTime
  );
  if (slots.length === 0) return null;
  const first = slots[0];
  return {
    startTime: first.startTime,
    endTime: computeEndTime(first.startTime, durationMinutes),
  };
}
