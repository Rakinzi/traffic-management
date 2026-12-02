import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { connectDb } from '../src/db.js';

// Uses the local mongod with a throwaway database per test file.
export function setupTestDb(): void {
  const dbName = `fleet_test_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  beforeAll(async () => {
    await connectDb(`mongodb://127.0.0.1:27017/${dbName}`);
  });
  afterEach(async () => {
    const cols = await mongoose.connection.db!.collections();
    await Promise.all(cols.map((c) => c.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}
