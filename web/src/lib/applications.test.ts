import assert from 'node:assert/strict'
import { test } from 'node:test'

import { applyForTask, reviewApplication } from './applications'
import type { Db } from './db-types'
import { createTestDb, insertTask, insertUser, queryAll, queryOne } from './test-support'
import type { TaskStatus } from './types'

const NOW = '2026-01-02T00:00:00.000Z'
const ADMIN = 'usr_admin'

async function setup(taskStatus: TaskStatus = 'unassigned', projectStatus = 'active') {
  const database = await createTestDb()
  await insertUser(database, { id: ADMIN, role: 'admin', status: 'active' })
  await insertUser(database, { id: 'usr_expert', role: 'expert', status: 'active' })
  await insertUser(database, { id: 'usr_other', role: 'expert', status: 'active' })
  await insertTask(database, { id: 'tsk_1', status: taskStatus, projectId: 'prj_test' })
  await database.query('UPDATE projects SET status = $1 WHERE id = $2', [projectStatus, 'prj_test'])
  return database
}

function apply(database: Db, expertId = 'usr_expert', now = NOW) {
  return applyForTask(database, { taskId: 'tsk_1', expertId, message: 'I have audited this workflow.', now })
}

async function applicationRows(database: Db) {
  const rows = await queryAll(
    database,
    'SELECT expert_id, status, reviewed_by FROM task_applications ORDER BY expert_id',
  )
  return rows.map((row) => ({ ...row }))
}

test('an active expert can apply to an unassigned task', async () => {
  const database = await setup()

  const outcome = await apply(database)

  assert.equal(outcome.ok, true)
  assert.deepEqual(await applicationRows(database), [
    { expert_id: 'usr_expert', status: 'pending', reviewed_by: null },
  ])
  const events = await queryAll(
    database,
    "SELECT entity_type, to_status FROM status_events WHERE entity_type = 'task_application'",
  )
  assert.equal(events.length, 1)
})

test('applying twice or to an assigned task is rejected', async () => {
  const database = await setup()
  assert.equal((await apply(database)).ok, true)

  const duplicate = await apply(database)
  assert.equal(duplicate.ok, false)
  assert.match(duplicate.ok ? '' : duplicate.error, /already applied/i)
  assert.equal((await applicationRows(database)).length, 1)

  assert.equal((await apply(database, 'usr_other')).ok, true)
  const assigned = await setup('assigned')
  assert.equal((await apply(assigned)).ok, false)
})

test('an archived project accepts no applications', async () => {
  const database = await setup('unassigned', 'archived')

  const outcome = await apply(database)

  assert.equal(outcome.ok, false)
  assert.match(outcome.ok ? '' : outcome.error, /not accepting/i)
})

test('approving an application assigns the task and declines the rest', async () => {
  const database = await setup()
  const first = await apply(database)
  const second = await apply(database, 'usr_other')
  if (!first.ok || !second.ok) throw new Error('applications should succeed')

  const outcome = await reviewApplication(database, {
    applicationId: first.applicationId,
    decision: 'approve',
    reviewerId: ADMIN,
    now: NOW,
  })

  assert.equal(outcome.ok, true)
  const task = await queryOne<{ status: string; assignee_id: string }>(
    database,
    'SELECT status, assignee_id FROM tasks WHERE id = $1',
    ['tsk_1'],
  )
  assert.deepEqual({ ...task }, { status: 'assigned', assignee_id: 'usr_expert' })
  assert.deepEqual(await applicationRows(database), [
    { expert_id: 'usr_expert', status: 'approved', reviewed_by: ADMIN },
    { expert_id: 'usr_other', status: 'declined', reviewed_by: ADMIN },
  ])
})

test('an application cannot be approved after the task is taken', async () => {
  const database = await setup()
  const outcome = await apply(database)
  if (!outcome.ok) throw new Error(outcome.error)
  await database.query("UPDATE tasks SET status = 'assigned', assignee_id = 'usr_other' WHERE id = 'tsk_1'")

  const review = await reviewApplication(database, {
    applicationId: outcome.applicationId,
    decision: 'approve',
    reviewerId: ADMIN,
    now: NOW,
  })

  assert.equal(review.ok, false)
  assert.match(review.ok ? '' : review.error, /already been assigned/i)
  assert.equal((await applicationRows(database))[0].status, 'pending')
})

test('declining keeps the task open and allows a reapplication', async () => {
  const database = await setup()
  const first = await apply(database)
  if (!first.ok) throw new Error(first.error)

  assert.equal(
    (
      await reviewApplication(database, {
        applicationId: first.applicationId,
        decision: 'decline',
        reviewerId: ADMIN,
        now: NOW,
      })
    ).ok,
    true,
  )
  assert.equal((await applicationRows(database))[0].status, 'declined')
  const task = await queryOne<{ status: string }>(database, 'SELECT status FROM tasks WHERE id = $1', ['tsk_1'])
  assert.equal(task?.status, 'unassigned')

  const again = await applyForTask(database, {
    taskId: 'tsk_1',
    expertId: 'usr_expert',
    message: 'Adding a second sample.',
    now: '2026-01-03T00:00:00.000Z',
  })
  assert.equal(again.ok, true)
  assert.equal((await applicationRows(database))[0].status, 'pending')
})

test('a suspended applicant cannot be assigned and a replayed decision is rejected', async () => {
  const database = await setup()
  const outcome = await apply(database)
  if (!outcome.ok) throw new Error(outcome.error)

  const replayed = await reviewApplication(database, {
    applicationId: outcome.applicationId,
    decision: 'maybe',
    reviewerId: ADMIN,
  })
  assert.equal(replayed.ok, false)

  await database.query("UPDATE users SET status = 'suspended' WHERE id = 'usr_expert'")
  const review = await reviewApplication(database, {
    applicationId: outcome.applicationId,
    decision: 'approve',
    reviewerId: ADMIN,
    now: NOW,
  })
  assert.equal(review.ok, false)
  assert.match(review.ok ? '' : review.error, /no longer active/i)
})
