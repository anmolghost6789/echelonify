import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  createSessionRecord,
  deleteExpiredSessions,
  deleteSessionRecord,
  deleteSessionsForUser,
  findSessionUser,
  hashSessionToken,
  SESSION_DURATION_MS,
} from './sessions'
import { createTestDb, insertUser } from './test-support'

const NOW = 1_800_000_000_000

test('a session resolves to its user and is stored only as a hash', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_expert', email: 'expert@echelonify.test' })

  const { token, expiresAt } = createSessionRecord(database, 'usr_expert', NOW)
  assert.equal(expiresAt, NOW + SESSION_DURATION_MS)

  const stored = database.prepare('SELECT token_hash FROM sessions').all() as Array<{ token_hash: string }>
  assert.equal(stored.length, 1)
  assert.notEqual(stored[0].token_hash, token)
  assert.equal(stored[0].token_hash, hashSessionToken(token))

  const user = findSessionUser(database, token, NOW + 1000)
  assert.equal(user?.id, 'usr_expert')
  assert.equal(user?.role, 'expert')
  assert.equal(user?.status, 'active')
})

test('unknown, empty and tampered tokens resolve to nothing', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_expert' })
  const { token } = createSessionRecord(database, 'usr_expert', NOW)

  assert.equal(findSessionUser(database, '', NOW), null)
  assert.equal(findSessionUser(database, 'not-a-session', NOW), null)
  assert.equal(findSessionUser(database, `${token}x`, NOW), null)
})

test('sessions expire at their deadline', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_expert' })
  const { token } = createSessionRecord(database, 'usr_expert', NOW)

  assert.notEqual(findSessionUser(database, token, NOW + SESSION_DURATION_MS - 1), null)
  assert.equal(findSessionUser(database, token, NOW + SESSION_DURATION_MS), null)
})

test('expired sessions are scavenged and live ones kept', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_expert' })
  const expired = createSessionRecord(database, 'usr_expert', NOW - SESSION_DURATION_MS - 1)
  const live = createSessionRecord(database, 'usr_expert', NOW)

  assert.equal(deleteExpiredSessions(database, NOW), 1)
  assert.equal(findSessionUser(database, expired.token, NOW), null)
  assert.notEqual(findSessionUser(database, live.token, NOW), null)
})

test('signing out deletes only that session', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_expert' })
  const first = createSessionRecord(database, 'usr_expert', NOW)
  const second = createSessionRecord(database, 'usr_expert', NOW)

  deleteSessionRecord(database, first.token)

  assert.equal(findSessionUser(database, first.token, NOW), null)
  assert.notEqual(findSessionUser(database, second.token, NOW), null)
})

test('revoking a user deletes every session they hold', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_expert' })
  insertUser(database, { id: 'usr_other' })
  const one = createSessionRecord(database, 'usr_expert', NOW)
  const two = createSessionRecord(database, 'usr_expert', NOW)
  const other = createSessionRecord(database, 'usr_other', NOW)

  deleteSessionsForUser(database, 'usr_expert')

  assert.equal(findSessionUser(database, one.token, NOW), null)
  assert.equal(findSessionUser(database, two.token, NOW), null)
  assert.notEqual(findSessionUser(database, other.token, NOW), null)
})
