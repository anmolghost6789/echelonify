import { queryAll, queryOne, type Db, type DbExecutor } from './db-types'
import { BASE_SCHEMA } from './schema'

/**
 * Versioned Postgres migrations. Every schema change appends a migration;
 * version 1 is the Phase 0 baseline, version 2 adds reviewer identity, status
 * history, revisions, the rejected expert status and rate limits, version 3
 * adds project timestamps and rubric criteria, version 4 adds expert task
 * applications with admin approval, and version 5 moves submissions onto task
 * tests so a task can hold several graded tests.
 */

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`
}

async function tableExists(database: DbExecutor, name: string): Promise<boolean> {
  const row = await queryOne<{ table_name: string }>(
    database,
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = $1`,
    [name],
  )
  return Boolean(row)
}

async function migration2(tx: DbExecutor): Promise<void> {
  await tx.exec(`
    CREATE TABLE IF NOT EXISTS status_events (
      id TEXT PRIMARY KEY,
      seq BIGSERIAL,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('user', 'task', 'submission')),
      entity_id TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      note TEXT,
      created_at TEXT NOT NULL
    );
    ALTER TABLE status_events ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
    CREATE INDEX IF NOT EXISTS status_events_entity
      ON status_events(entity_type, entity_id, created_at);

    CREATE TABLE IF NOT EXISTS submission_revisions (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      summary TEXT NOT NULL,
      hours DOUBLE PRECISION NOT NULL,
      status TEXT NOT NULL,
      review_note TEXT,
      created_at TEXT NOT NULL,
      archived_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS submission_revisions_submission
      ON submission_revisions(submission_id, archived_at);

    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      window_start BIGINT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions(expires_at);

    ALTER TABLE submissions ADD COLUMN IF NOT EXISTS reviewed_by TEXT REFERENCES users(id);
  `)

  const statusCheck = await queryOne<{ conname: string; def: string }>(
    tx,
    `SELECT conname, pg_get_constraintdef(oid) AS def
     FROM pg_constraint
     WHERE conrelid = 'users'::regclass AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%status%'`,
  )
  if (statusCheck && !statusCheck.def.includes("'rejected'")) {
    await tx.exec(`ALTER TABLE users DROP CONSTRAINT ${quoteIdent(statusCheck.conname)}`)
    await tx.exec(
      `ALTER TABLE users ADD CONSTRAINT users_status_check
       CHECK (status IN ('pending', 'active', 'suspended', 'rejected'))`,
    )
  }
}

async function migration3(tx: DbExecutor): Promise<void> {
  await tx.exec(`
    ALTER TABLE projects ADD COLUMN IF NOT EXISTS updated_at TEXT;

    CREATE TABLE IF NOT EXISTS rubric_criteria (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      label TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      weight INTEGER NOT NULL DEFAULT 1 CHECK (weight BETWEEN 1 AND 5),
      created_at TEXT NOT NULL,
      UNIQUE (project_id, code)
    );
    CREATE INDEX IF NOT EXISTS rubric_criteria_project ON rubric_criteria(project_id, code);
    UPDATE projects SET updated_at = created_at WHERE updated_at IS NULL;
  `)
}

async function migration4(tx: DbExecutor): Promise<void> {
  const eventCheck = await queryOne<{ conname: string; def: string }>(
    tx,
    `SELECT conname, pg_get_constraintdef(oid) AS def
     FROM pg_constraint
     WHERE conrelid = 'status_events'::regclass AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%entity_type%'`,
  )
  if (eventCheck && !eventCheck.def.includes("'task_application'")) {
    await tx.exec(`ALTER TABLE status_events DROP CONSTRAINT ${quoteIdent(eventCheck.conname)}`)
    await tx.exec(
      `ALTER TABLE status_events ADD CONSTRAINT status_events_entity_type_check
       CHECK (entity_type IN ('user', 'task', 'submission', 'task_application'))`,
    )
  }

  await tx.exec(`
    CREATE TABLE IF NOT EXISTS task_applications (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      expert_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'declined')),
      reviewed_by TEXT REFERENCES users(id),
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE (task_id, expert_id)
    );
    CREATE INDEX IF NOT EXISTS task_applications_task ON task_applications(task_id, status);
    CREATE INDEX IF NOT EXISTS task_applications_expert ON task_applications(expert_id, status);
  `)
}

async function migration5(tx: DbExecutor): Promise<void> {
  await tx.exec(`
    CREATE TABLE IF NOT EXISTS task_tests (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      input TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS task_tests_task ON task_tests(task_id, position);

    INSERT INTO task_tests (id, task_id, title, input, position, created_at)
      SELECT 'tst_' || id, id, title, brief, 0, created_at FROM tasks
      ON CONFLICT (id) DO NOTHING;

    ALTER TABLE submissions ADD COLUMN IF NOT EXISTS test_id TEXT REFERENCES task_tests(id) ON DELETE CASCADE;
    UPDATE submissions SET test_id = 'tst_' || task_id WHERE test_id IS NULL;
  `)

  const taskUnique = await queryOne<{ conname: string }>(
    tx,
    `SELECT c.conname
     FROM pg_constraint c
     JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
     WHERE c.conrelid = 'submissions'::regclass AND c.contype = 'u' AND a.attname = 'task_id'`,
  )
  if (taskUnique) {
    await tx.exec(`ALTER TABLE submissions DROP CONSTRAINT ${quoteIdent(taskUnique.conname)}`)
  }

  const testUnique = await queryOne<{ conname: string }>(
    tx,
    `SELECT c.conname
     FROM pg_constraint c
     JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
     WHERE c.conrelid = 'submissions'::regclass AND c.contype = 'u' AND a.attname = 'test_id'`,
  )
  if (!testUnique) {
    await tx.exec('ALTER TABLE submissions ADD CONSTRAINT submissions_test_id_key UNIQUE (test_id)')
  }

  await tx.exec('CREATE INDEX IF NOT EXISTS submissions_task ON submissions(task_id)')
}

type Migration = { version: number; name: string; run: (tx: DbExecutor) => Promise<void> }

const MIGRATIONS: Migration[] = [
  { version: 1, name: 'phase 0 baseline', run: (tx) => tx.exec(BASE_SCHEMA) },
  { version: 2, name: 'reviewer identity, status history, revisions, rejection, rate limits', run: migration2 },
  { version: 3, name: 'project timestamps and rubric criteria', run: migration3 },
  { version: 4, name: 'task applications with admin approval', run: migration4 },
  { version: 5, name: 'multiple tests per task', run: migration5 },
]

export async function migrate(database: Db): Promise<void> {
  await database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `)

  const rows = await queryAll<{ version: number }>(database, 'SELECT version FROM schema_migrations')
  const applied = new Set(rows.map((row) => row.version))

  // A database created before migrations existed already has the baseline tables.
  if (applied.size === 0 && (await tableExists(database, 'users'))) {
    await database.query(
      'INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, $3) ON CONFLICT (version) DO NOTHING',
      [1, 'phase 0 baseline', new Date().toISOString()],
    )
    applied.add(1)
  }

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue
    await database.transaction(async (tx) => {
      await migration.run(tx)
      await tx.query(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, $3) ON CONFLICT (version) DO NOTHING',
        [migration.version, migration.name, new Date().toISOString()],
      )
    })
  }
}
