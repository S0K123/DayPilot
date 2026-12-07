import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicPlan,
  computeEndTime,
  computeFreeSlots,
  findConflicts,
  findNextAvailableSlot,
  roundUpTimeToGrid,
} from '../src/utils/scheduler.js';
import { classifyGeminiError } from '../src/services/geminiService.js';

test('computeEndTime computes accurate HH:mm end times', () => {
  assert.equal(computeEndTime('09:15', 45), '10:00');
  assert.equal(computeEndTime('14:30', 90), '16:00');
});

test('findConflicts detects overlapping intervals and ignores adjacent blocks', () => {
  const existing = [
    { _id: '1', title: 'Lab', startTime: '09:00', endTime: '10:00' },
    { _id: '2', title: 'Lunch', startTime: '12:00', endTime: '12:45' },
  ];

  // Adjacent at 10:00 should not conflict
  assert.equal(findConflicts(existing, '10:00', '11:00').length, 0);
  // Overlap at 09:30-10:30 conflicts with Lab
  assert.equal(findConflicts(existing, '09:30', '10:30').length, 1);
  // Excluding task '1' allows updating it in place
  assert.equal(findConflicts(existing, '09:00', '10:00', '1').length, 0);
});

test('computeFreeSlots returns accurate open windows', () => {
  const scheduled = [
    { startTime: '09:00', endTime: '10:00' },
    { startTime: '12:00', endTime: '13:00' },
  ];
  const slots = computeFreeSlots(scheduled, '08:00', '15:00', 15);
  assert.deepEqual(slots, [
    { startTime: '08:00', endTime: '09:00', durationMinutes: 60 },
    { startTime: '10:00', endTime: '12:00', durationMinutes: 120 },
    { startTime: '13:00', endTime: '15:00', durationMinutes: 120 },
  ]);
});

test('buildDeterministicPlan prioritizes high-priority tasks without overlaps', () => {
  const freeSlots = [
    { startTime: '10:00', endTime: '11:30', durationMinutes: 90 },
    { startTime: '14:00', endTime: '15:00', durationMinutes: 60 },
  ];
  const tasks = [
    { _id: 'low1', title: 'Watch film', category: 'entertainment', priority: 'low', estimatedMinutes: 30 },
    { _id: 'high1', title: 'Pitch slides', category: 'creativity', priority: 'high', estimatedMinutes: 45 },
  ];

  const { proposals, unplacedTaskIds } = buildDeterministicPlan(tasks, freeSlots);
  assert.equal(unplacedTaskIds.length, 0);
  assert.equal(proposals[0].taskId, 'high1');
  assert.equal(proposals[0].startTime, '10:00');
  assert.equal(proposals[0].endTime, '10:45');
  assert.equal(proposals[1].taskId, 'low1');
  assert.equal(proposals[1].startTime, '10:50'); // includes 5-min breather buffer
});

test('findNextAvailableSlot returns first matching slot or null', () => {
  const scheduled = [{ startTime: '08:00', endTime: '10:00' }];
  const slot = findNextAvailableSlot(scheduled, 45, '08:00', '12:00');
  assert.deepEqual(slot, { startTime: '10:00', endTime: '10:45' });
});

test('simulated currentTime excludes past slots and caps 6 PM + 2h window to 18:00-20:00', () => {
  assert.equal(roundUpTimeToGrid('14:32', 5), '14:35');
  const scheduled = [{ startTime: '10:00', endTime: '11:00' }];
  // Simulated 6:00 PM (18:00) with 2 hours (120m) available
  const slots = computeFreeSlots(scheduled, '08:00', '22:00', 15, '18:00', 120);
  assert.deepEqual(slots, [{ startTime: '18:00', endTime: '20:00', durationMinutes: 120 }]);

  // Simulated 10:33 AM skips passed morning window and starts at 11:00 after existing block
  const midDaySlots = computeFreeSlots(scheduled, '08:00', '14:00', 15, '10:33');
  assert.deepEqual(midDaySlots, [{ startTime: '11:00', endTime: '14:00', durationMinutes: 180 }]);
});

test('classifyGeminiError detects 429 rate-limit / quota exceeded gracefully', () => {
  const quotaErr = classifyGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED quota exceeded' });
  assert.equal(quotaErr.isQuotaError, true);
  assert.match(quotaErr.userMessage, /rate limit|quota/i);

  const genericErr = classifyGeminiError(new Error('Network reset'));
  assert.equal(genericErr.isQuotaError, false);
});
