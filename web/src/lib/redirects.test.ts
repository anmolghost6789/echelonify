import assert from 'node:assert/strict'
import { test } from 'node:test'

import { safeNextPath } from './redirects'

test('internal portal and admin paths are preserved', () => {
  assert.equal(safeNextPath('/portal'), '/portal')
  assert.equal(safeNextPath('/portal/tasks/tsk_1'), '/portal/tasks/tsk_1')
  assert.equal(safeNextPath('/admin/submissions?tab=open'), '/admin/submissions?tab=open')
  assert.equal(safeNextPath('/apply'), '/apply')
})

test('external and scheme-relative URLs are rejected', () => {
  assert.equal(safeNextPath('https://evil.example'), '')
  assert.equal(safeNextPath('//evil.example'), '')
  assert.equal(safeNextPath('///evil.example'), '')
  assert.equal(safeNextPath('/\\evil.example'), '')
  assert.equal(safeNextPath('\\\\evil.example'), '')
  assert.equal(safeNextPath('javascript:alert(1)'), '')
  assert.equal(safeNextPath('portal'), '')
})

test('encoded and whitespace redirect tricks are rejected', () => {
  assert.equal(safeNextPath('/%2F%2Fevil.example'), '')
  assert.equal(safeNextPath(' /portal'), '/portal')
  assert.equal(safeNextPath('/\\/evil.example'), '')
  assert.equal(safeNextPath('   '), '')
  assert.equal(safeNextPath(''), '')
})

test('paths outside the known areas are rejected', () => {
  assert.equal(safeNextPath('/'), '')
  assert.equal(safeNextPath('/portalish'), '')
  assert.equal(safeNextPath('/administer'), '')
  assert.equal(safeNextPath('/api/secret'), '')
})
