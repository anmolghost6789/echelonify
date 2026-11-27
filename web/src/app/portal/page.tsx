import Link from 'next/link'

import { Badge, Card, EmptyState, Stat, buttonClass } from '@/components/ui'
import { requireExpert } from '@/lib/auth'
import { getDb, queryAll, queryOne } from '@/lib/db'
import { formatDate, formatMoney } from '@/lib/format'
import type { PortalTaskRow } from '@/lib/types'

export const metadata = { title: 'Expert portal' }

export default async function PortalPage() {
  const user = await requireExpert()
  const database = await getDb()

  const counts = (await queryOne<{ open: number | null; in_review: number | null; approved: number | null }>(
    database,
    `SELECT
       SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END)::int AS open,
       SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END)::int AS in_review,
       SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)::int AS approved
     FROM tasks WHERE assignee_id = $1`,
    [user.id],
  )) ?? { open: 0, in_review: 0, approved: 0 }

  const earnings = (await queryOne<{ cents: number }>(
    database,
    `SELECT COALESCE(ROUND(SUM(s.hours * t.rate_cents)::numeric)::double precision, 0) AS cents
     FROM submissions s JOIN tasks t ON t.id = s.task_id
     WHERE s.expert_id = $1 AND s.status = 'approved'`,
    [user.id],
  )) ?? { cents: 0 }

  const tasks = await queryAll<PortalTaskRow>(
    database,
    `SELECT t.*, p.name AS project_name, p.client,
            s.id AS submission_id, s.status AS submission_status, s.review_note
     FROM tasks t
     JOIN projects p ON p.id = t.project_id
     LEFT JOIN submissions s ON s.task_id = t.id
     WHERE t.assignee_id = $1
     ORDER BY CASE t.status WHEN 'assigned' THEN 0 WHEN 'submitted' THEN 1 ELSE 2 END, t.due_at ASC`,
    [user.id],
  )

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Expert portal</p>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em] sm:text-[36px]">
            Welcome back, {user.name}.
          </h1>
          <p className="mt-2 text-[14px] text-muted">Here is the work currently assigned to you.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/tasks#open" className={buttonClass('secondary', 'h-10 px-4 text-[13px]')}>
            Browse open tasks
          </Link>
          <Link href="/portal/tasks" className={buttonClass('ghost', 'h-10 px-4 text-[13px]')}>
            View all tasks
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Open tasks" value={counts.open ?? 0} note="Ready for submission" />
        <Stat label="In review" value={counts.in_review ?? 0} note="With an evaluation lead" />
        <Stat label="Approved" value={counts.approved ?? 0} note="Completed work" />
        <Stat label="Approved earnings" value={formatMoney(earnings.cents)} note="Before any payout processing" />
      </div>

      <div className="mt-10 flex items-center justify-between">
        <h2 className="text-[20px] font-semibold tracking-tight">Current work</h2>
      </div>

      <div className="mt-4 grid gap-3">
        {tasks.length === 0 ? (
          <EmptyState>No tasks have been assigned yet. New work will appear here.</EmptyState>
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
                    {task.project_name} · due {formatDate(task.due_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="text-[13px] text-muted">{formatMoney(task.rate_cents)}/hr</span>
                  <span className="text-[13px] text-accent">Open →</span>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  )
}
