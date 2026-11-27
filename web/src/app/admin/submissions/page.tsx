import { Badge, Card, EmptyState, buttonClass, inputClass } from '@/components/ui'
import { reviewSubmissionAction } from '@/lib/actions'
import { requireAdmin } from '@/lib/auth'
import { getDb } from '@/lib/db'
import { formatDateTime, formatMoney } from '@/lib/format'
import type { SubmissionRevisionRow, SubmissionRow } from '@/lib/types'

export const metadata = { title: 'Submissions' }

export default async function AdminSubmissionsPage() {
  await requireAdmin()
  const database = await getDb()

  const submissions = database
    .prepare(
      `SELECT s.id, s.task_id, s.expert_id, s.summary, s.hours, s.status, s.review_note,
              s.created_at, s.reviewed_at, s.reviewed_by, t.title AS task_title, t.rate_cents,
              tt.title AS test_title, u.name AS expert_name, r.name AS reviewer_name
       FROM submissions s
       JOIN tasks t ON t.id = s.task_id
       LEFT JOIN task_tests tt ON tt.id = s.test_id
       JOIN users u ON u.id = s.expert_id
       LEFT JOIN users r ON r.id = s.reviewed_by
       ORDER BY CASE s.status WHEN 'submitted' THEN 0 ELSE 1 END, s.created_at DESC`,
    )
    .all() as unknown as SubmissionRow[]

  const revisions = database
    .prepare(
      `SELECT id, submission_id, summary, hours, status, review_note, created_at, archived_at
       FROM submission_revisions
       ORDER BY archived_at DESC`,
    )
    .all() as unknown as SubmissionRevisionRow[]

  const revisionsBySubmission = new Map<string, SubmissionRevisionRow[]>()
  for (const revision of revisions) {
    const list = revisionsBySubmission.get(revision.submission_id) ?? []
    list.push(revision)
    revisionsBySubmission.set(revision.submission_id, list)
  }

  const pending = submissions.filter((submission) => submission.status === 'submitted').length

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Administration</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em]">Submissions</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
        Review findings before they are counted as approved work. Requesting changes returns the task to the
        expert with your note attached, and every decision records who made it.
      </p>
      <p className="mt-3 text-[13px] text-faint">{pending} awaiting review</p>

      <div className="mt-8 flex flex-col gap-4">
        {submissions.length === 0 ? (
          <EmptyState>No submissions yet.</EmptyState>
        ) : (
          submissions.map((submission) => {
            const earlier = revisionsBySubmission.get(submission.id) ?? []
            return (
              <Card key={submission.id} className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge value={submission.status} />
                      <span className="text-[12px] text-faint">
                        {submission.expert_name} · {submission.hours} hrs · {formatMoney(submission.rate_cents)}
                        /hr
                      </span>
                    </div>
                    <h2 className="mt-2 text-[18px] font-semibold leading-snug">{submission.task_title}</h2>
                    <p className="mt-0.5 text-[13px] text-muted">
                      Test: {submission.test_title ?? 'Whole task'}
                    </p>
                    <p className="mt-1 text-[12px] text-faint">
                      Submitted {formatDateTime(submission.created_at)}
                      {submission.reviewed_at
                        ? ` · reviewed ${formatDateTime(submission.reviewed_at)}${
                            submission.reviewer_name ? ` by ${submission.reviewer_name}` : ''
                          }`
                        : ''}
                    </p>
                  </div>
                </div>

                <p className="mt-4 whitespace-pre-wrap text-[14px] leading-relaxed text-muted">
                  {submission.summary}
                </p>

                {submission.review_note ? (
                  <div className="mt-4 rounded-control border border-line bg-white/[0.03] p-4">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-faint">Review note</p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{submission.review_note}</p>
                  </div>
                ) : null}

                {earlier.length > 0 ? (
                  <details className="mt-4 rounded-control border border-line p-4">
                    <summary className="cursor-pointer text-[13px] text-muted">
                      {earlier.length} earlier {earlier.length === 1 ? 'submission' : 'submissions'}
                    </summary>
                    <div className="mt-3 flex flex-col gap-4">
                      {earlier.map((revision) => (
                        <div key={revision.id} className="border-t border-line pt-3 first:border-0 first:pt-0">
                          <p className="text-[11px] uppercase tracking-[0.14em] text-faint">
                            Submitted {formatDateTime(revision.created_at)} · {revision.hours} hrs ·{' '}
                            {revision.status.replaceAll('_', ' ')}
                          </p>
                          <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted">
                            {revision.summary}
                          </p>
                          {revision.review_note ? (
                            <p className="mt-1.5 text-[12px] text-faint">Note: {revision.review_note}</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}

                {submission.status === 'submitted' ? (
                  <form action={reviewSubmissionAction} className="mt-5 border-t border-line pt-5">
                    <input type="hidden" name="submissionId" value={submission.id} />
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-medium">Review note</span>
                      <input
                        name="note"
                        className={inputClass}
                        placeholder="Required when requesting changes; optional when approving."
                      />
                    </label>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <button
                        type="submit"
                        name="decision"
                        value="approve"
                        className={buttonClass('primary', 'h-10 px-4 text-[13px]')}
                      >
                        Approve submission
                      </button>
                      <button
                        type="submit"
                        name="decision"
                        value="changes"
                        className={buttonClass('secondary', 'h-10 px-4 text-[13px]')}
                      >
                        Request changes
                      </button>
                    </div>
                  </form>
                ) : null}
              </Card>
            )
          })
        )}
      </div>
    </div>
  )
}
