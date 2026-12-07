import mongoose from 'mongoose';

let memoryServer = null;
let dbMode = 'unconnected';

/**
 * Connects to MongoDB via MONGODB_URI.
 * If connection fails and ALLOW_IN_MEMORY_FALLBACK === 'true', starts an in-memory MongoDB server.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/daypilot';
  const allowFallback = process.env.ALLOW_IN_MEMORY_FALLBACK === 'true';

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
    });
    dbMode = uri.includes('mongodb+srv') ? 'atlas' : 'mongodb';
    console.log(`[DB] Connected to ${dbMode} (${uri.replace(/\/\/.*@/, '//***@')})`);
    return { mode: dbMode };
  } catch (err) {
    if (!allowFallback) {
      throw err;
    }

    console.warn(`[DB] Primary MongoDB unavailable (${err.message}). Attempting in-memory MongoDB fallback...`);
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    dbMode = 'in-memory';
    console.log(`[DB] Connected to in-memory MongoDB fallback at ${memUri}`);
    return { mode: dbMode };
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function getDatabaseMode() {
  return dbMode;
}
