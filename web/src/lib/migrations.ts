import type { DatabaseSync } from 'node:sqlite'

import { BASE_SCHEMA } from './schema'

/**
 * Versioned migrations. Every schema change appends a migration; nothing is
 * inferred from `CREATE TABLE IF NOT EXISTS`. Version 1 is the Phase 0
 * baseline, version 2 adds reviewer identity, status history, submission
 * revisions, the rejected expert status and the rate-limit table, version 3
 * adds project timestamps and rubric criteria, version 4 adds expert task
 * applications with admin approval, version 5 moves submissions onto task
 * tests so a task can hold several graded tests.
 */

function tableExists(database: DatabaseSync, name: string): boolean {
  const row = database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { name: string } | undefined
  return Boolean(row)
}

function tableSql(database: DatabaseSync, name: string): string {
  const row = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name) as { sql: string | null } | undefined
  return row?.sql ?? ''
}

function columnExists(database: DatabaseSync, table: string, column: string): boolean {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  return columns.some((entry) => entry.name === column)
}

/** Widens the users.status CHECK constraint, which SQLite cannot alter in place. */
function rebuildUsersWithRejectedStatus(database: DatabaseSync): void {
  database.exec('PRAGMA foreign_keys = OFF')
  try {
    database.exec('BEGIN')
    try {
      database.exec(`
        CREATE TABLE users_next (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          password_hash TEXT NOT NULL,
          name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin', 'expert')),
          status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'active', 'suspended', 'rejected')),
          created_at TEXT NOT NULL
        );
        INSERT INTO users_next (id, email, password_hash, name, role, status, created_at)
          SELECT id, email, password_hash, name, role, status, created_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_next RENAME TO users;
      `)
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  } finally {
    database.exec('PRAGMA foreign_keys = ON')
  }
}

function migration2(database: DatabaseSync): void {
  database.exec('BEGIN')
  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS status_events (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL CHECK (entity_type IN ('user', 'task', 'submission')),
        entity_id TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT NOT NULL,
        actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS status_events_entity
        ON status_events(entity_type, entity_id, created_at);

      CREATE TABLE IF NOT EXISTS submission_revisions (
        id TEXT PRIMARY KEY,
        submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
        summary TEXT NOT NULL,
        hours REAL NOT NULL,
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
        window_start INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS sessions_expires_at ON sessions(expires_at);
    `)

    if (!columnExists(database, 'submissions', 'reviewed_by')) {
      database.exec('ALTER TABLE submissions ADD COLUMN reviewed_by TEXT REFERENCES users(id)')
    }

    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  if (!tableSql(database, 'users').includes("'rejected'")) {
    rebuildUsersWithRejectedStatus(database)
  }
}

function migration3(database: DatabaseSync): void {
  database.exec('BEGIN')
  try {
    if (!columnExists(database, 'projects', 'updated_at')) {
      database.exec('ALTER TABLE projects ADD COLUMN updated_at TEXT')
    }
    database.exec(`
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
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}

function migration4(database: DatabaseSync): void {
  database.exec('BEGIN')
  try {
    database.exec(`
      CREATE TABLE status_events_next (
        id TEXT PRIMARY KEY,
        entity_type TEXT NOT NULL
          CHECK (entity_type IN ('user', 'task', 'submission', 'task_application')),
        entity_id TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT NOT NULL,
        actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );
      INSERT INTO status_events_next (id, entity_type, entity_id, from_status, to_status, actor_id, note, created_at)
        SELECT id, entity_type, entity_id, from_status, to_status, actor_id, note, created_at FROM status_events;
      DROP TABLE status_events;
      ALTER TABLE status_events_next RENAME TO status_events;
      CREATE INDEX status_events_entity ON status_events(entity_type, entity_id, created_at);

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
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}

function migration5(database: DatabaseSync): void {
  database.exec('BEGIN')
  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS task_tests (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        input TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS task_tests_task ON task_tests(task_id, position);

      INSERT OR IGNORE INTO task_tests (id, task_id, title, input, position, created_at)
        SELECT 'tst_' || id, id, title, brief, 0, created_at FROM tasks;
    `)
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  // submission_revisions references submissions, and dropping the old table
  // would cascade-delete that history, so FKs are suspended for the rebuild.
  database.exec('PRAGMA foreign_keys = OFF')
  try {
    database.exec('BEGIN')
    try {
      database.exec(`
        CREATE TABLE submissions_next (
          id TEXT PRIMARY KEY,
          task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
          test_id TEXT REFERENCES task_tests(id) ON DELETE CASCADE,
          expert_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          summary TEXT NOT NULL,
          hours REAL NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'submitted'
            CHECK (status IN ('submitted', 'approved', 'changes_requested')),
          review_note TEXT,
          created_at TEXT NOT NULL,
          reviewed_at TEXT,
          reviewed_by TEXT REFERENCES users(id),
          UNIQUE (test_id)
        );
        INSERT INTO submissions_next
          (id, task_id, test_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at, reviewed_by)
          SELECT id, task_id, 'tst_' || task_id, expert_id, summary, hours, status, review_note,
                 created_at, reviewed_at, reviewed_by
          FROM submissions;
        DROP TABLE submissions;
        ALTER TABLE submissions_next RENAME TO submissions;
        CREATE INDEX IF NOT EXISTS submissions_task ON submissions(task_id);
      `)
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  } finally {
    database.exec('PRAGMA foreign_keys = ON')
  }
}

type Migration = { version: number; name: string; run: (database: DatabaseSync) => void }

const MIGRATIONS: Migration[] = [
  { version: 1, name: 'phase 0 baseline', run: (database) => database.exec(BASE_SCHEMA) },
  { version: 2, name: 'reviewer identity, status history, revisions, rejection, rate limits', run: migration2 },
  { version: 3, name: 'project timestamps and rubric criteria', run: migration3 },
  { version: 4, name: 'task applications with admin approval', run: migration4 },
  { version: 5, name: 'multiple tests per task', run: migration5 },
]

export function migrate(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `)

  const applied = new Set(
    (database.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
      (row) => row.version,
    ),
  )

  // A database created before migrations existed already has the baseline tables.
  if (applied.size === 0 && tableExists(database, 'users')) {
    database
      .prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
      .run(1, 'phase 0 baseline', new Date().toISOString())
    applied.add(1)
  }

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue
    migration.run(database)
    database
      .prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
      .run(migration.version, migration.name, new Date().toISOString())
  }
}
