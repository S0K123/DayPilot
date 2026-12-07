import bcrypt from 'bcryptjs';
import { Activity } from '../models/Activity.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { CURATED_ACTIVITIES } from '../data/activitiesDataset.js';
import { getTodayDateString } from '../utils/scheduler.js';
import { computeInitialWeights } from '../utils/preferenceWeights.js';

export { CURATED_ACTIVITIES };

export async function seedCatalogIfEmpty() {
  const existingCount = await Activity.countDocuments({ isAiGenerated: false });
  if (existingCount < CURATED_ACTIVITIES.length) {
    for (const act of CURATED_ACTIVITIES) {
      await Activity.findOneAndUpdate(
        { activityCode: act.activityCode },
        { ...act, isAiGenerated: false, createdForUserId: null },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
    console.log(`[Seed] Catalog ready with ${CURATED_ACTIVITIES.length} curated activities.`);
  }
}

/**
 * Provides an optional pre-populated Starter Profile for quick walkthroughs
 * without fake identities, fabricated completion streaks, or simulated feedback.
 * Never overwrites existing user data.
 */
export async function ensureDemoUser() {
  const starterEmail = 'starter@daypilot.app';
  let user = await User.findOne({ email: starterEmail });

  const starterInterests = ['AI', 'Technology', 'Programming', 'Creativity', 'Fitness'];
  const starterCategories = ['technology', 'ai', 'programming', 'creativity', 'fitness'];

  if (!user) {
    const passwordHash = await bcrypt.hash('daypilot-starter', 10);
    const { categoryWeights, tagWeights } = computeInitialWeights({
      selectedCategories: starterCategories,
      interests: starterInterests,
    });

    user = await User.create({
      name: 'Starter User',
      email: starterEmail,
      passwordHash,
      age: 20,
      persona: 'student',
      isDemo: true,
      onboardingCompleted: true,
      preferences: {
        interests: starterInterests,
        categories: starterCategories,
        learningPreferences: ['Hands-on Projects', 'Interactive Challenges'],
        availableFreeTimeMinutes: 90,
        preferredActivityDuration: 30,
        dailyStartTime: '08:00',
        dailyEndTime: '22:00',
        focusStyle: 'balanced',
        goals: [
          'Organise daily tasks and priorities',
          'Discover meaningful short activities for free time',
        ],
      },
      categoryWeights,
      tagWeights,
      streakDays: 0,
      lastActiveDate: getTodayDateString(),
    });
    await user.syncPreferencesCollection();
  } else {
    if (!user.onboardingCompleted) {
      user.onboardingCompleted = true;
      await user.save();
    }
    await user.syncPreferencesCollection();
  }

  const today = getTodayDateString();
  const taskCount = await Task.countDocuments({ userId: user._id });

  if (taskCount === 0) {
    // Only seed uncompleted starter examples so completion/streak stats remain 100% genuine
    await Task.insertMany([
      {
        userId: user._id,
        title: 'Review today’s coursework & deadlines',
        notes: 'Starter example — mark complete, edit, or schedule into an open slot.',
        category: 'academic',
        priority: 'high',
        status: 'todo',
        estimatedMinutes: 45,
        dueDate: today,
        source: 'starter',
      },
      {
        userId: user._id,
        title: 'Build a personal project milestone',
        notes: 'Starter example — try clicking AI Breakdown to split into subtasks.',
        category: 'programming',
        priority: 'high',
        status: 'todo',
        estimatedMinutes: 60,
        dueDate: today,
        source: 'starter',
      },
      {
        userId: user._id,
        title: 'Short mobility or outdoor break',
        notes: 'Starter example — use Suggest Schedule or Plan with Gemini to place this.',
        category: 'fitness',
        priority: 'medium',
        status: 'todo',
        estimatedMinutes: 20,
        dueDate: today,
        source: 'starter',
      },
    ]);
  }

  return user;
}
