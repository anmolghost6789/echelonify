import { DatabaseSync } from 'node:sqlite'

import { migrate } from './migrations'
import type { Role, TaskStatus, UserStatus } from './types'

const CREATED_AT = '2026-01-01T00:00:00.000Z'

export function createTestDb(): DatabaseSync {
  const database = new DatabaseSync(':memory:')
  database.exec('PRAGMA foreign_keys = ON')
  migrate(database)
  return database
}

export function insertUser(
  database: DatabaseSync,
  user: {
    id: string
    email?: string
    name?: string
    role?: Role
    status?: UserStatus
    passwordHash?: string
  },
): string {
  database
    .prepare(
      `INSERT INTO users (id, email, password_hash, name, role, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      user.id,
      user.email ?? `${user.id}@echelonify.test`,
      user.passwordHash ?? 'unused-test-hash',
      user.name ?? user.id,
      user.role ?? 'expert',
      user.status ?? 'active',
      CREATED_AT,
    )
  return user.id
}

export function insertTask(
  database: DatabaseSync,
  task: { id: string; status?: TaskStatus; assigneeId?: string | null; projectId?: string },
): string {
  const projectId = task.projectId ?? 'prj_test'
  database
    .prepare(
      `INSERT OR IGNORE INTO projects (id, name, client, status, created_at)
       VALUES (?, 'Test project', 'Synthetic', 'active', ?)`,
    )
    .run(projectId, CREATED_AT)
  database
    .prepare(
      `INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at)
       VALUES (?, ?, 'Test task', 'Testing', 'Test brief', ?, ?, 7500, NULL, ?)`,
    )
    .run(task.id, projectId, task.status ?? 'assigned', task.assigneeId ?? null, CREATED_AT)
  return task.id
}

export function insertTest(
  database: DatabaseSync,
  test: { id: string; taskId: string; title?: string; position?: number },
): string {
  database
    .prepare(
      `INSERT INTO task_tests (id, task_id, title, input, position, created_at)
       VALUES (?, ?, ?, '', ?, ?)`,
    )
    .run(test.id, test.taskId, test.title ?? test.id, test.position ?? 0, CREATED_AT)
  return test.id
}

function ensureTest(database: DatabaseSync, taskId: string): string {
  const id = `tst_${taskId}`
  database
    .prepare(
      `INSERT OR IGNORE INTO task_tests (id, task_id, title, input, position, created_at)
       VALUES (?, ?, 'Test', '', 0, ?)`,
    )
    .run(id, taskId, CREATED_AT)
  return id
}

export function insertSubmission(
  database: DatabaseSync,
  submission: {
    id: string
    taskId: string
    testId?: string
    expertId: string
    status?: 'submitted' | 'approved' | 'changes_requested'
    note?: string | null
  },
): string {
  database
    .prepare(
      `INSERT INTO submissions
         (id, task_id, test_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
       VALUES (?, ?, ?, ?, 'A submitted finding for testing.', 1.5, ?, ?, ?, NULL)`,
    )
    .run(
      submission.id,
      submission.taskId,
      submission.testId ?? ensureTest(database, submission.taskId),
      submission.expertId,
      submission.status ?? 'submitted',
      submission.note ?? null,
      CREATED_AT,
    )
  return submission.id
}
