import assert from 'node:assert/strict'
import { test } from 'node:test'

import { applyForTask, reviewApplication } from './applications'
import { createTestDb, insertTask, insertUser } from './test-support'
import type { TaskStatus } from './types'

const NOW = '2026-01-02T00:00:00.000Z'
const ADMIN = 'usr_admin'

function setup(taskStatus: TaskStatus = 'unassigned', projectStatus = 'active') {
  const database = createTestDb()
  insertUser(database, { id: ADMIN, role: 'admin', status: 'active' })
  insertUser(database, { id: 'usr_expert', role: 'expert', status: 'active' })
  insertUser(database, { id: 'usr_other', role: 'expert', status: 'active' })
  insertTask(database, { id: 'tsk_1', status: taskStatus, projectId: 'prj_test' })
  database.prepare('UPDATE projects SET status = ? WHERE id = ?').run(projectStatus, 'prj_test')
  return database
}

function apply(database: ReturnType<typeof setup>, expertId = 'usr_expert', now = NOW) {
  return applyForTask(database, { taskId: 'tsk_1', expertId, message: 'I have audited this workflow.', now })
}

function applicationRows(database: ReturnType<typeof setup>) {
  return database
    .prepare('SELECT expert_id, status, reviewed_by FROM task_applications ORDER BY expert_id')
    .all()
    .map((row) => ({ ...row }))
}

test('an active expert can apply to an unassigned task', () => {
  const database = setup()

  const outcome = apply(database)

  assert.equal(outcome.ok, true)
  assert.deepEqual(applicationRows(database), [
    { expert_id: 'usr_expert', status: 'pending', reviewed_by: null },
  ])
  const events = database
    .prepare("SELECT entity_type, to_status FROM status_events WHERE entity_type = 'task_application'")
    .all()
  assert.equal(events.length, 1)
})

test('applying twice or to an assigned task is rejected', () => {
  const database = setup()
  assert.equal(apply(database).ok, true)

  const duplicate = apply(database)
  assert.equal(duplicate.ok, false)
  assert.match(duplicate.ok ? '' : duplicate.error, /already applied/i)
  assert.equal(applicationRows(database).length, 1)

  assert.equal(apply(database, 'usr_other').ok, true)
  const assigned = setup('assigned')
  assert.equal(apply(assigned).ok, false)
})

test('an archived project accepts no applications', () => {
  const database = setup('unassigned', 'archived')

  const outcome = apply(database)

  assert.equal(outcome.ok, false)
  assert.match(outcome.ok ? '' : outcome.error, /not accepting/i)
})

test('approving an application assigns the task and declines the rest', () => {
  const database = setup()
  const first = apply(database)
  const second = apply(database, 'usr_other')
  if (!first.ok || !second.ok) throw new Error('applications should succeed')

  const outcome = reviewApplication(database, {
    applicationId: first.applicationId,
    decision: 'approve',
    reviewerId: ADMIN,
    now: NOW,
  })

  assert.equal(outcome.ok, true)
  const task = database.prepare('SELECT status, assignee_id FROM tasks WHERE id = ?').get('tsk_1') as {
    status: string
    assignee_id: string
  }
  assert.deepEqual({ ...task }, { status: 'assigned', assignee_id: 'usr_expert' })
  assert.deepEqual(applicationRows(database), [
    { expert_id: 'usr_expert', status: 'approved', reviewed_by: ADMIN },
    { expert_id: 'usr_other', status: 'declined', reviewed_by: ADMIN },
  ])
})

test('an application cannot be approved after the task is taken', () => {
  const database = setup()
  const outcome = apply(database)
  if (!outcome.ok) throw new Error(outcome.error)
  database.prepare("UPDATE tasks SET status = 'assigned', assignee_id = 'usr_other' WHERE id = 'tsk_1'").run()

  const review = reviewApplication(database, {
    applicationId: outcome.applicationId,
    decision: 'approve',
    reviewerId: ADMIN,
    now: NOW,
  })

  assert.equal(review.ok, false)
  assert.match(review.ok ? '' : review.error, /already been assigned/i)
  assert.equal(applicationRows(database)[0].status, 'pending')
})

test('declining keeps the task open and allows a reapplication', () => {
  const database = setup()
  const first = apply(database)
  if (!first.ok) throw new Error(first.error)

  assert.equal(
    reviewApplication(database, {
      applicationId: first.applicationId,
      decision: 'decline',
      reviewerId: ADMIN,
      now: NOW,
    }).ok,
    true,
  )
  assert.equal(applicationRows(database)[0].status, 'declined')
  const task = database.prepare('SELECT status FROM tasks WHERE id = ?').get('tsk_1') as { status: string }
  assert.equal(task.status, 'unassigned')

  const again = applyForTask(database, {
    taskId: 'tsk_1',
    expertId: 'usr_expert',
    message: 'Adding a second sample.',
    now: '2026-01-03T00:00:00.000Z',
  })
  assert.equal(again.ok, true)
  assert.equal(applicationRows(database)[0].status, 'pending')
})

test('a suspended applicant cannot be assigned and a replayed decision is rejected', () => {
  const database = setup()
  const outcome = apply(database)
  if (!outcome.ok) throw new Error(outcome.error)

  const replayed = reviewApplication(database, {
    applicationId: outcome.applicationId,
    decision: 'maybe',
    reviewerId: ADMIN,
  })
  assert.equal(replayed.ok, false)

  database.prepare("UPDATE users SET status = 'suspended' WHERE id = 'usr_expert'").run()
  const review = reviewApplication(database, {
    applicationId: outcome.applicationId,
    decision: 'approve',
    reviewerId: ADMIN,
    now: NOW,
  })
  assert.equal(review.ok, false)
  assert.match(review.ok ? '' : review.error, /no longer active/i)
})
