import assert from 'node:assert/strict'
import type { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

import { reviewSubmission } from './review'
import { createTestDb, insertSubmission, insertTask, insertTest, insertUser } from './test-support'

const NOW = '2026-01-02T00:00:00.000Z'
const REVIEWER = 'usr_admin'

function setup(taskStatus: 'assigned' | 'submitted' | 'approved' = 'submitted', assigneeId = 'usr_expert') {
  const database = createTestDb()
  insertUser(database, { id: REVIEWER, role: 'admin', status: 'active' })
  insertUser(database, { id: 'usr_expert', role: 'expert', status: 'active' })
  insertUser(database, { id: 'usr_other', role: 'expert', status: 'active' })
  insertTask(database, { id: 'tsk_1', status: taskStatus, assigneeId })
  insertSubmission(database, { id: 'sub_1', taskId: 'tsk_1', expertId: 'usr_expert' })

  return database
}

function statuses(database: DatabaseSync) {
  const submission = database
    .prepare('SELECT status, review_note, reviewed_at, reviewed_by FROM submissions WHERE id = ?')
    .get('sub_1') as {
    status: string
    review_note: string | null
    reviewed_at: string | null
    reviewed_by: string | null
  }
  const task = database.prepare('SELECT status FROM tasks WHERE id = ?').get('tsk_1') as { status: string }
  // node:sqlite returns null-prototype rows; compare plain objects instead.
  return { submission: { ...submission }, task: { ...task } }
}

function review(database: DatabaseSync, decision: string, note = '', now = NOW) {
  return reviewSubmission(database, {
    submissionId: 'sub_1',
    decision,
    note,
    reviewerId: REVIEWER,
    now,
  })
}

test('approving a submitted submission approves the task and records the reviewer', () => {
  const database = setup()

  const outcome = review(database, 'approve', 'Accepted after a second read.')

  assert.equal(outcome.ok, true)
  if (outcome.ok) assert.equal(outcome.taskId, 'tsk_1')
  assert.deepEqual(statuses(database), {
    submission: {
      status: 'approved',
      review_note: 'Accepted after a second read.',
      reviewed_at: NOW,
      reviewed_by: REVIEWER,
    },
    task: { status: 'approved' },
  })
})

test('a review writes status history for the submission and the task', () => {
  const database = setup()

  review(database, 'changes', 'Split criterion E3 into two checks.')

  const events = database
    .prepare(
      `SELECT entity_type, from_status, to_status, actor_id, note
       FROM status_events ORDER BY created_at DESC, rowid DESC`,
    )
    .all() as Array<{
    entity_type: string
    from_status: string
    to_status: string
    actor_id: string
    note: string | null
  }>

  assert.equal(events.length, 2)
  assert.deepEqual(
    events.map((event) => ({ ...event })),
    [
      { entity_type: 'task', from_status: 'submitted', to_status: 'assigned', actor_id: REVIEWER, note: 'Split criterion E3 into two checks.' },
      {
        entity_type: 'submission',
        from_status: 'submitted',
        to_status: 'changes_requested',
        actor_id: REVIEWER,
        note: 'Split criterion E3 into two checks.',
      },
    ],
  )
})

test('requesting changes returns the task to the expert with the note', () => {
  const database = setup()

  const outcome = review(database, 'changes', 'Split criterion E3 into two checks.')

  assert.equal(outcome.ok, true)
  assert.deepEqual(statuses(database), {
    submission: {
      status: 'changes_requested',
      review_note: 'Split criterion E3 into two checks.',
      reviewed_at: NOW,
      reviewed_by: REVIEWER,
    },
    task: { status: 'assigned' },
  })
})

test('requesting changes without a note is rejected', () => {
  const database = setup()

  const outcome = review(database, 'changes', '   ')

  assert.equal(outcome.ok, false)
  assert.match(outcome.ok ? '' : outcome.error, /explain the changes/i)
  assert.deepEqual(statuses(database), {
    submission: { status: 'submitted', review_note: null, reviewed_at: null, reviewed_by: null },
    task: { status: 'submitted' },
  })
})

test('an unknown decision is rejected without writing', () => {
  const database = setup()

  const outcome = review(database, 'reject')

  assert.equal(outcome.ok, false)
  assert.deepEqual(statuses(database), {
    submission: { status: 'submitted', review_note: null, reviewed_at: null, reviewed_by: null },
    task: { status: 'submitted' },
  })
})

test('a second review of the same submission is rejected', () => {
  const database = setup()
  assert.equal(review(database, 'approve').ok, true)

  const replay = review(database, 'approve', 'Approved twice.', '2026-01-03T00:00:00.000Z')

  assert.equal(replay.ok, false)
  assert.match(replay.ok ? '' : replay.error, /already been reviewed/i)
  assert.deepEqual(statuses(database), {
    submission: { status: 'approved', review_note: null, reviewed_at: NOW, reviewed_by: REVIEWER },
    task: { status: 'approved' },
  })
})

test('a submission returned for changes cannot be approved without resubmitting', () => {
  const database = setup()
  assert.equal(review(database, 'changes', 'Needs work.').ok, true)

  const approve = review(database, 'approve', '', '2026-01-03T00:00:00.000Z')

  assert.equal(approve.ok, false)
  assert.deepEqual(statuses(database), {
    submission: {
      status: 'changes_requested',
      review_note: 'Needs work.',
      reviewed_at: NOW,
      reviewed_by: REVIEWER,
    },
    task: { status: 'assigned' },
  })
})

test('a task with several tests stays in review while another test is waiting', () => {
  const database = setup()
  insertTest(database, { id: 'tst_2', taskId: 'tsk_1', position: 1 })
  insertSubmission(database, { id: 'sub_2', taskId: 'tsk_1', testId: 'tst_2', expertId: 'usr_expert' })

  assert.equal(review(database, 'approve').ok, true)

  const task = database.prepare('SELECT status FROM tasks WHERE id = ?').get('tsk_1') as { status: string }
  assert.equal(task.status, 'submitted')
})

test('the task is approved only when every test is approved', () => {
  const database = setup()
  insertTest(database, { id: 'tst_2', taskId: 'tsk_1', position: 1 })
  insertSubmission(database, { id: 'sub_2', taskId: 'tsk_1', testId: 'tst_2', expertId: 'usr_expert' })

  assert.equal(review(database, 'approve').ok, true)
  const midway = database.prepare('SELECT status FROM tasks WHERE id = ?').get('tsk_1') as { status: string }
  assert.equal(midway.status, 'submitted')

  const second = reviewSubmission(database, {
    submissionId: 'sub_2',
    decision: 'approve',
    note: '',
    reviewerId: REVIEWER,
    now: NOW,
  })
  assert.equal(second.ok, true)

  const task = database.prepare('SELECT status FROM tasks WHERE id = ?').get('tsk_1') as { status: string }
  assert.equal(task.status, 'approved')
})

test('requesting changes on the last test returns the task to the expert', () => {
  const database = setup()
  insertTest(database, { id: 'tst_2', taskId: 'tsk_1', position: 1 })
  insertSubmission(database, { id: 'sub_2', taskId: 'tsk_1', testId: 'tst_2', expertId: 'usr_expert' })
  assert.equal(review(database, 'approve').ok, true)

  const second = reviewSubmission(database, {
    submissionId: 'sub_2',
    decision: 'changes',
    note: 'Explain the citation failure.',
    reviewerId: REVIEWER,
    now: NOW,
  })
  assert.equal(second.ok, true)

  const task = database.prepare('SELECT status FROM tasks WHERE id = ?').get('tsk_1') as { status: string }
  assert.equal(task.status, 'assigned')
})

test('a submission is not reviewed after its task was reassigned', () => {
  const database = setup('submitted', 'usr_other')

  const outcome = review(database, 'approve')

  assert.equal(outcome.ok, false)
  assert.match(outcome.ok ? '' : outcome.error, /reassigned/i)
  assert.equal(statuses(database).submission.status, 'submitted')
})

test('an unknown submission id is rejected', () => {
  const database = setup()

  const outcome = reviewSubmission(database, {
    submissionId: 'sub_missing',
    decision: 'approve',
    note: '',
    reviewerId: REVIEWER,
    now: NOW,
  })

  assert.equal(outcome.ok, false)
  assert.match(outcome.ok ? '' : outcome.error, /not found/i)
})

test('an approved submission stays approved after a resubmitted task', () => {
  const database = setup()
  assert.equal(review(database, 'approve').ok, true)

  database.prepare("UPDATE tasks SET status = 'assigned' WHERE id = 'tsk_1'").run()

  const outcome = review(database, 'approve')
  assert.equal(outcome.ok, false)
  assert.equal(statuses(database).submission.status, 'approved')
})
