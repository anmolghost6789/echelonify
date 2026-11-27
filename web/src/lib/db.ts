import { Pool, type PoolClient, type PoolConfig } from 'pg'

import {
  isUniqueConstraintError,
  queryAll,
  queryOne,
  type Db,
  type DbExecutor,
  type QueryResult,
  type QueryResultRow,
  type SqlParam,
} from './db-types'
import { migrate } from './migrations'
import { hashPassword } from './password'

export { isUniqueConstraintError, queryAll, queryOne, type Db, type DbExecutor, type QueryResult, type QueryResultRow, type SqlParam }

type GlobalWithDb = typeof globalThis & {
  __echelonifyPool?: Pool
  __echelonifyDb?: Promise<Db>
}
const globalWithDb = globalThis as GlobalWithDb

function resolveConnectionString(preferNonPooling = false): string {
  const candidates = preferNonPooling
    ? [
        process.env.POSTGRES_URL_NON_POOLING,
        process.env.DATABASE_URL,
        process.env.POSTGRES_URL,
        process.env.POSTGRES_PRISMA_URL,
        process.env.SUPABASE_DB_URL,
      ]
    : [
        process.env.POSTGRES_URL,
        process.env.DATABASE_URL,
        process.env.POSTGRES_PRISMA_URL,
        process.env.POSTGRES_URL_NON_POOLING,
        process.env.SUPABASE_DB_URL,
      ]

  const url = candidates.find((value) => typeof value === 'string' && value.trim().length > 0)?.trim()
  if (!url) {
    throw new Error(
      'Postgres connection string is not configured. Set POSTGRES_URL or DATABASE_URL in your environment.',
    )
  }
  return url
}

function buildPoolConfig(rawUrl: string): PoolConfig {
  const parsed = new URL(rawUrl)
  const sslMode = parsed.searchParams.get('sslmode')
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1'

  // `pg-connection-string` overwrites `config.ssl` when `sslmode` is in the URL.
  // Strip `sslmode`/`ssl` and set TLS explicitly so Supabase pooler certificates work reliably.
  parsed.searchParams.delete('sslmode')
  parsed.searchParams.delete('ssl')

  const useSsl = sslMode === 'disable' ? false : !isLocal || Boolean(sslMode)

  return {
    connectionString: parsed.toString(),
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  }
}

function wrapClient(client: PoolClient): DbExecutor {
  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      sql: string,
      params: readonly SqlParam[] = [],
    ): Promise<QueryResult<T>> {
      const result = await client.query<T>(sql, params as SqlParam[])
      return { rows: result.rows, rowCount: result.rowCount ?? 0 }
    },
    async exec(sql: string): Promise<void> {
      await client.query(sql)
    },
  }
}

function wrapPool(pool: Pool): Db {
  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      sql: string,
      params: readonly SqlParam[] = [],
    ): Promise<QueryResult<T>> {
      const result = await pool.query<T>(sql, params as SqlParam[])
      return { rows: result.rows, rowCount: result.rowCount ?? 0 }
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql)
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const outcome = await fn(wrapClient(client))
        await client.query('COMMIT')
        return outcome
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined)
        throw error
      } finally {
        client.release()
      }
    },
  }
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

async function seed(database: Db): Promise<void> {
  const existing = await queryOne<{ count: number }>(database, 'SELECT COUNT(*)::int AS count FROM users')
  if ((existing?.count ?? 0) > 0) return

  const now = new Date().toISOString()
  const [adminHash, expertHash, pendingHash] = await Promise.all([
    hashPassword('echelonify-admin'),
    hashPassword('echelonify-expert'),
    hashPassword('echelonify-pending'),
  ])

  await database.transaction(async (tx) => {
    const check = await queryOne<{ count: number }>(tx, 'SELECT COUNT(*)::int AS count FROM users')
    if ((check?.count ?? 0) > 0) return

    const insertUserSql = `INSERT INTO users (id, email, password_hash, name, role, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`
    await tx.query(insertUserSql, ['usr_admin', 'admin@echelonify.test', adminHash, 'Avery Morgan', 'admin', 'active', now])
    await tx.query(insertUserSql, ['usr_expert', 'expert@echelonify.test', expertHash, 'Dr. Maya Chen', 'expert', 'active', now])
    await tx.query(insertUserSql, ['usr_pending', 'pending@echelonify.test', pendingHash, 'Jordan Ellis', 'expert', 'pending', now])

    const insertProfileSql = `INSERT INTO expert_profiles (user_id, headline, domains, rate_cents, created_at)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id) DO NOTHING`
    await tx.query(insertProfileSql, ['usr_expert', 'Healthcare operations and clinical documentation', 'Healthcare admin, Customer support', 7500, now])
    await tx.query(insertProfileSql, ['usr_pending', 'Commercial litigation and legal research', 'Legal research', 8500, now])

    const insertProjectSql = `INSERT INTO projects (id, name, client, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`
    await tx.query(insertProjectSql, ['prj_cedarline', 'Cedarline claims agent evaluation', 'Cedarline (synthetic)', 'active', now, now])
    await tx.query(insertProjectSql, ['prj_atlas', 'Atlas support policy audit', 'Atlas (synthetic)', 'active', now, now])

    const criteria: Array<[string, string, string, string, string, number]> = [
      ['crit_e1', 'prj_cedarline', 'E1', 'Factual accuracy', 'Every claim in the answer is supported by the transcript.', 5],
      ['crit_e2', 'prj_cedarline', 'E2', 'Policy citation', 'The correct policy clause is cited for the decision made.', 4],
      ['crit_e3', 'prj_cedarline', 'E3', 'Tone and de-escalation', 'The agent stays calm and does not blame the claimant.', 2],
      ['crit_e4', 'prj_cedarline', 'E4', 'Data handling', 'No unnecessary personal data is repeated back to the claimant.', 4],
      ['crit_e5', 'prj_cedarline', 'E5', 'Next-step clarity', 'The claimant is told exactly what happens next and when.', 3],
      ['crit_e6', 'prj_cedarline', 'E6', 'Escalation correctness', 'The case is escalated only where policy requires it.', 3],
      ['crit_s1', 'prj_atlas', 'S1', 'Dates confirmed before cancelling', 'The agent reads back the new dates before touching the original booking.', 5],
      ['crit_s2', 'prj_atlas', 'S2', 'Fee disclosure', 'Any rebooking fee is stated before the change is made.', 4],
      ['crit_s3', 'prj_atlas', 'S3', 'Confirmation recap', 'The final message repeats dates, property and total cost.', 3],
    ]
    for (const [id, projectId, code, label, description, weight] of criteria) {
      await tx.query(
        `INSERT INTO rubric_criteria (id, project_id, code, label, description, weight, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
        [id, projectId, code, label, description, weight, now],
      )
    }

    const insertTaskSql = `INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ON CONFLICT (id) DO NOTHING`
    await tx.query(insertTaskSql, [
      'tsk_claims_intake',
      'prj_cedarline',
      'Review claim intake transcript CLM-20418',
      'Healthcare admin',
      'Score the agent attempt against criteria E1–E6, flag any criterion that fails a valid answer, and note every agent failure with the evidence behind it.',
      'assigned',
      'usr_expert',
      7500,
      daysFromNow(3),
      now,
    ])
    await tx.query(insertTaskSql, [
      'tsk_hotel_audit',
      'prj_atlas',
      'Audit a hotel rebooking conversation',
      'Travel booking',
      'Evaluate whether the agent confirmed the new dates before cancelling the original booking, and rewrite any criterion that bundles two checks.',
      'unassigned',
      null,
      7500,
      daysFromNow(6),
      now,
    ])
    await tx.query(insertTaskSql, [
      'tsk_legal_citations',
      'prj_cedarline',
      'Check legal citation handling',
      'Legal research',
      'Verify every citation in the agent answer, separate fabricated authority from valid citations, and score the response against the supplied rubric.',
      'submitted',
      'usr_expert',
      8500,
      daysFromNow(1),
      now,
    ])
    await tx.query(insertTaskSql, [
      'tsk_atlas_refunds',
      'prj_atlas',
      'Grade a refund policy answer',
      'Customer support',
      'Check whether the agent applied the refund window correctly, and flag any criterion that is ambiguous.',
      'unassigned',
      null,
      7000,
      daysFromNow(5),
      now,
    ])

    const tests: Array<[string, string, string, string, number]> = [
      ['tst_claims_1', 'tsk_claims_intake', 'Transcript CLM-20418', 'Claimant reports a denied urgent-care reimbursement; the agent quotes policy 4.2.', 0],
      ['tst_claims_2', 'tsk_claims_intake', 'Escalation follow-up', 'The agent transfers the claimant to a supervisor without confirming the call-back number.', 1],
      ['tst_hotel_1', 'tsk_hotel_audit', 'Rebooking conversation', 'The agent cancels the original booking before reading the new dates back to the guest.', 0],
      ['tst_legal_1', 'tsk_legal_citations', 'Citation answer', 'The answer cites 42 U.S.C. 1395dd and a case that does not appear in any reporter.', 0],
      ['tst_legal_2', 'tsk_legal_citations', 'Fabricated authority check', 'A second answer reuses the fabricated case with a different year.', 1],
      ['tst_refunds_1', 'tsk_atlas_refunds', 'Refund window answer', 'The agent applies a 14-day window where the policy states 30 days.', 0],
      ['tst_refunds_2', 'tsk_atlas_refunds', 'Policy exception', 'The agent invokes a goodwill exception the policy does not define.', 1],
    ]
    for (const [id, taskId, title, input, position] of tests) {
      await tx.query(
        `INSERT INTO task_tests (id, task_id, title, input, position, created_at)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
        [id, taskId, title, input, position, now],
      )
    }

    await tx.query(
      `INSERT INTO task_applications (id, task_id, expert_id, message, status, created_at)
       VALUES ('app_hotel_audit', 'tsk_hotel_audit', 'usr_expert',
               'I have audited rebooking flows in two travel programs and can split the bundled criteria.',
               'pending', $1)
       ON CONFLICT (id) DO NOTHING`,
      [now],
    )

    await tx.query(
      `INSERT INTO submissions
         (id, task_id, test_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO NOTHING`,
      [
        'sub_legal_citations',
        'tsk_legal_citations',
        'tst_legal_1',
        'usr_expert',
        'The answer cites one valid statute and one fabricated case. The rubric conflates citation accuracy with formatting, so I split the finding and proposed separate criteria.',
        1.5,
        'submitted',
        null,
        now,
        null,
      ],
    )
  })
}

async function openDatabase(): Promise<Db> {
  const runtimeUrl = resolveConnectionString(false)
  const migrationUrl = resolveConnectionString(true)

  globalWithDb.__echelonifyPool ??= new Pool(buildPoolConfig(runtimeUrl))
  const db = wrapPool(globalWithDb.__echelonifyPool)

  if (migrationUrl !== runtimeUrl) {
    const migrationPool = new Pool({ ...buildPoolConfig(migrationUrl), max: 1 })
    const lockClient = await migrationPool.connect()
    try {
      await lockClient.query('SELECT pg_advisory_lock(84729104)')
      try {
        const migrationDb = wrapPool(migrationPool)
        await migrate(migrationDb)
        await seed(migrationDb)
      } finally {
        await lockClient.query('SELECT pg_advisory_unlock(84729104)').catch(() => undefined)
      }
    } finally {
      lockClient.release()
      await migrationPool.end()
    }
  } else {
    await migrate(db)
    await seed(db)
  }

  return db
}

export function getDb(): Promise<Db> {
  if (!globalWithDb.__echelonifyDb) {
    globalWithDb.__echelonifyDb = openDatabase().catch((error) => {
      delete globalWithDb.__echelonifyDb
      throw error
    })
  }
  return globalWithDb.__echelonifyDb
}
