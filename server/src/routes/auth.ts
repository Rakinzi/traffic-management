import argon2 from 'argon2';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { requireAuth, SESSION_COOKIE, sessionCookieOptions, signSession } from '../middleware/auth.js';
import { User } from '../models/user.js';

const GENERIC_LOGIN_ERROR = { error: 'Invalid username or password' };
// Verified against when the user does not exist, so timing doesn't reveal valid usernames.
const dummyHash = await argon2.hash('dummy-password-for-timing');

const loginSchema = z.object({ username: z.string().min(1).max(200), password: z.string().min(1).max(200) });
const changeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

export function authRouter(): Router {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts, try again shortly' },
  });

  // Same budget per account, whatever IP the attempts come from.
  const accountLimiter = rateLimit({
    windowMs: 60_000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `acct:${String(req.body?.username ?? '').trim().toLowerCase().slice(0, 200)}`,
    validate: { keyGeneratorIpFallback: false },
    message: { error: 'Too many attempts, try again shortly' },
  });

  router.post('/login', loginLimiter, accountLimiter, async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return void res.status(401).json(GENERIC_LOGIN_ERROR);
    const id = parsed.data.username.trim().toLowerCase();
    const user = await User.findOne({ $or: [{ username: id }, { email: id }] });
    const ok = await argon2.verify(user?.passwordHash ?? dummyHash, parsed.data.password).catch(() => false);
    if (!user || !ok || !user.isActive) return void res.status(401).json(GENERIC_LOGIN_ERROR);
    res.cookie(SESSION_COOKIE, signSession(String(user._id), user.tokenVersion), sessionCookieOptions);
    res.json(publicUser(user));
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions, maxAge: undefined });
    res.json({ ok: true });
  });

  router.get('/me', requireAuth, async (req, res) => {
    const user = await User.findById(req.user!.id);
    res.json(publicUser(user!));
  });

  router.post('/change-password', requireAuth, async (req, res) => {
    const parsed = changeSchema.safeParse(req.body);
    if (!parsed.success) return void res.status(422).json({ error: 'New password must be at least 8 characters' });
    const user = await User.findById(req.user!.id);
    const ok = await argon2.verify(user!.passwordHash, parsed.data.currentPassword).catch(() => false);
    if (!ok) return void res.status(401).json({ error: 'Current password is incorrect' });
    user!.passwordHash = await argon2.hash(parsed.data.newPassword);
    user!.mustChangePassword = false;
    user!.tokenVersion += 1;
    await user!.save();
    res.cookie(SESSION_COOKIE, signSession(String(user!._id), user!.tokenVersion), sessionCookieOptions);
    res.json({ ok: true });
  });

  return router;
}

function publicUser(user: InstanceType<typeof User>) {
  return {
    id: String(user._id),
    name: user.name,
    username: user.username,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  };
}
