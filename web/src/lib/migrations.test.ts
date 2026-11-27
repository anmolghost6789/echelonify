import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

import { migrate } from './migrations'
import { BASE_SCHEMA } from './schema'
import { createTestDb, insertUser } from './test-support'

function versions(database: DatabaseSync): number[] {
  return (database.prepare('SELECT version FROM schema_migrations ORDER BY version').all() as Array<{
    version: number
  }>).map((row) => row.version)
}

function tables(database: DatabaseSync): string[] {
  return (database.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{
    name: string
  }>).map((row) => row.name)
}

test('a fresh database is migrated to the latest version', () => {
  const database = createTestDb()

  assert.deepEqual(versions(database), [1, 2, 3, 4, 5])
  const names = tables(database)
  for (const table of [
    'status_events',
    'submission_revisions',
    'rate_limits',
    'rubric_criteria',
    'task_applications',
    'task_tests',
    'schema_migrations',
  ]) {
    assert.ok(names.includes(table), `expected ${table}`)
  }

  const submissionColumns = database.prepare('PRAGMA table_info(submissions)').all() as Array<{ name: string }>
  assert.ok(submissionColumns.some((column) => column.name === 'reviewed_by'))
  const projectColumns = database.prepare('PRAGMA table_info(projects)').all() as Array<{ name: string }>
  assert.ok(projectColumns.some((column) => column.name === 'updated_at'))
})

test('migrating again changes nothing', () => {
  const database = createTestDb()
  const before = versions(database)

  migrate(database)

  assert.deepEqual(versions(database), before)
})

test('the rejected expert status is accepted', () => {
  const database = createTestDb()
  insertUser(database, { id: 'usr_rejected', status: 'rejected' })

  const row = database.prepare('SELECT status FROM users WHERE id = ?').get('usr_rejected') as {
    status: string
  }
  assert.equal(row.status, 'rejected')
})

test('a Phase 0 database is upgraded without losing rows', () => {
  const database = new DatabaseSync(':memory:')
  database.exec('PRAGMA foreign_keys = ON')
  database.exec(BASE_SCHEMA.replace(", 'rejected'", ''))
  database.exec("INSERT INTO users VALUES ('usr_old', 'old@echelonify.test', 'hash', 'Old', 'admin', 'active', '2026-01-01')")
  database.exec(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('th', 'usr_old', 9999999999999, '2026-01-01')",
  )

  migrate(database)

  const names = tables(database)
  assert.ok(names.includes('status_events'))
  assert.ok(
    (database.prepare("SELECT sql FROM sqlite_master WHERE name = 'users'").get() as { sql: string }).sql.includes(
      "'rejected'",
    ),
  )

  assert.equal(
    (database.prepare('SELECT COUNT(*) AS count FROM sessions').get() as { count: number }).count,
    1,
  )
  insertUser(database, { id: 'usr_new', status: 'rejected' })

  const violations = database.prepare('PRAGMA foreign_key_check').all()
  assert.deepEqual(violations, [])
  assert.deepEqual(versions(database), [1, 2, 3, 4, 5])
})

test('a Phase 4 submission is moved onto a generated test', () => {
  const database = new DatabaseSync(':memory:')
  database.exec('PRAGMA foreign_keys = ON')
  database.exec(BASE_SCHEMA)
  database.exec("INSERT INTO users VALUES ('usr_old', 'old@echelonify.test', 'hash', 'Old', 'expert', 'active', '2026-01-01')")
  database.exec("INSERT INTO projects VALUES ('prj_old', 'Old project', '', 'active', '2026-01-01')")
  database.exec(
    "INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at) VALUES ('tsk_old', 'prj_old', 'Old task', 'Domain', 'Brief', 'assigned', 'usr_old', 5000, NULL, '2026-01-01')",
  )
  database.exec(`INSERT INTO submissions (id, task_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
    VALUES ('sub_old', 'tsk_old', 'usr_old', 'Finding', 2, 'approved', NULL, '2026-01-01', NULL)`)

  migrate(database)

  const submission = database.prepare('SELECT test_id, status FROM submissions WHERE id = ?').get('sub_old') as {
    test_id: string
    status: string
  }
  assert.deepEqual({ ...submission }, { test_id: 'tst_tsk_old', status: 'approved' })
  assert.equal(
    (database.prepare('SELECT COUNT(*) AS count FROM task_tests WHERE task_id = ?').get('tsk_old') as {
      count: number
    }).count,
    1,
  )
  assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), [])
})

test('task application events are accepted after migration 4', () => {
  const database = createTestDb()

  database
    .prepare(
      `INSERT INTO status_events (id, entity_type, entity_id, from_status, to_status, actor_id, note, created_at)
       VALUES ('evt_1', 'task_application', 'app_1', NULL, 'pending', NULL, NULL, '2026-01-01T00:00:00.000Z')`,
    )
    .run()

  const row = database.prepare("SELECT to_status FROM status_events WHERE id = 'evt_1'").get() as {
    to_status: string
  }
  assert.equal(row.to_status, 'pending')
})
