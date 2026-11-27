import { randomUUID } from 'node:crypto'

import { queryAll, type DbExecutor } from './db-types'
import type { StatusEntity, StatusEventRow } from './types'

export async function recordStatusEvent(
  database: DbExecutor,
  event: {
    entityType: StatusEntity
    entityId: string
    fromStatus: string | null
    toStatus: string
    actorId: string | null
    note?: string | null
    now?: string
  },
): Promise<void> {
  await database.query(
    `INSERT INTO status_events (id, entity_type, entity_id, from_status, to_status, actor_id, note, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      randomUUID(),
      event.entityType,
      event.entityId,
      event.fromStatus,
      event.toStatus,
      event.actorId,
      event.note ?? null,
      event.now ?? new Date().toISOString(),
    ],
  )
}

export async function archiveSubmissionRevision(
  database: DbExecutor,
  previous: {
    id: string
    summary: string
    hours: number
    status: string
    review_note: string | null
    created_at: string
  },
  archivedAt: string,
): Promise<void> {
  await database.query(
    `INSERT INTO submission_revisions
       (id, submission_id, summary, hours, status, review_note, created_at, archived_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      randomUUID(),
      previous.id,
      previous.summary,
      previous.hours,
      previous.status,
      previous.review_note,
      previous.created_at,
      archivedAt,
    ],
  )
}

export function listStatusEvents(
  database: DbExecutor,
  entityType: StatusEntity,
  entityId: string,
): Promise<StatusEventRow[]> {
  return queryAll<StatusEventRow>(
    database,
    `SELECT e.id, e.entity_type, e.entity_id, e.from_status, e.to_status, e.actor_id,
            u.name AS actor_name, e.note, e.created_at
     FROM status_events e
     LEFT JOIN users u ON u.id = e.actor_id
     WHERE e.entity_type = $1 AND e.entity_id = $2
     ORDER BY e.created_at DESC, e.seq DESC`,
    [entityType, entityId],
  )
}
