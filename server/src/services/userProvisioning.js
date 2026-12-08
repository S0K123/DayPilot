import { User, VALID_CATEGORIES } from '../models/User.js';
import { Task } from '../models/Task.js';
import { getTodayDateString } from '../utils/scheduler.js';
import { computeInitialWeights } from '../utils/preferenceWeights.js';

/**
 * Creates a brand-new user, seeds personalisation weights, syncs the
 * UserPreferences collection, and adds optional starter tasks.
 *
 * Shared by the email/password register route and the Google Sign-In route so
 * both account types start from an identical, working workspace.
 *
 * @param {object} input
 * @param {string} input.name
 * @param {string} input.email  Already-normalised (lowercase, trimmed) email.
 * @param {string|null} [input.passwordHash]  null for Google-only accounts.
 * @param {string} [input.googleId]  Google subject id (omitted for password accounts).
 * @param {number} [input.age]
 * @param {string} [input.persona]
 * @param {string[]} [input.categories]
 * @param {string[]} [input.interests]
 * @param {boolean} [input.onboardingCompleted]
 * @returns {Promise<import('mongoose').Document>}
 */
export async function provisionNewUser({
  name,
  email,
  passwordHash = null,
  googleId,
  age = 20,
  persona = 'student',
  categories = [],
  interests = [],
  onboardingCompleted = false,
}) {
  const selectedCategories = Array.isArray(categories)
    ? categories.filter((c) => VALID_CATEGORIES.includes(c))
    : [];
  const selectedInterests = Array.isArray(interests)
    ? interests.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const { categoryWeights, tagWeights } = computeInitialWeights({
    selectedCategories,
    interests: selectedInterests,
  });

  const user = await User.create({
    name: String(name).trim(),
    email,
    passwordHash,
    googleId,
    age: Number(age) || 20,
    persona: persona || 'student',
    isDemo: false,
    onboardingCompleted,
    preferences: {
      interests: selectedInterests,
      categories: selectedCategories,
      learningPreferences: ['Hands-on Projects'],
      availableFreeTimeMinutes: 60,
      preferredActivityDuration: 30,
      dailyStartTime: '08:00',
      dailyEndTime: '22:00',
      focusStyle: 'balanced',
      goals: [],
    },
    categoryWeights,
    tagWeights,
    streakDays: 0,
    lastActiveDate: getTodayDateString(),
  });

  await user.syncPreferencesCollection();

  // Helpful optional starter tasks (marked source: 'starter', todo) so new users can test PLAN immediately
  const today = getTodayDateString();
  await Task.insertMany([
    {
      userId: user._id,
      title: 'Outline your top priority for today',
      notes: 'Starter example task — edit, schedule, or delete anytime.',
      category: 'personal',
      priority: 'medium',
      status: 'todo',
      estimatedMinutes: 20,
      dueDate: today,
      source: 'starter',
    },
    {
      userId: user._id,
      title: 'Try a 30-minute DISCOVER activity',
      notes: 'Starter example — pick a recommended activity that matches your open time.',
      category: selectedCategories[0] || 'learning',
      priority: 'low',
      status: 'todo',
      estimatedMinutes: 30,
      dueDate: today,
      source: 'starter',
    },
  ]);

  return user;
}
