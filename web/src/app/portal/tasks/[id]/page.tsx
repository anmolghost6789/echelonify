import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Badge, Card, Field, buttonClass, inputClass, textareaClass } from '@/components/ui'
import { applyForTaskAction, submitTestAction } from '@/lib/actions'
import { requireExpert } from '@/lib/auth'
import { listCriteria } from '@/lib/catalog'
import { getDb } from '@/lib/db'
import { formatDate, formatDateTime, formatMoney } from '@/lib/format'
import type { ApplicationStatus, PortalTaskRow, SubmissionStatus } from '@/lib/types'

export const metadata = { title: 'Task detail' }

type TaskDetail = PortalTaskRow & {
  project_status: string
  application_status: ApplicationStatus | null
  application_message: string | null
}

type TestRow = {
  id: string
  title: string
  input: string
  position: number
  submission_id: string | null
  submission_status: SubmissionStatus | null
  summary: string | null
  hours: number | null
  review_note: string | null
  submitted_at: string | null
}

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ submitted?: string; applied?: string }>
}

export default async function TaskDetailPage({ params, searchParams }: PageProps) {
  const user = await requireExpert()
  const { id } = await params
  const query = await searchParams
  const database = await getDb()

  const task = database
    .prepare(
      `SELECT t.*, p.name AS project_name, p.client, p.status AS project_status,
              a.status AS application_status, a.message AS application_message
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN task_applications a ON a.task_id = t.id AND a.expert_id = ?
       WHERE t.id = ?`,
    )
    .get(user.id, id) as unknown as TaskDetail | undefined

  if (!task) notFound()

  const assigned = task.assignee_id === user.id
  const openForApplications = task.status === 'unassigned' && task.project_status === 'active'
  if (!assigned && !openForApplications) notFound()

  const criteria = listCriteria(database, task.project_id)
  const tests = database
    .prepare(
      `SELECT tt.id, tt.title, tt.input, tt.position,
              s.id AS submission_id, s.status AS submission_status, s.summary, s.hours,
              s.review_note, s.created_at AS submitted_at
       FROM task_tests tt
       LEFT JOIN submissions s ON s.test_id = tt.id AND s.expert_id = ?
       WHERE tt.task_id = ?
       ORDER BY tt.position, tt.created_at`,
    )
    .all(user.id, task.id) as unknown as TestRow[]

  const approvedTests = tests.filter((test) => test.submission_status === 'approved').length
  const status = assigned ? task.status : 'open'

  return (
    <div className="max-w-4xl">
      <Link href="/portal/tasks" className="text-[13px] text-muted hover:text-fg">
        ← Back to tasks
      </Link>

      {query.submitted ? (
        <p className="mt-5 rounded-control border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-200">
          Test submitted. An evaluation lead will review it.
        </p>
      ) : null}

      {query.applied ? (
        <p className="mt-5 rounded-control border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-200">
          Application submitted. An administrator will approve it before the task is assigned to you.
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Badge value={status} />
        <span className="text-[12px] text-faint">{task.domain}</span>
      </div>
      <h1 className="mt-3 text-balance text-[30px] font-semibold leading-tight tracking-[-0.03em] sm:text-[36px]">
        {task.title}
      </h1>
      <p className="mt-2 text-[14px] text-muted">
        {task.project_name} · {task.client}
      </p>

      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-faint">Rate</p>
          <p className="mt-1.5 text-[16px] font-medium">{formatMoney(task.rate_cents)}/hr</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-faint">Due</p>
          <p className="mt-1.5 text-[16px] font-medium">{formatDate(task.due_at)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-[0.14em] text-faint">{assigned ? 'Assigned' : 'Posted'}</p>
          <p className="mt-1.5 text-[16px] font-medium">{formatDate(task.created_at)}</p>
        </Card>
      </div>

      <Card className="mt-6 p-6">
        <h2 className="text-[17px] font-semibold">Task brief</h2>
        <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-muted">{task.brief}</p>
      </Card>

      {criteria.length > 0 ? (
        <Card className="mt-6 p-6">
          <h2 className="text-[17px] font-semibold">Rubric</h2>
          <p className="mt-1 text-[13px] text-muted">
            Score each criterion separately and flag any criterion that cannot be answered fairly.
          </p>
          <ul className="mt-4 flex flex-col gap-3">
            {criteria.map((criterion) => (
              <li key={criterion.id} className="border-t border-line pt-3 first:border-0 first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-muted">
                    {criterion.code}
                  </span>
                  <span className="text-[14px] font-medium">{criterion.label}</span>
                  <span className="text-[11px] text-faint">weight {criterion.weight}</span>
                </div>
                {criterion.description ? (
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{criterion.description}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold">Tests</h2>
          <span className="text-[12px] text-faint">
            {approvedTests} of {tests.length} approved
          </span>
        </div>
        {tests.length === 0 ? (
          <p className="mt-3 text-[13px] text-muted">No tests have been added to this task yet.</p>
        ) : (
          <div className="mt-4 flex flex-col gap-5">
            {tests.map((test, index) => {
              const submittable =
                assigned &&
                task.status !== 'approved' &&
                test.submission_status !== 'submitted' &&
                test.submission_status !== 'approved'

              return (
                <div key={test.id} className="border-t border-line pt-5 first:border-0 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[15px] font-medium">
                      {index + 1}. {test.title}
                    </p>
                    <Badge
                      value={test.submission_status ?? 'unassigned'}
                      label={test.submission_status ?? 'not submitted'}
                    />
                  </div>

                  {test.input ? (
                    <p className="mt-2 whitespace-pre-wrap rounded-control border border-line bg-white/[0.02] p-3 text-[13px] leading-relaxed text-muted">
                      {test.input}
                    </p>
                  ) : null}

                  {test.summary ? (
                    <div className="mt-3 rounded-control border border-line p-3">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-faint">
                        Your findings · {test.hours} hrs
                        {test.submitted_at ? ` · ${formatDateTime(test.submitted_at)}` : ''}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted">
                        {test.summary}
                      </p>
                      {test.review_note ? (
                        <p className="mt-2 text-[12px] text-amber-200">Review note: {test.review_note}</p>
                      ) : null}
                    </div>
                  ) : null}

                  {submittable ? (
                    <form action={submitTestAction} className="mt-4 flex flex-col gap-3">
                      <input type="hidden" name="taskId" value={task.id} />
                      <input type="hidden" name="testId" value={test.id} />
                      <Field label={test.submission_status ? 'Revised findings' : 'Findings'}>
                        <textarea
                          name="summary"
                          required
                          minLength={20}
                          defaultValue={test.summary ?? ''}
                          className={textareaClass}
                          placeholder="Describe the agent failures, any broken criteria, and your proposed rewrites for this test."
                        />
                      </Field>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <Field label="Hours worked" hint="Include calibration and note-writing time.">
                          <input
                            name="hours"
                            type="number"
                            required
                            min="0.25"
                            max="24"
                            step="0.25"
                            defaultValue={test.hours ?? 1}
                            className={inputClass}
                          />
                        </Field>
                        <button
                          type="submit"
                          className={buttonClass('primary', 'h-11 shrink-0 px-5 text-[13px] sm:mb-0')}
                        >
                          {test.submission_status ? 'Resubmit test' : 'Submit test'}
                        </button>
                      </div>
                    </form>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {!assigned && openForApplications ? (
        <Card className="mt-6 p-6">
          <h2 className="text-[17px] font-semibold">Apply for this task</h2>
          {task.application_status === 'pending' ? (
            <p className="mt-2 text-[13px] text-emerald-200">
              Application submitted. Waiting for an administrator to approve it.
            </p>
          ) : (
            <>
              <p className="mt-1 text-[13px] text-muted">
                An administrator reviews applications and assigns the task before work starts.
              </p>
              {task.application_status === 'declined' ? (
                <p className="mt-2 text-[13px] text-amber-200">
                  Your earlier application was declined. You can apply again while the task is open.
                </p>
              ) : null}
              <form action={applyForTaskAction} className="mt-4 flex flex-col gap-4">
                <input type="hidden" name="taskId" value={task.id} />
                <Field label="Note to the administrator" hint="Optional. Relevant experience or conflicts of interest.">
                  <textarea
                    name="message"
                    maxLength={1000}
                    className={textareaClass}
                    defaultValue={task.application_message ?? ''}
                  />
                </Field>
                <button type="submit" className={buttonClass('primary', 'h-12 w-full sm:w-auto sm:px-6')}>
                  Submit application
                </button>
              </form>
            </>
          )}
        </Card>
      ) : null}

      {task.status === 'approved' ? (
        <p className="mt-6 text-[13px] text-emerald-300">
          This task is approved and complete. It is included in your earnings summary.
        </p>
      ) : null}
    </div>
  )
}
