import assert from 'node:assert/strict'
import { test } from 'node:test'

import { authenticate } from './credentials'
import { hashPassword } from './password'
import { createTestDb, insertUser } from './test-support'

test('an active account authenticates with normalised email and password', async () => {
  const database = await createTestDb()
  const passwordHash = await hashPassword('echelonify-expert')
  await insertUser(database, {
    id: 'usr_expert',
    email: 'expert@echelonify.test',
    passwordHash,
    role: 'expert',
    status: 'active',
  })

  const result = await authenticate(database, '  Expert@Echelonify.TEST ', 'echelonify-expert')

  assert.equal(result.ok, true)
  if (result.ok) {
    assert.equal(result.user.id, 'usr_expert')
    assert.equal(result.user.email, 'expert@echelonify.test')
  }
})

test('unknown email and wrong password return the same error', async () => {
  const database = await createTestDb()
  const passwordHash = await hashPassword('echelonify-expert')
  await insertUser(database, { id: 'usr_expert', email: 'expert@echelonify.test', passwordHash })

  const wrongPassword = await authenticate(database, 'expert@echelonify.test', 'echelonify-admin')
  const unknownEmail = await authenticate(database, 'nobody@echelonify.test', 'echelonify-expert')

  assert.equal(wrongPassword.ok, false)
  assert.equal(unknownEmail.ok, false)
  if (!wrongPassword.ok && !unknownEmail.ok) {
    assert.equal(wrongPassword.error, 'Email or password is incorrect.')
    assert.equal(wrongPassword.error, unknownEmail.error)
  }
})

test('a pending application cannot sign in even with the right password', async () => {
  const database = await createTestDb()
  const passwordHash = await hashPassword('echelonify-pending')
  await insertUser(database, {
    id: 'usr_pending',
    email: 'pending@echelonify.test',
    passwordHash,
    status: 'pending',
  })

  const result = await authenticate(database, 'pending@echelonify.test', 'echelonify-pending')

  assert.equal(result.ok, false)
  if (!result.ok) assert.match(result.error, /still under review/i)
})

test('a suspended account cannot sign in even with the right password', async () => {
  const database = await createTestDb()
  const passwordHash = await hashPassword('echelonify-expert')
  await insertUser(database, {
    id: 'usr_suspended',
    email: 'suspended@echelonify.test',
    passwordHash,
    status: 'suspended',
  })

  const result = await authenticate(database, 'suspended@echelonify.test', 'echelonify-expert')

  assert.equal(result.ok, false)
  if (!result.ok) assert.match(result.error, /suspended/i)
})

test('a rejected application cannot sign in even with the right password', async () => {
  const database = await createTestDb()
  const passwordHash = await hashPassword('echelonify-applicant')
  await insertUser(database, {
    id: 'usr_rejected',
    email: 'rejected@echelonify.test',
    passwordHash,
    status: 'rejected',
  })

  const result = await authenticate(database, 'rejected@echelonify.test', 'echelonify-applicant')

  assert.equal(result.ok, false)
  if (!result.ok) assert.match(result.error, /not approved/i)
})

test('empty credentials are rejected before any lookup', async () => {
  const database = await createTestDb()

  assert.deepEqual(await authenticate(database, '', ''), {
    ok: false,
    error: 'Enter your email and password.',
  })
  assert.deepEqual(await authenticate(database, 'expert@echelonify.test', ''), {
    ok: false,
    error: 'Enter your email and password.',
  })
})
