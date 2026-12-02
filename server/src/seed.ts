import argon2 from 'argon2';
import { config } from './config.js';
import { User } from './models/user.js';

/** Creates the first admin from env if no admin exists yet. */
export async function seedAdmin(): Promise<boolean> {
  if (await User.exists({ role: 'admin' })) return false;
  await User.create({
    name: config.adminSeed.name,
    username: config.adminSeed.username,
    passwordHash: await argon2.hash(config.adminSeed.password),
    role: 'admin',
    isActive: true,
    mustChangePassword: true,
  });
  return true;
}
