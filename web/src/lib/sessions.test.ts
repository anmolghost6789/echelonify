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
import { createTestDb, insertUser, queryAll } from './test-support'

const NOW = 1_800_000_000_000

test('a session resolves to its user and is stored only as a hash', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert', email: 'expert@echelonify.test' })

  const { token, expiresAt } = await createSessionRecord(database, 'usr_expert', NOW)
  assert.equal(expiresAt, NOW + SESSION_DURATION_MS)

  const stored = await queryAll<{ token_hash: string }>(database, 'SELECT token_hash FROM sessions')
  assert.equal(stored.length, 1)
  assert.notEqual(stored[0].token_hash, token)
  assert.equal(stored[0].token_hash, hashSessionToken(token))

  const user = await findSessionUser(database, token, NOW + 1000)
  assert.equal(user?.id, 'usr_expert')
  assert.equal(user?.role, 'expert')
  assert.equal(user?.status, 'active')
})

test('unknown, empty and tampered tokens resolve to nothing', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert' })
  const { token } = await createSessionRecord(database, 'usr_expert', NOW)

  assert.equal(await findSessionUser(database, '', NOW), null)
  assert.equal(await findSessionUser(database, 'not-a-session', NOW), null)
  assert.equal(await findSessionUser(database, `${token}x`, NOW), null)
})

test('sessions expire at their deadline', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert' })
  const { token } = await createSessionRecord(database, 'usr_expert', NOW)

  assert.notEqual(await findSessionUser(database, token, NOW + SESSION_DURATION_MS - 1), null)
  assert.equal(await findSessionUser(database, token, NOW + SESSION_DURATION_MS), null)
})

test('expired sessions are scavenged and live ones kept', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert' })
  const expired = await createSessionRecord(database, 'usr_expert', NOW - SESSION_DURATION_MS - 1)
  const live = await createSessionRecord(database, 'usr_expert', NOW)

  assert.equal(await deleteExpiredSessions(database, NOW), 1)
  assert.equal(await findSessionUser(database, expired.token, NOW), null)
  assert.notEqual(await findSessionUser(database, live.token, NOW), null)
})

test('signing out deletes only that session', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert' })
  const first = await createSessionRecord(database, 'usr_expert', NOW)
  const second = await createSessionRecord(database, 'usr_expert', NOW)

  await deleteSessionRecord(database, first.token)

  assert.equal(await findSessionUser(database, first.token, NOW), null)
  assert.notEqual(await findSessionUser(database, second.token, NOW), null)
})

test('revoking a user deletes every session they hold', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert' })
  await insertUser(database, { id: 'usr_other' })
  const one = await createSessionRecord(database, 'usr_expert', NOW)
  const two = await createSessionRecord(database, 'usr_expert', NOW)
  const other = await createSessionRecord(database, 'usr_other', NOW)

  await deleteSessionsForUser(database, 'usr_expert')

  assert.equal(await findSessionUser(database, one.token, NOW), null)
  assert.equal(await findSessionUser(database, two.token, NOW), null)
  assert.notEqual(await findSessionUser(database, other.token, NOW), null)
})
