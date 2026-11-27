import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import type { StatusEntity, StatusEventRow } from './types'

export function recordStatusEvent(
  database: DatabaseSync,
  event: {
    entityType: StatusEntity
    entityId: string
    fromStatus: string | null
    toStatus: string
    actorId: string | null
    note?: string | null
    now?: string
  },
): void {
  database
    .prepare(
      `INSERT INTO status_events (id, entity_type, entity_id, from_status, to_status, actor_id, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      event.entityType,
      event.entityId,
      event.fromStatus,
      event.toStatus,
      event.actorId,
      event.note ?? null,
      event.now ?? new Date().toISOString(),
    )
}

export function archiveSubmissionRevision(
  database: DatabaseSync,
  previous: {
    id: string
    summary: string
    hours: number
    status: string
    review_note: string | null
    created_at: string
  },
  archivedAt: string,
): void {
  database
    .prepare(
      `INSERT INTO submission_revisions
         (id, submission_id, summary, hours, status, review_note, created_at, archived_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      previous.id,
      previous.summary,
      previous.hours,
      previous.status,
      previous.review_note,
      previous.created_at,
      archivedAt,
    )
}

export function listStatusEvents(
  database: DatabaseSync,
  entityType: StatusEntity,
  entityId: string,
): StatusEventRow[] {
  return database
    .prepare(
      `SELECT e.id, e.entity_type, e.entity_id, e.from_status, e.to_status, e.actor_id,
              u.name AS actor_name, e.note, e.created_at
       FROM status_events e
       LEFT JOIN users u ON u.id = e.actor_id
       WHERE e.entity_type = ? AND e.entity_id = ?
       ORDER BY e.created_at DESC, e.rowid DESC`,
    )
    .all(entityType, entityId) as unknown as StatusEventRow[]
}
