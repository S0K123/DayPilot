import dotenv from 'dotenv';
dotenv.config();

import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { ensureDemoUser, seedCatalogIfEmpty } from './services/seedService.js';
import { getAiStatus } from './services/geminiService.js';

const PORT = Number(process.env.PORT) || 5050;

async function start() {
  await connectDatabase();
  await seedCatalogIfEmpty();
  await ensureDemoUser();

  const app = createApp();
  app.listen(PORT, () => {
    const ai = getAiStatus();
    console.log(`[Server] DAYPILOT API listening on http://localhost:${PORT}`);
    console.log(`[AI] Mode: ${ai.mode} (model: ${ai.model})`);
  });
}

start().catch((err) => {
  console.error('[Startup Error]', err);
  process.exit(1);
});
