import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import discoverRoutes from './routes/discoverRoutes.js';
import exploreRoutes from './routes/exploreRoutes.js';
import preferenceRoutes from './routes/preferenceRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { getAiStatus } from './services/geminiService.js';
import { getMlEngineStatus } from './services/mlService.js';
import { getDatabaseMode } from './config/db.js';

function parseAllowedOrigins() {
  const raw = process.env.CLIENT_URL || 'http://localhost:5180';
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function createApp() {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'daypilot-api',
      health: '/api/health',
    });
  });

  app.get('/api/health', async (_req, res) => {
    const mlEngine = await getMlEngineStatus();
    res.json({
      status: 'ok',
      service: 'daypilot-api',
      databaseMode: getDatabaseMode(),
      ai: getAiStatus(),
      mlEngine,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/activities', activityRoutes);
  app.use('/api/discover', discoverRoutes);
  app.use('/api/recommendations', discoverRoutes);
  app.use('/api/explore', exploreRoutes);
  app.use('/api/preferences', preferenceRoutes);
  app.use('/api/profile', preferenceRoutes);
  app.use('/api/feedback', preferenceRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
