import { Pool } from 'pg'

const rawUrl = (
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.SUPABASE_DB_URL ||
  ''
).trim()

if (!rawUrl) {
  console.error('Set POSTGRES_URL_NON_POOLING, POSTGRES_URL, or DATABASE_URL before running db:reset.')
  process.exit(1)
}

const parsed = new URL(rawUrl)
const sslMode = parsed.searchParams.get('sslmode')
const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1'
parsed.searchParams.delete('sslmode')
parsed.searchParams.delete('ssl')
const useSsl = sslMode === 'disable' ? false : !isLocal || Boolean(sslMode)

const pool = new Pool({
  connectionString: parsed.toString(),
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 1,
})

try {
  await pool.query(`
    DROP TABLE IF EXISTS
      status_events,
      submission_revisions,
      rate_limits,
      rubric_criteria,
      task_applications,
      submissions,
      task_tests,
      tasks,
      projects,
      expert_profiles,
      sessions,
      users,
      schema_migrations
    CASCADE
  `)
  console.log('Postgres tables dropped. They will be recreated, migrated and seeded on next request.')
} finally {
  await pool.end()
}
