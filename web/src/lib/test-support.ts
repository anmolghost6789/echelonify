import { PGlite, type Transaction } from '@electric-sql/pglite'

import { queryAll, queryOne, type Db, type DbExecutor, type QueryResult, type QueryResultRow, type SqlParam } from './db-types'
import { migrate } from './migrations'
import type { Role, TaskStatus, UserStatus } from './types'

const CREATED_AT = '2026-01-01T00:00:00.000Z'

function wrapPgliteExecutor(executor: PGlite | Transaction): DbExecutor {
  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      sql: string,
      params: readonly SqlParam[] = [],
    ): Promise<QueryResult<T>> {
      const result = await executor.query<T>(sql, params as SqlParam[])
      return {
        rows: result.rows,
        rowCount: result.rowCount ?? result.affectedRows ?? 0,
      }
    },
    async exec(sql: string): Promise<void> {
      await executor.exec(sql)
    },
  }
}

export function createRawTestDb(): Db {
  const pglite = new PGlite()
  const base = wrapPgliteExecutor(pglite)
  return {
    ...base,
    transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      return pglite.transaction((tx) => fn(wrapPgliteExecutor(tx)))
    },
  }
}

export async function createTestDb(): Promise<Db> {
  const database = createRawTestDb()
  await migrate(database)
  return database
}

export { queryAll, queryOne }

export async function insertUser(
  database: DbExecutor,
  user: {
    id: string
    email?: string
    name?: string
    role?: Role
    status?: UserStatus
    passwordHash?: string
  },
): Promise<string> {
  await database.query(
    `INSERT INTO users (id, email, password_hash, name, role, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      user.id,
      user.email ?? `${user.id}@echelonify.test`,
      user.passwordHash ?? 'unused-test-hash',
      user.name ?? user.id,
      user.role ?? 'expert',
      user.status ?? 'active',
      CREATED_AT,
    ],
  )
  return user.id
}

export async function insertTask(
  database: DbExecutor,
  task: { id: string; status?: TaskStatus; assigneeId?: string | null; projectId?: string },
): Promise<string> {
  const projectId = task.projectId ?? 'prj_test'
  await database.query(
    `INSERT INTO projects (id, name, client, status, created_at)
     VALUES ($1, 'Test project', 'Synthetic', 'active', $2)
     ON CONFLICT (id) DO NOTHING`,
    [projectId, CREATED_AT],
  )
  await database.query(
    `INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at)
     VALUES ($1, $2, 'Test task', 'Testing', 'Test brief', $3, $4, 7500, NULL, $5)`,
    [task.id, projectId, task.status ?? 'assigned', task.assigneeId ?? null, CREATED_AT],
  )
  return task.id
}

export async function insertTest(
  database: DbExecutor,
  test: { id: string; taskId: string; title?: string; position?: number },
): Promise<string> {
  await database.query(
    `INSERT INTO task_tests (id, task_id, title, input, position, created_at)
     VALUES ($1, $2, $3, '', $4, $5)`,
    [test.id, test.taskId, test.title ?? test.id, test.position ?? 0, CREATED_AT],
  )
  return test.id
}

async function ensureTest(database: DbExecutor, taskId: string): Promise<string> {
  const id = `tst_${taskId}`
  await database.query(
    `INSERT INTO task_tests (id, task_id, title, input, position, created_at)
     VALUES ($1, $2, 'Test', '', 0, $3)
     ON CONFLICT (id) DO NOTHING`,
    [id, taskId, CREATED_AT],
  )
  return id
}

export async function insertSubmission(
  database: DbExecutor,
  submission: {
    id: string
    taskId: string
    testId?: string
    expertId: string
    status?: 'submitted' | 'approved' | 'changes_requested'
    note?: string | null
  },
): Promise<string> {
  const testId = submission.testId ?? (await ensureTest(database, submission.taskId))
  await database.query(
    `INSERT INTO submissions
       (id, task_id, test_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
     VALUES ($1, $2, $3, $4, 'A submitted finding for testing.', 1.5, $5, $6, $7, NULL)`,
    [
      submission.id,
      submission.taskId,
      testId,
      submission.expertId,
      submission.status ?? 'submitted',
      submission.note ?? null,
      CREATED_AT,
    ],
  )
  return submission.id
}
