import { AppError } from "./errors";

/**
 * Failed-attempt limiter. Sits behind this small interface so the in-memory version can later be swapped for
 * Redis or a database table without touching callers.
 */
export interface RateLimiter {
  /** Throws RATE_LIMITED when `key` has used up its failed attempts. Call BEFORE checking the password. */
  assertAllowed(key: string): void;
  /** Record one failed attempt for `key`. */
  recordFailure(key: string): void;
  /** Forget `key` (call after a successful sign-in). */
  reset(key: string): void;
}

export interface SlidingWindowOptions { max: number; windowMs: number; now?: () => number }

/** In-memory sliding window: at most `max` failures in any `windowMs`. */
export function createSlidingWindowLimiter({ max, windowMs, now = Date.now }: SlidingWindowOptions): RateLimiter {
  const hits = new Map<string, number[]>();
  let ops = 0;

  const recent = (key: string) => {
    const cutoff = now() - windowMs;
    const kept = (hits.get(key) ?? []).filter((t) => t > cutoff);
    if (kept.length) hits.set(key, kept);
    else hits.delete(key);
    return kept;
  };
  // Keep the map from growing forever: sweep every so often.
  const sweep = () => {
    if (++ops % 500 !== 0) return;
    for (const key of [...hits.keys()]) recent(key);
  };

  return {
    assertAllowed(key) {
      sweep();
      const list = recent(key);
      if (list.length >= max) {
        const waitMin = Math.max(1, Math.ceil((list[0]! + windowMs - now()) / 60_000));
        throw new AppError("RATE_LIMITED", `Too many attempts. Please wait ${waitMin} minute${waitMin === 1 ? "" : "s"} and try again.`);
      }
    },
    recordFailure(key) {
      sweep();
      const list = recent(key);
      list.push(now());
      hits.set(key, list);
    },
    reset(key) {
      hits.delete(key);
    },
  };
}

const g = globalThis as unknown as { __easerpLoginLimiter?: RateLimiter };

/** 5 failed attempts per identifier+IP per 15 minutes. Survives dev hot reloads. */
export const loginLimiter: RateLimiter = (g.__easerpLoginLimiter ??= createSlidingWindowLimiter({ max: 5, windowMs: 15 * 60_000 }));

export const limiterKey = (scope: string, who: string, ip?: string | null) => `${scope}:${who.trim().toLowerCase()}|${ip ?? "unknown"}`;
