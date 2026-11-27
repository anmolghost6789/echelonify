import { createHash, randomBytes } from 'node:crypto'

import { queryOne, type DbExecutor } from './db-types'
import type { SessionUser } from './types'

export const SESSION_COOKIE_NAME = 'echelonify_session'
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function isSessionUser(row: unknown): row is SessionUser {
  if (!row || typeof row !== 'object') return false
  const value = row as Record<string, unknown>
  return (
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    typeof value.name === 'string' &&
    (value.role === 'admin' || value.role === 'expert') &&
    (value.status === 'pending' ||
      value.status === 'active' ||
      value.status === 'suspended' ||
      value.status === 'rejected')
  )
}

export async function createSessionRecord(
  database: DbExecutor,
  userId: string,
  now = Date.now(),
  durationMs = SESSION_DURATION_MS,
): Promise<{ token: string; expiresAt: number }> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = now + durationMs

  await database.query(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4)',
    [hashSessionToken(token), userId, expiresAt, new Date(now).toISOString()],
  )

  return { token, expiresAt }
}

export async function findSessionUser(
  database: DbExecutor,
  token: string,
  now = Date.now(),
): Promise<SessionUser | null> {
  if (!token) return null

  const row = await queryOne(
    database,
    `SELECT u.id, u.email, u.name, u.role, u.status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > $2`,
    [hashSessionToken(token), now],
  )

  return isSessionUser(row) ? row : null
}

export async function deleteSessionRecord(database: DbExecutor, token: string): Promise<void> {
  if (!token) return
  await database.query('DELETE FROM sessions WHERE token_hash = $1', [hashSessionToken(token)])
}

export async function deleteSessionsForUser(database: DbExecutor, userId: string): Promise<void> {
  await database.query('DELETE FROM sessions WHERE user_id = $1', [userId])
}

export async function deleteExpiredSessions(database: DbExecutor, now = Date.now()): Promise<number> {
  const result = await database.query('DELETE FROM sessions WHERE expires_at <= $1', [now])
  return result.rowCount
}
