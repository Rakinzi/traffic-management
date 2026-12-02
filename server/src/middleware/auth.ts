import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/user.js';

export const SESSION_COOKIE = 'fleet_session';
const SESSION_HOURS = 8;

export interface SessionUser {
  id: string;
  role: 'driver' | 'admin';
  mustChangePassword: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

export function signSession(userId: string, tokenVersion: number): string {
  return jwt.sign({ tv: tokenVersion }, config.jwtSecret, { subject: userId, expiresIn: `${SESSION_HOURS}h` });
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.cookieSecure,
  maxAge: SESSION_HOURS * 3600 * 1000,
  path: '/',
};

/**
 * Runs on every /api request. Resolves the session cookie against the database
 * (so deactivation takes effect immediately) and blocks users who must change
 * their password from everything except /api/auth/*.
 */
export const attachUser: RequestHandler = async (req, res, next) => {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return next();
    let sub: string | undefined;
    let tv = 0;
    try {
      const payload = jwt.verify(token, config.jwtSecret) as jwt.JwtPayload;
      sub = payload.sub;
      tv = typeof payload.tv === 'number' ? payload.tv : 0;
    } catch {
      return next();
    }
    const user = sub ? await User.findById(sub).select('role isActive mustChangePassword tokenVersion') : null;
    if (!user || !user.isActive || user.tokenVersion !== tv) return next();
    req.user = { id: String(user._id), role: user.role, mustChangePassword: user.mustChangePassword };
    if (user.mustChangePassword && !req.path.startsWith('/auth/')) {
      return void res
        .status(403)
        .json({ error: 'Password change required', code: 'PASSWORD_CHANGE_REQUIRED' });
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.user) return void res.status(401).json({ error: 'Not signed in' });
  next();
};

export function requireRole(role: 'driver' | 'admin'): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return void res.status(401).json({ error: 'Not signed in' });
    if (req.user.role !== role) return void res.status(403).json({ error: 'Forbidden' });
    next();
  };
}
