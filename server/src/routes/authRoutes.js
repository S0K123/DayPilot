import express from 'express';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { ensureDemoUser } from '../services/seedService.js';
import { getAiStatus } from '../services/geminiService.js';
import { getDatabaseMode } from '../config/db.js';
import { provisionNewUser } from '../services/userProvisioning.js';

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
      const message =
        existing.googleId && !existing.passwordHash
          ? 'An account with this email already exists. Please sign in with Google.'
          : 'An account with this email already exists.';
      throw new AppError(message, 409);
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await provisionNewUser({
      name,
      email: normalizedEmail,
      passwordHash,
      age,
      persona,
      categories,
      interests,
    });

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

    if (!user.passwordHash) {
      throw new AppError('This account uses Google Sign-In. Please continue with Google.', 401);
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

router.post('/google', async (req, res, next) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new AppError('Google Sign-In is not configured on the server.', 501);
    }

    const { credential } = req.body;
    if (!credential) {
      throw new AppError('Missing Google credential.', 400);
    }

    const client = new OAuth2Client(clientId);
    let payload;
    try {
      const ticket = await client.verifyIdToken({ idToken: String(credential), audience: clientId });
      payload = ticket.getPayload();
    } catch {
      throw new AppError('Google sign-in could not be verified. Please try again.', 401);
    }

    const email = String(payload?.email || '').toLowerCase().trim();
    if (!email || !payload?.email_verified) {
      throw new AppError('Your Google account email is not verified.', 401);
    }

    let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });
    if (user) {
      // Link the Google identity to an existing email/password account on first Google sign-in.
      if (!user.googleId) {
        user.googleId = payload.sub;
        await user.save();
      }
    } else {
      user = await provisionNewUser({
        name: payload.name || email.split('@')[0],
        email,
        googleId: payload.sub,
        persona: 'student',
      });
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
