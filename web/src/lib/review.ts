import { queryAll, queryOne, TransactionAbort, type Db, type DbExecutor } from './db-types'
import { recordStatusEvent } from './history'
import { canApproveSubmission } from './permissions'
import type { SubmissionStatus, TaskStatus } from './types'

export type ReviewDecision = 'approve' | 'changes'

export type ReviewOutcome = { ok: true; taskId: string } | { ok: false; error: string }

type ReviewRow = {
  id: string
  task_id: string
  expert_id: string
  submission_status: SubmissionStatus
  task_status: TaskStatus
  assignee_id: string | null
}

function invalid(error: string): ReviewOutcome {
  return { ok: false, error }
}

/**
 * Derives the task status from its tests: any submission awaiting review keeps
 * the task in review, and the task is complete only when every test is approved.
 * Tasks without an assignee keep their current status.
 */
export async function refreshTaskStatus(database: DbExecutor, taskId: string): Promise<TaskStatus> {
  const task = await queryOne<{ status: TaskStatus; assignee_id: string | null }>(
    database,
    'SELECT status, assignee_id FROM tasks WHERE id = $1',
    [taskId],
  )
  if (!task || !task.assignee_id) return task?.status ?? 'assigned'

  const tests = await queryOne<{ count: number }>(
    database,
    'SELECT COUNT(*)::int AS count FROM task_tests WHERE task_id = $1',
    [taskId],
  )
  const submissions = await queryAll<{ status: SubmissionStatus }>(
    database,
    'SELECT status FROM submissions WHERE task_id = $1',
    [taskId],
  )

  const testCount = tests?.count ?? 0
  let status: TaskStatus = 'assigned'
  if (submissions.some((submission) => submission.status === 'submitted')) {
    status = 'submitted'
  } else if (
    testCount > 0 &&
    submissions.length === testCount &&
    submissions.every((submission) => submission.status === 'approved')
  ) {
    status = 'approved'
  }

  if (status !== task.status) {
    await database.query('UPDATE tasks SET status = $1 WHERE id = $2', [status, taskId])
  }
  return status
}

/**
 * Applies one admin decision to a test submission that is still awaiting review.
 * A task can have several tests, so reviews do not require the whole task to be
 * in review; the task status is recalculated afterwards. Reviewer identity and
 * every status change are recorded.
 */
export async function reviewSubmission(
  database: Db,
  input: { submissionId: string; decision: string; note: string; reviewerId: string; now?: string },
): Promise<ReviewOutcome> {
  if (input.decision !== 'approve' && input.decision !== 'changes') {
    return invalid('That review action is not valid.')
  }

  const note = input.note.trim()
  if (input.decision === 'changes' && !note) {
    return invalid('Explain the changes needed before returning a submission.')
  }

  const submission = await queryOne<ReviewRow>(
    database,
    `SELECT s.id, s.task_id, s.expert_id, s.status AS submission_status,
            t.status AS task_status, t.assignee_id
     FROM submissions s
     JOIN tasks t ON t.id = s.task_id
     WHERE s.id = $1`,
    [input.submissionId],
  )

  if (!submission) return invalid('Submission not found.')
  if (submission.submission_status !== 'submitted') {
    return invalid('This submission has already been reviewed.')
  }
  if (submission.task_status === 'approved') {
    return invalid('That task is already approved.')
  }

  const assignment = canApproveSubmission(submission.assignee_id, submission.expert_id)
  if (!assignment.ok) return invalid(assignment.error)

  const submissionStatus: SubmissionStatus = input.decision === 'approve' ? 'approved' : 'changes_requested'
  const now = input.now ?? new Date().toISOString()

  try {
    await database.transaction(async (tx) => {
      const reviewed = await tx.query(
        `UPDATE submissions
         SET status = $1, review_note = $2, reviewed_at = $3, reviewed_by = $4
         WHERE id = $5 AND status = 'submitted'`,
        [submissionStatus, note || null, now, input.reviewerId, submission.id],
      )

      if (reviewed.rowCount !== 1) {
        throw new TransactionAbort(invalid('This submission changed while you were reviewing it. Reload and try again.'))
      }

      await recordStatusEvent(tx, {
        entityType: 'submission',
        entityId: submission.id,
        fromStatus: 'submitted',
        toStatus: submissionStatus,
        actorId: input.reviewerId,
        note: note || null,
        now,
      })

      const taskStatus = await refreshTaskStatus(tx, submission.task_id)
      if (taskStatus !== submission.task_status) {
        await recordStatusEvent(tx, {
          entityType: 'task',
          entityId: submission.task_id,
          fromStatus: submission.task_status,
          toStatus: taskStatus,
          actorId: input.reviewerId,
          note: note || null,
          now,
        })
      }
    })
  } catch (error) {
    if (error instanceof TransactionAbort) {
      return error.outcome as ReviewOutcome
    }
    throw error
  }

  return { ok: true, taskId: submission.task_id }
}
