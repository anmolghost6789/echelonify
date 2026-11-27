import assert from 'node:assert/strict'
import { test } from 'node:test'

import { clearRateLimit, consumeRateLimit, purgeStaleRateLimits } from './rate-limit'
import { createTestDb, queryOne } from './test-support'

const NOW = 1_800_000_000_000
const WINDOW = 60_000

test('attempts are allowed up to the limit and then blocked', async () => {
  const database = await createTestDb()
  const attempt = () => consumeRateLimit(database, 'signin:1.2.3.4:a@b.test', { limit: 3, windowMs: WINDOW, now: NOW })

  assert.deepEqual(await attempt(), { ok: true, remaining: 2 })
  assert.deepEqual(await attempt(), { ok: true, remaining: 1 })
  assert.deepEqual(await attempt(), { ok: true, remaining: 0 })

  const blocked = await attempt()
  assert.equal(blocked.ok, false)
  if (!blocked.ok) assert.equal(blocked.retryAfterMs, WINDOW)
})

test('the window resets after it expires', async () => {
  const database = await createTestDb()
  const key = 'signin:1.2.3.4:b@c.test'
  for (let index = 0; index < 3; index += 1) {
    await consumeRateLimit(database, key, { limit: 3, windowMs: WINDOW, now: NOW })
  }
  assert.equal((await consumeRateLimit(database, key, { limit: 3, windowMs: WINDOW, now: NOW })).ok, false)

  const later = await consumeRateLimit(database, key, { limit: 3, windowMs: WINDOW, now: NOW + WINDOW })
  assert.deepEqual(later, { ok: true, remaining: 2 })
})

test('keys are independent', async () => {
  const database = await createTestDb()
  await consumeRateLimit(database, 'signin:ip:a@b.test', { limit: 1, windowMs: WINDOW, now: NOW })
  assert.equal(
    (await consumeRateLimit(database, 'signin:ip:a@b.test', { limit: 1, windowMs: WINDOW, now: NOW })).ok,
    false,
  )
  assert.equal(
    (await consumeRateLimit(database, 'signin:ip:c@d.test', { limit: 1, windowMs: WINDOW, now: NOW })).ok,
    true,
  )
})

test('a successful sign-in clears the counter', async () => {
  const database = await createTestDb()
  const key = 'signin:ip:e@f.test'
  for (let index = 0; index < 2; index += 1) {
    await consumeRateLimit(database, key, { limit: 2, windowMs: WINDOW, now: NOW })
  }
  assert.equal((await consumeRateLimit(database, key, { limit: 2, windowMs: WINDOW, now: NOW })).ok, false)

  await clearRateLimit(database, key)
  assert.deepEqual(await consumeRateLimit(database, key, { limit: 2, windowMs: WINDOW, now: NOW }), {
    ok: true,
    remaining: 1,
  })
})

test('stale windows are purged', async () => {
  const database = await createTestDb()
  await consumeRateLimit(database, 'old', { limit: 1, windowMs: WINDOW, now: NOW })
  await purgeStaleRateLimits(database, WINDOW, NOW + WINDOW + 1)

  const rows = await queryOne<{ count: number }>(database, 'SELECT COUNT(*)::int AS count FROM rate_limits')
  assert.equal(rows?.count, 0)
})
