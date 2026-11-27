import Link from 'next/link'

import { Badge, Card, Field, buttonClass, inputClass, textareaClass } from '@/components/ui'
import {
  addTaskTestAction,
  assignTaskAction,
  createTaskAction,
  reviewApplicationAction,
} from '@/lib/actions'
import { requireAdmin } from '@/lib/auth'
import { getDb } from '@/lib/db'
import { formatDate, formatMoney } from '@/lib/format'
import type { ProjectRow, TaskStatus } from '@/lib/types'

export const metadata = { title: 'Tasks' }

type PendingApplicationRow = {
  id: string
  task_id: string
  message: string
  created_at: string
  expert_name: string
  headline: string | null
}

type AdminTaskRow = {
  id: string
  title: string
  domain: string
  status: TaskStatus
  rate_cents: number
  due_at: string | null
  project_id: string
  project_name: string
  criterion_count: number
  test_count: number
  assignee_id: string | null
  expert_name: string | null
}

export default async function AdminTasksPage() {
  await requireAdmin()
  const database = await getDb()

  const projects = database
    .prepare("SELECT id, name, client, status, created_at FROM projects WHERE status = 'active' ORDER BY name")
    .all() as unknown as ProjectRow[]

  const experts = database
    .prepare("SELECT id, name FROM users WHERE role = 'expert' AND status = 'active' ORDER BY name")
    .all() as unknown as Array<{ id: string; name: string }>

  const tasks = database
    .prepare(
      `SELECT t.id, t.title, t.domain, t.status, t.rate_cents, t.due_at, t.project_id,
              p.name AS project_name, u.name AS expert_name, t.assignee_id,
              (SELECT COUNT(*) FROM rubric_criteria c WHERE c.project_id = p.id) AS criterion_count,
              (SELECT COUNT(*) FROM task_tests tt WHERE tt.task_id = t.id) AS test_count
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assignee_id
       ORDER BY CASE t.status WHEN 'submitted' THEN 0 WHEN 'unassigned' THEN 1 WHEN 'assigned' THEN 2 ELSE 3 END,
                t.created_at DESC`,
    )
    .all() as unknown as AdminTaskRow[]

  const applications = database
    .prepare(
      `SELECT a.id, a.task_id, a.message, a.created_at, u.name AS expert_name, p.headline
       FROM task_applications a
       JOIN users u ON u.id = a.expert_id
       LEFT JOIN expert_profiles p ON p.user_id = u.id
       WHERE a.status = 'pending'
       ORDER BY a.created_at ASC`,
    )
    .all() as unknown as PendingApplicationRow[]

  const applicationsByTask = new Map<string, PendingApplicationRow[]>()
  for (const application of applications) {
    const list = applicationsByTask.get(application.task_id) ?? []
    list.push(application)
    applicationsByTask.set(application.task_id, list)
  }

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Administration</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em]">Tasks</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
        Create a task, scope it to a project and assign it to an active expert. Unassigned tasks stay in the
        queue until someone is matched, and open tasks can be reassigned or released.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <Card className="p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold">New task</h2>
            <Link href="/admin/projects" className="text-[12px] text-accent hover:text-accent-2">
              Rubrics →
            </Link>
          </div>
          <form action={createTaskAction} className="mt-5 flex flex-col gap-4">
            <Field label="Title">
              <input name="title" required className={inputClass} placeholder="Review rebooking conversation" />
            </Field>
            <Field label="Domain">
              <input name="domain" required className={inputClass} placeholder="Travel booking" />
            </Field>
            <Field label="Project">
              <select name="projectId" required className={inputClass} defaultValue={projects[0]?.id ?? ''}>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assign to" hint="Leave unassigned to keep it in the queue.">
              <select name="assigneeId" className={inputClass} defaultValue="">
                <option value="">Unassigned</option>
                {experts.map((expert) => (
                  <option key={expert.id} value={expert.id}>
                    {expert.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rate (USD/hr)">
                <input name="rate" type="number" min="0" max="1000" step="1" defaultValue="75" className={inputClass} />
              </Field>
              <Field label="Due date">
                <input name="dueAt" type="date" className={inputClass} />
              </Field>
            </div>
            <Field label="Brief">
              <textarea
                name="brief"
                className={textareaClass}
                placeholder="What the expert should assess, which criteria apply, and what a complete submission includes."
              />
            </Field>
            <Field label="Tests" hint="One row per test. Blank rows are ignored; leave all blank for a single test.">
              <div className="flex flex-col gap-2">
                {[0, 1, 2].map((index) => (
                  <input
                    key={index}
                    name="tests"
                    className={inputClass}
                    placeholder={`Test ${index + 1} title`}
                    aria-label={`Test ${index + 1} title`}
                  />
                ))}
              </div>
            </Field>
            <button type="submit" className={buttonClass('primary', 'h-11 w-full')}>
              Create task
            </button>
          </form>
        </Card>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold">All tasks</h2>
            <span className="text-[12px] text-faint">{tasks.length} total</span>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {tasks.map((task) => (
              <Card key={task.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge value={task.status} />
                  <span className="text-[12px] text-faint">{task.domain}</span>
                </div>
                <p className="mt-2 text-[15px] font-medium leading-snug">{task.title}</p>
                <p className="mt-1 text-[12px] text-faint">
                  {task.project_name} · {task.expert_name ?? 'Unassigned'} · due {formatDate(task.due_at)}
                </p>
                <p className="mt-2 text-[13px] text-muted">
                  {formatMoney(task.rate_cents)}/hr · {task.test_count} {task.test_count === 1 ? 'test' : 'tests'}
                </p>
                <Link
                  href={`/admin/projects/${task.project_id}`}
                  className="mt-1 inline-block text-[12px] text-accent hover:text-accent-2"
                >
                  {task.criterion_count === 0
                    ? 'No rubric criteria yet →'
                    : `${task.criterion_count} ${task.criterion_count === 1 ? 'criterion' : 'criteria'} →`}
                </Link>

                {task.status === 'unassigned' || task.status === 'assigned' ? (
                  <form action={assignTaskAction} className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="taskId" value={task.id} />
                    <select
                      name="assigneeId"
                      defaultValue={task.assignee_id ?? ''}
                      className={inputClass}
                      aria-label={`Assignee for ${task.title}`}
                    >
                      <option value="">Unassigned</option>
                      {task.assignee_id && !experts.some((expert) => expert.id === task.assignee_id) ? (
                        <option value={task.assignee_id}>
                          {task.expert_name ?? 'Current assignee'} (not active)
                        </option>
                      ) : null}
                      {experts.map((expert) => (
                        <option key={expert.id} value={expert.id}>
                          {expert.name}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className={buttonClass('secondary', 'h-11 shrink-0 px-4 text-[13px]')}>
                      Save assignment
                    </button>
                  </form>
                ) : null}

                {task.status === 'unassigned' && (applicationsByTask.get(task.id)?.length ?? 0) > 0 ? (
                  <div className="mt-3 rounded-control border border-line p-3">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-faint">
                      {applicationsByTask.get(task.id)?.length} application
                      {(applicationsByTask.get(task.id)?.length ?? 0) === 1 ? '' : 's'}
                    </p>
                    <div className="mt-2 flex flex-col gap-3">
                      {applicationsByTask.get(task.id)?.map((application) => (
                        <div key={application.id} className="border-t border-line pt-2.5 first:border-0 first:pt-0">
                          <p className="text-[13px] font-medium">{application.expert_name}</p>
                          <p className="text-[12px] text-faint">{application.headline ?? 'No profile headline'}</p>
                          {application.message ? (
                            <p className="mt-1 text-[13px] leading-relaxed text-muted">{application.message}</p>
                          ) : null}
                          <div className="mt-2 flex flex-wrap gap-2">
                            <form action={reviewApplicationAction}>
                              <input type="hidden" name="applicationId" value={application.id} />
                              <input type="hidden" name="decision" value="approve" />
                              <button type="submit" className={buttonClass('primary', 'h-8 px-3 text-[12px]')}>
                                Approve &amp; assign
                              </button>
                            </form>
                            <form action={reviewApplicationAction}>
                              <input type="hidden" name="applicationId" value={application.id} />
                              <input type="hidden" name="decision" value="decline" />
                              <button type="submit" className={buttonClass('ghost', 'h-8 px-3 text-[12px]')}>
                                Decline
                              </button>
                            </form>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {task.status === 'unassigned' || task.status === 'assigned' ? (
                  <form action={addTaskTestAction} className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
                    <input type="hidden" name="taskId" value={task.id} />
                    <input
                      name="title"
                      required
                      maxLength={160}
                      className={inputClass}
                      placeholder="Add another test to this task"
                      aria-label={`New test title for ${task.title}`}
                    />
                    <textarea
                      name="input"
                      maxLength={2000}
                      className={textareaClass}
                      placeholder="Optional transcript or input for the test"
                      aria-label={`New test input for ${task.title}`}
                    />
                    <button
                      type="submit"
                      className={buttonClass('secondary', 'h-9 self-start px-3.5 text-[12px]')}
                    >
                      Add test
                    </button>
                  </form>
                ) : null}
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
