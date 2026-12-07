import express from 'express';
import { Activity } from '../models/Activity.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { category, type, maxDuration } = req.query;
    const filter = {
      $or: [{ isAiGenerated: false }, { createdForUserId: req.user._id }],
    };
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (type && type !== 'all') {
      filter.type = type;
    }
    if (maxDuration) {
      filter.durationMinutes = { $lte: Number(maxDuration) };
    }

    const activities = await Activity.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ activities });
  } catch (err) {
    next(err);
  }
});

export default router;
