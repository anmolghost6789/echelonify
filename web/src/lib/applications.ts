import { randomUUID } from 'node:crypto'

import { queryAll, queryOne, TransactionAbort, type Db, type DbExecutor } from './db-types'
import { recordStatusEvent } from './history'
import type { ApplicationStatus, TaskStatus, UserStatus } from './types'

export type ApplicationOutcome =
  | { ok: true; applicationId: string; taskId: string }
  | { ok: false; error: string }

const MESSAGE_LIMIT = 1000

function invalid(error: string): { ok: false; error: string } {
  return { ok: false, error }
}

/** Declines every still-pending application for a task, with an audit event each. */
export async function closePendingApplications(
  database: DbExecutor,
  taskId: string,
  reviewerId: string,
  note: string,
  now = new Date().toISOString(),
): Promise<void> {
  const pending = await queryAll<{ id: string }>(
    database,
    "SELECT id FROM task_applications WHERE task_id = $1 AND status = 'pending'",
    [taskId],
  )

  for (const application of pending) {
    await database.query(
      "UPDATE task_applications SET status = 'declined', reviewed_by = $1, reviewed_at = $2 WHERE id = $3 AND status = 'pending'",
      [reviewerId, now, application.id],
    )
    await recordStatusEvent(database, {
      entityType: 'task_application',
      entityId: application.id,
      fromStatus: 'pending',
      toStatus: 'declined',
      actorId: reviewerId,
      note,
      now,
    })
  }
}

/** An active expert applies to an unassigned task in an active project. */
export async function applyForTask(
  database: DbExecutor,
  input: { taskId: string; expertId: string; message: string; now?: string },
): Promise<ApplicationOutcome> {
  const now = input.now ?? new Date().toISOString()
  const message = input.message.trim()
  if (message.length > MESSAGE_LIMIT) return invalid('Keep your application note within 1000 characters.')

  const task = await queryOne<{ id: string; status: TaskStatus; project_status: string }>(
    database,
    `SELECT t.id, t.status, p.status AS project_status
     FROM tasks t JOIN projects p ON p.id = t.project_id
     WHERE t.id = $1`,
    [input.taskId],
  )

  if (!task) return invalid('That task could not be found.')
  if (task.project_status !== 'active') return invalid('That project is not accepting applications.')
  if (task.status !== 'unassigned') return invalid('That task is already assigned.')

  const expert = await queryOne(
    database,
    "SELECT id FROM users WHERE id = $1 AND role = 'expert' AND status = 'active'",
    [input.expertId],
  )
  if (!expert) return invalid('Only active experts can apply for tasks.')

  const existing = await queryOne<{ id: string; status: ApplicationStatus }>(
    database,
    'SELECT id, status FROM task_applications WHERE task_id = $1 AND expert_id = $2',
    [input.taskId, input.expertId],
  )

  if (existing?.status === 'pending') return invalid('You have already applied for this task.')
  if (existing?.status === 'approved') return invalid('You are already assigned to this task.')

  if (existing) {
    await database.query(
      `UPDATE task_applications
       SET status = 'pending', message = $1, reviewed_by = NULL, reviewed_at = NULL, created_at = $2
       WHERE id = $3`,
      [message, now, existing.id],
    )
    await recordStatusEvent(database, {
      entityType: 'task_application',
      entityId: existing.id,
      fromStatus: 'declined',
      toStatus: 'pending',
      actorId: input.expertId,
      note: 'Reapplied after being declined.',
      now,
    })
    return { ok: true, applicationId: existing.id, taskId: input.taskId }
  }

  const applicationId = `app_${randomUUID()}`
  await database.query(
    `INSERT INTO task_applications (id, task_id, expert_id, message, status, created_at)
     VALUES ($1, $2, $3, $4, 'pending', $5)`,
    [applicationId, input.taskId, input.expertId, message, now],
  )
  await recordStatusEvent(database, {
    entityType: 'task_application',
    entityId: applicationId,
    fromStatus: null,
    toStatus: 'pending',
    actorId: input.expertId,
    note: 'Applied for an open task.',
    now,
  })

  return { ok: true, applicationId, taskId: input.taskId }
}

type ReviewRow = {
  id: string
  task_id: string
  expert_id: string
  application_status: ApplicationStatus
  task_status: TaskStatus
  expert_status: UserStatus
}

/**
 * Approving assigns the task to the applicant and declines the other pending
 * applications; declining leaves the task open. Both only work while the task is
 * still unassigned and the application is pending.
 */
export async function reviewApplication(
  database: Db,
  input: { applicationId: string; decision: string; reviewerId: string; now?: string },
): Promise<ApplicationOutcome> {
  if (input.decision !== 'approve' && input.decision !== 'decline') {
    return invalid('That application decision is not valid.')
  }

  const application = await queryOne<ReviewRow>(
    database,
    `SELECT a.id, a.task_id, a.expert_id, a.status AS application_status,
            t.status AS task_status, u.status AS expert_status
     FROM task_applications a
     JOIN tasks t ON t.id = a.task_id
     JOIN users u ON u.id = a.expert_id
     WHERE a.id = $1`,
    [input.applicationId],
  )

  if (!application) return invalid('That application could not be found.')
  if (application.application_status !== 'pending') return invalid('That application was already reviewed.')

  const now = input.now ?? new Date().toISOString()

  if (input.decision === 'decline') {
    await database.query(
      "UPDATE task_applications SET status = 'declined', reviewed_by = $1, reviewed_at = $2 WHERE id = $3 AND status = 'pending'",
      [input.reviewerId, now, application.id],
    )
    await recordStatusEvent(database, {
      entityType: 'task_application',
      entityId: application.id,
      fromStatus: 'pending',
      toStatus: 'declined',
      actorId: input.reviewerId,
      note: 'Application declined.',
      now,
    })
    return { ok: true, applicationId: application.id, taskId: application.task_id }
  }

  if (application.task_status !== 'unassigned') {
    return invalid('That task has already been assigned or submitted.')
  }
  if (application.expert_status !== 'active') {
    return invalid('That expert is no longer active, so the task cannot be assigned to them.')
  }

  try {
    await database.transaction(async (tx) => {
      const assigned = await tx.query(
        "UPDATE tasks SET assignee_id = $1, status = 'assigned' WHERE id = $2 AND status = 'unassigned'",
        [application.expert_id, application.task_id],
      )
      const approved = await tx.query(
        "UPDATE task_applications SET status = 'approved', reviewed_by = $1, reviewed_at = $2 WHERE id = $3 AND status = 'pending'",
        [input.reviewerId, now, application.id],
      )

      if (assigned.rowCount !== 1 || approved.rowCount !== 1) {
        throw new TransactionAbort(
          invalid('That task changed while you were reviewing applications. Reload and try again.'),
        )
      }

      await recordStatusEvent(tx, {
        entityType: 'task_application',
        entityId: application.id,
        fromStatus: 'pending',
        toStatus: 'approved',
        actorId: input.reviewerId,
        note: 'Application approved.',
        now,
      })
      await recordStatusEvent(tx, {
        entityType: 'task',
        entityId: application.task_id,
        fromStatus: 'unassigned',
        toStatus: 'assigned',
        actorId: input.reviewerId,
        note: 'Assigned through an expert application.',
        now,
      })
      await closePendingApplications(
        tx,
        application.task_id,
        input.reviewerId,
        'Task assigned to another applicant.',
        now,
      )
    })
  } catch (error) {
    if (error instanceof TransactionAbort) {
      return error.outcome as ApplicationOutcome
    }
    throw error
  }

  return { ok: true, applicationId: application.id, taskId: application.task_id }
}
