import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { Db } from './db-types'
import { migrate } from './migrations'
import { BASE_SCHEMA } from './schema'
import { createRawTestDb, createTestDb, insertUser, queryAll, queryOne } from './test-support'

async function versions(database: Db): Promise<number[]> {
  const rows = await queryAll<{ version: number }>(
    database,
    'SELECT version FROM schema_migrations ORDER BY version',
  )
  return rows.map((row) => row.version)
}

async function tables(database: Db): Promise<string[]> {
  const rows = await queryAll<{ name: string }>(
    database,
    "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public'",
  )
  return rows.map((row) => row.name)
}

async function columns(database: Db, table: string): Promise<string[]> {
  const rows = await queryAll<{ name: string }>(
    database,
    "SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
    [table],
  )
  return rows.map((row) => row.name)
}

test('a fresh database is migrated to the latest version', async () => {
  const database = await createTestDb()

  assert.deepEqual(await versions(database), [1, 2, 3, 4, 5])
  const names = await tables(database)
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

  const submissionColumns = await columns(database, 'submissions')
  assert.ok(submissionColumns.includes('reviewed_by'))
  const projectColumns = await columns(database, 'projects')
  assert.ok(projectColumns.includes('updated_at'))
})

test('migrating again changes nothing', async () => {
  const database = await createTestDb()
  const before = await versions(database)

  await migrate(database)

  assert.deepEqual(await versions(database), before)
})

test('the rejected expert status is accepted', async () => {
  const database = await createTestDb()
  await insertUser(database, { id: 'usr_rejected', status: 'rejected' })

  const row = await queryOne<{ status: string }>(database, 'SELECT status FROM users WHERE id = $1', ['usr_rejected'])
  assert.equal(row?.status, 'rejected')
})

test('a Phase 0 database is upgraded without losing rows', async () => {
  const database = createRawTestDb()
  await database.exec(BASE_SCHEMA.replace(", 'rejected'", ''))
  await database.exec(
    "INSERT INTO users VALUES ('usr_old', 'old@echelonify.test', 'hash', 'Old', 'admin', 'active', '2026-01-01')",
  )
  await database.exec(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('th', 'usr_old', 9999999999999, '2026-01-01')",
  )

  await migrate(database)

  const names = await tables(database)
  assert.ok(names.includes('status_events'))
  const statusConstraint = await queryOne<{ def: string }>(
    database,
    `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
     WHERE conrelid = 'users'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%status%'`,
  )
  assert.ok(statusConstraint?.def.includes("'rejected'"))

  assert.equal(
    (await queryOne<{ count: number }>(database, 'SELECT COUNT(*)::int AS count FROM sessions'))?.count,
    1,
  )
  await insertUser(database, { id: 'usr_new', status: 'rejected' })
  assert.deepEqual(await versions(database), [1, 2, 3, 4, 5])
})

test('a Phase 4 submission is moved onto a generated test', async () => {
  const database = createRawTestDb()
  await database.exec(BASE_SCHEMA)
  await database.exec(
    "INSERT INTO users VALUES ('usr_old', 'old@echelonify.test', 'hash', 'Old', 'expert', 'active', '2026-01-01')",
  )
  await database.exec("INSERT INTO projects VALUES ('prj_old', 'Old project', '', 'active', '2026-01-01')")
  await database.exec(
    "INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at) VALUES ('tsk_old', 'prj_old', 'Old task', 'Domain', 'Brief', 'assigned', 'usr_old', 5000, NULL, '2026-01-01')",
  )
  await database.exec(`INSERT INTO submissions (id, task_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
    VALUES ('sub_old', 'tsk_old', 'usr_old', 'Finding', 2, 'approved', NULL, '2026-01-01', NULL)`)

  await migrate(database)

  const submission = await queryOne<{ test_id: string; status: string }>(
    database,
    'SELECT test_id, status FROM submissions WHERE id = $1',
    ['sub_old'],
  )
  assert.deepEqual({ ...submission }, { test_id: 'tst_tsk_old', status: 'approved' })
  assert.equal(
    (
      await queryOne<{ count: number }>(database, 'SELECT COUNT(*)::int AS count FROM task_tests WHERE task_id = $1', [
        'tsk_old',
      ])
    )?.count,
    1,
  )
})

test('task application events are accepted after migration 4', async () => {
  const database = await createTestDb()

  await database.query(
    `INSERT INTO status_events (id, entity_type, entity_id, from_status, to_status, actor_id, note, created_at)
     VALUES ('evt_1', 'task_application', 'app_1', NULL, 'pending', NULL, NULL, '2026-01-01T00:00:00.000Z')`,
  )

  const row = await queryOne<{ to_status: string }>(
    database,
    "SELECT to_status FROM status_events WHERE id = 'evt_1'",
  )
  assert.equal(row?.to_status, 'pending')
})
