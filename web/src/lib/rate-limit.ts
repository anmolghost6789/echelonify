import { queryOne, type DbExecutor } from './db-types'

export type RateLimitResult = { ok: true; remaining: number } | { ok: false; retryAfterMs: number }

type LimitOptions = { limit: number; windowMs: number; now?: number }

/**
 * Fixed-window limiter. Counts are stored in Postgres so limits survive
 * restarts and scale across Vercel serverless instances.
 */
export async function consumeRateLimit(
  database: DbExecutor,
  key: string,
  { limit, windowMs, now = Date.now() }: LimitOptions,
): Promise<RateLimitResult> {
  const row = await queryOne<{ count: number; window_start: number | string }>(
    database,
    'SELECT count, window_start FROM rate_limits WHERE key = $1',
    [key],
  )

  const windowStart = row ? Number(row.window_start) : 0
  if (!row || now - windowStart >= windowMs || now < windowStart) {
    await database.query(
      `INSERT INTO rate_limits (key, count, window_start) VALUES ($1, 1, $2)
       ON CONFLICT(key) DO UPDATE SET count = 1, window_start = EXCLUDED.window_start`,
      [key, now],
    )
    return { ok: true, remaining: limit - 1 }
  }

  if (row.count >= limit) {
    return { ok: false, retryAfterMs: Math.max(0, windowStart + windowMs - now) }
  }

  await database.query('UPDATE rate_limits SET count = count + 1 WHERE key = $1', [key])
  return { ok: true, remaining: limit - row.count - 1 }
}

export async function clearRateLimit(database: DbExecutor, key: string): Promise<void> {
  await database.query('DELETE FROM rate_limits WHERE key = $1', [key])
}

export async function purgeStaleRateLimits(
  database: DbExecutor,
  olderThanMs: number,
  now = Date.now(),
): Promise<void> {
  await database.query('DELETE FROM rate_limits WHERE window_start < $1', [now - olderThanMs])
}
