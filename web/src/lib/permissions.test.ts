import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  canAccessAdmin,
  canAccessPortal,
  canApproveSubmission,
  canAssignTask,
  canSubmitTest,
  canTransitionExpertStatus,
  homePathFor,
  signInProblem,
} from './permissions'
import type { SessionUser } from './types'

const admin: SessionUser = {
  id: 'usr_admin',
  email: 'admin@echelonify.test',
  name: 'Admin',
  role: 'admin',
  status: 'active',
}

const expert: SessionUser = {
  id: 'usr_expert',
  email: 'expert@echelonify.test',
  name: 'Expert',
  role: 'expert',
  status: 'active',
}

const pending: SessionUser = { ...expert, id: 'usr_pending', status: 'pending' }
const suspended: SessionUser = { ...expert, id: 'usr_suspended', status: 'suspended' }
const rejected: SessionUser = { ...expert, id: 'usr_rejected', status: 'rejected' }

test('portal access requires an active expert', () => {
  assert.equal(canAccessPortal(expert).ok, true)
  assert.equal(canAccessPortal(admin).ok, false)
  assert.equal(canAccessPortal(pending).ok, false)
  assert.equal(canAccessPortal(suspended).ok, false)
})

test('admin access requires an active administrator', () => {
  assert.equal(canAccessAdmin(admin).ok, true)
  assert.equal(canAccessAdmin(expert).ok, false)
  assert.equal(canAccessAdmin({ ...admin, status: 'suspended' }).ok, false)
})

test('pending, rejected and suspended accounts get a sign-in explanation', () => {
  assert.equal(signInProblem(admin), null)
  assert.equal(signInProblem(expert), null)
  assert.match(signInProblem(pending) ?? '', /still under review/i)
  assert.match(signInProblem(rejected) ?? '', /not approved/i)
  assert.match(signInProblem(suspended) ?? '', /suspended/i)
})

test('role determines the landing page', () => {
  assert.equal(homePathFor(admin), '/admin')
  assert.equal(homePathFor(expert), '/portal')
})

test('an expert may submit each of their own tests independently', () => {
  const assigned = { assignee_id: expert.id, status: 'assigned' as const }
  assert.equal(canSubmitTest(expert, assigned, null).ok, true)
  assert.equal(canSubmitTest(expert, assigned, { status: 'changes_requested' }).ok, true)
  assert.equal(canSubmitTest(expert, assigned, { status: 'submitted' }).ok, false)
  assert.equal(canSubmitTest(expert, assigned, { status: 'approved' }).ok, false)
  assert.equal(canSubmitTest(expert, { assignee_id: 'usr_other', status: 'assigned' }, null).ok, false)
  assert.equal(canSubmitTest(expert, { assignee_id: null, status: 'unassigned' }, null).ok, false)
  assert.equal(canSubmitTest(expert, { assignee_id: expert.id, status: 'approved' }, null).ok, false)
  assert.equal(canSubmitTest(admin, { assignee_id: admin.id, status: 'assigned' }, null).ok, false)
  assert.equal(canSubmitTest(suspended, { assignee_id: suspended.id, status: 'assigned' }, null).ok, false)
})

test('expert status changes follow a fixed transition table', () => {
  assert.equal(canTransitionExpertStatus('pending', 'active').ok, true)
  assert.equal(canTransitionExpertStatus('pending', 'rejected').ok, true)
  assert.equal(canTransitionExpertStatus('active', 'suspended').ok, true)
  assert.equal(canTransitionExpertStatus('suspended', 'active').ok, true)
  assert.equal(canTransitionExpertStatus('suspended', 'rejected').ok, true)
  assert.equal(canTransitionExpertStatus('rejected', 'active').ok, true)

  assert.equal(canTransitionExpertStatus('active', 'active').ok, false)
  assert.equal(canTransitionExpertStatus('pending', 'pending').ok, false)
  assert.equal(canTransitionExpertStatus('active', 'pending').ok, false)
  assert.equal(canTransitionExpertStatus('pending', 'suspended').ok, false)
  assert.equal(canTransitionExpertStatus('rejected', 'pending').ok, false)
  assert.equal(canTransitionExpertStatus('rejected', 'suspended').ok, false)
})

test('only open tasks can be assigned or released', () => {
  assert.equal(canAssignTask({ status: 'unassigned' }).ok, true)
  assert.equal(canAssignTask({ status: 'assigned' }).ok, true)
  assert.equal(canAssignTask({ status: 'submitted' }).ok, false)
  assert.equal(canAssignTask({ status: 'approved' }).ok, false)
})

test('approval requires the submission to belong to the current assignee', () => {
  assert.equal(canApproveSubmission('usr_expert', 'usr_expert').ok, true)
  assert.equal(canApproveSubmission('usr_other', 'usr_expert').ok, false)
  assert.equal(canApproveSubmission(null, 'usr_expert').ok, false)
})
