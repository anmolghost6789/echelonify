import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hashPassword, verifyPassword } from './password'

test('hashes are versioned, salted and verifiable', async () => {
  const hash = await hashPassword('correct horse battery staple')
  const [scheme, iterations, salt, digest] = hash.split('$')

  assert.equal(scheme, 'pbkdf2')
  assert.equal(iterations, '210000')
  assert.ok(salt.length >= 20, 'salt should be stored')
  assert.ok(digest.length >= 40, 'digest should be stored')
  assert.equal(await verifyPassword('correct horse battery staple', hash), true)
})

test('the same password produces a different hash each time', async () => {
  const [first, second] = await Promise.all([hashPassword('same-password'), hashPassword('same-password')])
  assert.notEqual(first, second)
  assert.equal(await verifyPassword('same-password', first), true)
  assert.equal(await verifyPassword('same-password', second), true)
})

test('a wrong password is rejected', async () => {
  const hash = await hashPassword('echelonify-expert')
  assert.equal(await verifyPassword('echelonify-admin', hash), false)
  assert.equal(await verifyPassword('', hash), false)
  assert.equal(await verifyPassword('echelonify-expert ', hash), false)
})

test('a tampered digest is rejected', async () => {
  const hash = await hashPassword('echelonify-expert')
  const parts = hash.split('$')
  const digest = parts[3]
  parts[3] = `${digest[0] === 'A' ? 'B' : 'A'}${digest.slice(1)}`
  assert.equal(await verifyPassword('echelonify-expert', parts.join('$')), false)
})

test('malformed stored hashes are rejected without throwing', async () => {
  const malformed = [
    '',
    'plaintext',
    'pbkdf2$210000',
    'pbkdf2$210000$c2FsdA',
    'sha256$1$c2FsdA$YQ',
    'pbkdf2$abc$c2FsdA$YQ',
    'pbkdf2$0$c2FsdA$YQ',
    'pbkdf2$210000$$',
  ]

  for (const stored of malformed) {
    assert.equal(await verifyPassword('password', stored), false, `expected rejection for ${stored}`)
  }
})
