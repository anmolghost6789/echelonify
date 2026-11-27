export type SqlParam = string | number | boolean | null

export type QueryResultRow = Record<string, unknown>

export type QueryResult<T extends QueryResultRow = QueryResultRow> = {
  rows: T[]
  rowCount: number
}

export interface DbExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: readonly SqlParam[],
  ): Promise<QueryResult<T>>
  exec(sql: string): Promise<void>
}

export interface Db extends DbExecutor {
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>
}

export class TransactionAbort<T> extends Error {
  readonly outcome: T
  constructor(outcome: T) {
    super('Transaction aborted')
    this.outcome = outcome
  }
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  db: DbExecutor,
  sql: string,
  params?: readonly SqlParam[],
): Promise<T | undefined> {
  const result = await db.query<T>(sql, params)
  return result.rows[0]
}

export async function queryAll<T extends QueryResultRow = QueryResultRow>(
  db: DbExecutor,
  sql: string,
  params?: readonly SqlParam[],
): Promise<T[]> {
  const result = await db.query<T>(sql, params)
  return result.rows
}

export function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const pgError = error as { code?: unknown; message?: unknown }
  if (pgError.code === '23505') return true
  return (
    typeof pgError.message === 'string' &&
    /duplicate key value violates unique constraint|unique constraint/i.test(pgError.message)
  )
}
