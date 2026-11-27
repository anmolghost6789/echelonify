import assert from 'node:assert/strict'
import { test } from 'node:test'

import { archiveSubmissionRevision, listStatusEvents, recordStatusEvent } from './history'
import { createTestDb, insertSubmission, insertTask, insertUser, queryAll, queryOne } from './test-support'

test('archiving keeps a copy of the previous submission', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_expert', role: 'expert', status: 'active' })
  await insertTask(database, { id: 'tsk_1', status: 'assigned', assigneeId: 'usr_expert' })
  await insertSubmission(database, {
    id: 'sub_1',
    taskId: 'tsk_1',
    expertId: 'usr_expert',
    status: 'changes_requested',
    note: 'Split criterion E3.',
  })

  const previous = (await queryOne<{
    id: string
    summary: string
    hours: number
    status: string
    review_note: string | null
    created_at: string
  }>(database, 'SELECT id, summary, hours, status, review_note, created_at FROM submissions WHERE id = $1', ['sub_1']))!

  await archiveSubmissionRevision(database, previous, '2026-02-01T00:00:00.000Z')
  await archiveSubmissionRevision(database, previous, '2026-02-02T00:00:00.000Z')

  const revisions = await queryAll(
    database,
    `SELECT summary, hours, status, review_note, created_at, archived_at
     FROM submission_revisions ORDER BY archived_at ASC`,
  )

  assert.equal(revisions.length, 2)
  assert.deepEqual(
    { ...revisions[0] },
    {
      summary: 'A submitted finding for testing.',
      hours: 1.5,
      status: 'changes_requested',
      review_note: 'Split criterion E3.',
      created_at: '2026-01-01T00:00:00.000Z',
      archived_at: '2026-02-01T00:00:00.000Z',
    },
  )

  const live = await queryOne(database, 'SELECT status, review_note FROM submissions WHERE id = $1', ['sub_1'])
  assert.deepEqual({ ...(live as Record<string, unknown>) }, {
    status: 'changes_requested',
    review_note: 'Split criterion E3.',
  })
})

test('status events are listed newest first with the actor name', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_admin', role: 'admin', name: 'Avery Morgan' })

  await recordStatusEvent(database, {
    entityType: 'user',
    entityId: 'usr_expert',
    fromStatus: null,
    toStatus: 'pending',
    actorId: null,
    now: '2026-01-01T00:00:00.000Z',
  })
  await recordStatusEvent(database, {
    entityType: 'user',
    entityId: 'usr_expert',
    fromStatus: 'pending',
    toStatus: 'active',
    actorId: 'usr_admin',
    now: '2026-01-02T00:00:00.000Z',
  })
  await recordStatusEvent(database, {
    entityType: 'task',
    entityId: 'tsk_other',
    fromStatus: null,
    toStatus: 'unassigned',
    actorId: 'usr_admin',
    now: '2026-01-03T00:00:00.000Z',
  })

  const events = await listStatusEvents(database, 'user', 'usr_expert')

  assert.equal(events.length, 2)
  assert.equal(events[0].to_status, 'active')
  assert.equal(events[0].actor_name, 'Avery Morgan')
  assert.equal(events[1].to_status, 'pending')
  assert.equal(events[1].actor_name, null)
})
