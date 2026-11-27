import type { DatabaseSync } from 'node:sqlite'

export type RateLimitResult = { ok: true; remaining: number } | { ok: false; retryAfterMs: number }

type LimitOptions = { limit: number; windowMs: number; now?: number }

/**
 * Fixed-window limiter. Counts are stored in SQLite so limits survive process
 * restarts; a shared deployment would move the same table to D1/KV.
 */
export function consumeRateLimit(
  database: DatabaseSync,
  key: string,
  { limit, windowMs, now = Date.now() }: LimitOptions,
): RateLimitResult {
  const row = database
    .prepare('SELECT count, window_start FROM rate_limits WHERE key = ?')
    .get(key) as { count: number; window_start: number } | undefined

  if (!row || now - row.window_start >= windowMs || now < row.window_start) {
    database
      .prepare(
        `INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start`,
      )
      .run(key, now)
    return { ok: true, remaining: limit - 1 }
  }

  if (row.count >= limit) {
    return { ok: false, retryAfterMs: Math.max(0, row.window_start + windowMs - now) }
  }

  database.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').run(key)
  return { ok: true, remaining: limit - row.count - 1 }
}

export function clearRateLimit(database: DatabaseSync, key: string): void {
  database.prepare('DELETE FROM rate_limits WHERE key = ?').run(key)
}

export function purgeStaleRateLimits(database: DatabaseSync, olderThanMs: number, now = Date.now()): void {
  database.prepare('DELETE FROM rate_limits WHERE window_start < ?').run(now - olderThanMs)
}
