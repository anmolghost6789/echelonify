import { createHash, randomBytes } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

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

export function createSessionRecord(
  database: DatabaseSync,
  userId: string,
  now = Date.now(),
  durationMs = SESSION_DURATION_MS,
): { token: string; expiresAt: number } {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = now + durationMs

  database
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(hashSessionToken(token), userId, expiresAt, new Date(now).toISOString())

  return { token, expiresAt }
}

export function findSessionUser(database: DatabaseSync, token: string, now = Date.now()): SessionUser | null {
  if (!token) return null

  const row = database
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.status
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashSessionToken(token), now)

  return isSessionUser(row) ? row : null
}

export function deleteSessionRecord(database: DatabaseSync, token: string): void {
  if (!token) return
  database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(token))
}

export function deleteSessionsForUser(database: DatabaseSync, userId: string): void {
  database.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
}

export function deleteExpiredSessions(database: DatabaseSync, now = Date.now()): number {
  const result = database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  return Number(result.changes)
}
