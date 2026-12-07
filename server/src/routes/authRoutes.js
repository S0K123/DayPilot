import express from 'express';
import bcrypt from 'bcryptjs';
import { User, VALID_CATEGORIES } from '../models/User.js';
import { Task } from '../models/Task.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { ensureDemoUser } from '../services/seedService.js';
import { getAiStatus } from '../services/geminiService.js';
import { getDatabaseMode } from '../config/db.js';
import { getTodayDateString } from '../utils/scheduler.js';
import { computeInitialWeights } from '../utils/preferenceWeights.js';

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, age, persona, interests, categories } = req.body;
    if (!name || !email || !password) {
      throw new AppError('Name, email, and password are required.', 400);
    }
    if (String(password).length < 6) {
      throw new AppError('Password must be at least 6 characters.', 400);
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new AppError('Please enter a valid email address.', 400);
    }
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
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
      email: normalizedEmail,
      passwordHash,
      age: Number(age) || 20,
      persona: persona || 'student',
      isDemo: false,
      onboardingCompleted: false,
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

    const token = signToken(user._id);
    res.status(201).json({
      token,
      user: user.toSafeJSON(),
      aiStatus: getAiStatus(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      throw new AppError('Email and password are required.', 400);
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      throw new AppError('Invalid email or password.', 401);
    }

    const match = await bcrypt.compare(String(password), user.passwordHash);
    if (!match) {
      throw new AppError('Invalid email or password.', 401);
    }

    const token = signToken(user._id);
    res.json({
      token,
      user: user.toSafeJSON(),
      aiStatus: getAiStatus(),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/demo', async (_req, res, next) => {
  try {
    const starterUser = await ensureDemoUser();
    const token = signToken(starterUser._id);
    res.json({
      token,
      user: starterUser.toSafeJSON(),
      aiStatus: getAiStatus(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({
    user: req.user.toSafeJSON(),
    aiStatus: getAiStatus(),
    databaseMode: getDatabaseMode(),
  });
});

export default router;
