import dotenv from 'dotenv';
dotenv.config();

import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ensureDemoUser, seedCatalogIfEmpty } from '../services/seedService.js';

async function runSeed() {
  try {
    await connectDatabase();
    await seedCatalogIfEmpty();
    const demoUser = await ensureDemoUser();
    console.log(`[Seed] Ready! Demo user: ${demoUser.email}`);
  } finally {
    await disconnectDatabase();
  }
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
