import type { Request, Response, NextFunction } from 'express';

/**
 * Redis-backed failed login attempt tracker with progressive lockout.
 * Falls back to in-memory Map when REDIS_URL is not set (single-instance dev).
 */

const useRedis = !!process.env.REDIS_URL;
const failedAttempts = new Map<string, { count: number; lockedUntil: number | null }>();

const LOCKOUT_THRESHOLDS = [
  { count: 20, duration: 3600000 },   // 1hr
  { count: 15, duration: 900000 },    // 15min
  { count: 10, duration: 300000 },    // 5min
  { count: 5,  duration: 60000 },     // 1min
];

function getKey(ip: string): string {
  return `login-limiter:${ip}`;
}

export async function loginAttemptLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';

  if (useRedis) {
    try {
      // @ts-ignore — redis is an optional dependency
      const { createClient } = await import('redis');
      const client = createClient({ url: process.env.REDIS_URL! });
      await client.connect();
      try {
        const data = await client.get(getKey(ip));
        if (data) {
          const entry = JSON.parse(data);
          if (entry.lockedUntil && Date.now() < entry.lockedUntil) {
            const remaining = Math.ceil((entry.lockedUntil - Date.now()) / 1000);
            await client.disconnect();
            return res.status(429).json({ error: `Account temporarily locked. Try again in ${remaining}s` });
          }
          if (entry.lockedUntil && Date.now() >= entry.lockedUntil) {
            await client.del(getKey(ip));
          }
        }
      } finally {
        await client.disconnect().catch(() => {});
      }
    } catch {
      // Redis error — fall through to in-memory
    }
    next();
    return;
  }

  // In-memory fallback
  const entry = failedAttempts.get(ip);
  if (entry && entry.lockedUntil && Date.now() < entry.lockedUntil) {
    const remaining = Math.ceil((entry.lockedUntil - Date.now()) / 1000);
    return res.status(429).json({ error: `Account temporarily locked. Try again in ${remaining}s` });
  }
  if (entry && entry.lockedUntil && Date.now() >= entry.lockedUntil) {
    failedAttempts.delete(ip);
  }
  next();
}

export async function recordFailedLogin(ip: string) {
  if (useRedis) {
    try {
      // @ts-ignore — redis is an optional dependency
      const { createClient } = await import('redis');
      const client = createClient({ url: process.env.REDIS_URL! });
      await client.connect();
      try {
        const key = getKey(ip);
        const existing = await client.get(key);
        const entry = existing ? JSON.parse(existing) : { count: 0, lockedUntil: null };
        entry.count++;

        for (const threshold of LOCKOUT_THRESHOLDS) {
          if (entry.count >= threshold.count) {
            entry.lockedUntil = Date.now() + threshold.duration;
            break;
          }
        }

        await client.set(key, JSON.stringify(entry), { EX: 3600 });
      } finally {
        await client.disconnect().catch(() => {});
      }
      return;
    } catch {
      // Redis error — fall through to in-memory
    }
  }

  // In-memory fallback
  const entry = failedAttempts.get(ip) || { count: 0, lockedUntil: null };
  entry.count++;

  for (const threshold of LOCKOUT_THRESHOLDS) {
    if (entry.count >= threshold.count) {
      entry.lockedUntil = Date.now() + threshold.duration;
      break;
    }
  }

  failedAttempts.set(ip, entry);
}

export async function recordSuccessfulLogin(ip: string) {
  if (useRedis) {
    try {
      // @ts-ignore — redis is an optional dependency
      const { createClient } = await import('redis');
      const client = createClient({ url: process.env.REDIS_URL! });
      await client.connect();
      try {
        await client.del(getKey(ip));
      } finally {
        await client.disconnect().catch(() => {});
      }
      return;
    } catch {
      // Redis error — fall through to in-memory
    }
  }

  failedAttempts.delete(ip);
}

// Cleanup stale entries every 30 minutes (in-memory mode only)
setInterval(() => {
  if (useRedis) return;
  const now = Date.now();
  for (const [ip, entry] of failedAttempts) {
    if (entry.lockedUntil && now >= entry.lockedUntil) {
      failedAttempts.delete(ip);
    }
  }
}, 1800000);
