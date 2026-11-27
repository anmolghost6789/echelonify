import { randomUUID } from 'node:crypto'
import { Pool, type PoolConfig } from 'pg'

import { createApiApp } from '../src/api'

type GlobalWithSubscribePool = typeof globalThis & {
  __echelonifyRootPool?: Pool
  __echelonifySubscribersReady?: Promise<void>
}
const globalForDb = globalThis as GlobalWithSubscribePool

function resolveConnectionString(): string | null {
  const candidates = [
    process.env.POSTGRES_URL,
    process.env.DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.SUPABASE_DB_URL,
  ]
  return candidates.find((value) => typeof value === 'string' && value.trim().length > 0)?.trim() ?? null
}

function buildPoolConfig(rawUrl: string): PoolConfig {
  const parsed = new URL(rawUrl)
  const sslMode = parsed.searchParams.get('sslmode')
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1'
  parsed.searchParams.delete('sslmode')
  parsed.searchParams.delete('ssl')
  const useSsl = sslMode === 'disable' ? false : !isLocal || Boolean(sslMode)

  return {
    connectionString: parsed.toString(),
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    max: 3,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  }
}

async function ensureSubscribersTable(pool: Pool): Promise<void> {
  if (!globalForDb.__echelonifySubscribersReady) {
    globalForDb.__echelonifySubscribersReady = (async () => {
      await pool.query(
        `CREATE TABLE IF NOT EXISTS subscribers (
           id TEXT PRIMARY KEY,
           email TEXT NOT NULL,
           created_at TEXT NOT NULL
         )`,
      )
      await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS subscribers_email_lower ON subscribers (LOWER(email))')
    })().catch((error) => {
      delete globalForDb.__echelonifySubscribersReady
      throw error
    })
  }
  await globalForDb.__echelonifySubscribersReady
}

async function saveSubscriber(email: string): Promise<{ demo?: boolean }> {
  const url = resolveConnectionString()
  if (!url) return { demo: true }

  globalForDb.__echelonifyRootPool ??= new Pool(buildPoolConfig(url))
  const pool = globalForDb.__echelonifyRootPool
  await ensureSubscribersTable(pool)
  await pool.query(
    `INSERT INTO subscribers (id, email, created_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (LOWER(email)) DO NOTHING`,
    [`sub_${randomUUID()}`, email, new Date().toISOString()],
  )
  return {}
}

const app = createApiApp({ onSubscribe: saveSubscriber })

export default {
  fetch: (request: Request) => app.fetch(request),
}
