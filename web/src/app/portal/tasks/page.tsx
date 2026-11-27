import Link from 'next/link'

import { Badge, Card, EmptyState } from '@/components/ui'
import { requireExpert } from '@/lib/auth'
import { getDb } from '@/lib/db'
import { formatDate, formatMoney } from '@/lib/format'
import type { ApplicationStatus, PortalTaskRow } from '@/lib/types'

export const metadata = { title: 'My tasks' }

type OpenTaskRow = {
  id: string
  title: string
  domain: string
  due_at: string | null
  rate_cents: number
  project_name: string
  application_status: ApplicationStatus | null
}

export default async function PortalTasksPage() {
  const user = await requireExpert()
  const database = await getDb()

  const tasks = database
    .prepare(
      `SELECT t.*, p.name AS project_name, p.client,
              s.id AS submission_id, s.status AS submission_status, s.review_note
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN submissions s ON s.task_id = t.id
       WHERE t.assignee_id = ?
       ORDER BY t.created_at DESC`,
    )
    .all(user.id) as unknown as PortalTaskRow[]

  const openTasks = database
    .prepare(
      `SELECT t.id, t.title, t.domain, t.due_at, t.rate_cents, p.name AS project_name,
              a.status AS application_status
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN task_applications a ON a.task_id = t.id AND a.expert_id = ?
       WHERE t.status = 'unassigned' AND p.status = 'active'
       ORDER BY t.due_at IS NULL, t.due_at ASC`,
    )
    .all(user.id) as unknown as OpenTaskRow[]

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Expert portal</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em]">My tasks</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
        Submit findings and the hours worked for each assigned task. A senior lead reviews every submission
        before it is marked approved.
      </p>

      <div id="open" className="mt-8 flex items-center justify-between">
        <h2 className="text-[20px] font-semibold tracking-tight">Open tasks</h2>
        <span className="text-[12px] text-faint">{openTasks.length} available</span>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        Apply for a task and an administrator will review your application before it is assigned.
      </p>
      <div className="mt-4 grid gap-3">
        {openTasks.length === 0 ? (
          <EmptyState>No open tasks right now. New work appears here as it is published.</EmptyState>
        ) : (
          openTasks.map((task) => (
            <Link key={task.id} href={`/portal/tasks/${task.id}`} className="group">
              <Card className="flex flex-col gap-4 p-5 transition-colors group-hover:bg-surface-2/80 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={task.application_status ?? 'unassigned'} label={task.application_status ?? 'open'} />
                    <span className="text-[12px] text-faint">{task.domain}</span>
                  </div>
                  <p className="mt-2 text-[16px] font-medium leading-snug">{task.title}</p>
                  <p className="mt-1 text-[13px] text-muted">
                    {task.project_name} · due {formatDate(task.due_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-5 text-[13px] text-muted">
                  <span>{formatMoney(task.rate_cents)}/hr</span>
                  <span className="text-accent">{task.application_status ? 'View →' : 'Review & apply →'}</span>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>

      <h2 className="mt-10 text-[20px] font-semibold tracking-tight">Assigned to you</h2>
      <div className="mt-4 grid gap-3">
        {tasks.length === 0 ? (
          <EmptyState>No tasks yet. Work matched to your domains will appear here.</EmptyState>
        ) : (
          tasks.map((task) => (
            <Link key={task.id} href={`/portal/tasks/${task.id}`} className="group">
              <Card className="flex flex-col gap-4 p-5 transition-colors group-hover:bg-surface-2/80 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={task.submission_status ?? task.status} />
                    <span className="text-[12px] text-faint">{task.domain}</span>
                  </div>
                  <p className="mt-2 text-[16px] font-medium leading-snug">{task.title}</p>
                  <p className="mt-1 text-[13px] text-muted">
                    {task.project_name} · {task.client}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-5 text-[13px] text-muted">
                  <span>Due {formatDate(task.due_at)}</span>
                  <span>{formatMoney(task.rate_cents)}/hr</span>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
