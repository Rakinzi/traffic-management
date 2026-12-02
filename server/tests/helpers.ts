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

import argon2 from 'argon2';
import request from 'supertest';
import type { Express } from 'express';
import { User } from '../src/models/user.js';

let counter = 0;

export async function makeUser(
  role: 'driver' | 'admin',
  overrides: Record<string, unknown> = {},
) {
  counter += 1;
  const password = 'Passw0rd!x';
  const user = await User.create({
    name: `${role} ${counter}`,
    username: `${role}${counter}`,
    passwordHash: await argon2.hash(password),
    role,
    isActive: true,
    mustChangePassword: false,
    ...overrides,
  });
  return { user, password };
}

export async function agentWithLogin(app: Express, role: 'driver' | 'admin') {
  const { user, password } = await makeUser(role);
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ username: user.username, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user, password };
}
