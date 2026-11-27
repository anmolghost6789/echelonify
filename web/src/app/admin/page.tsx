import Link from 'next/link'

import { Badge, Card, EmptyState, Stat, buttonClass } from '@/components/ui'
import { setExpertStatusAction } from '@/lib/actions'
import { requireAdmin } from '@/lib/auth'
import { getDb, queryAll, queryOne } from '@/lib/db'
import { formatDateTime, formatMoney } from '@/lib/format'

export const metadata = { title: 'Admin' }

export default async function AdminPage() {
  await requireAdmin()
  const database = await getDb()

  const expertCounts = (await queryOne<{ pending: number | null; active: number | null }>(
    database,
    `SELECT
       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END)::int AS pending,
       SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END)::int AS active
     FROM users WHERE role = 'expert'`,
  )) ?? { pending: 0, active: 0 }

  const taskCounts = (await queryOne<{
    unassigned: number | null
    assigned: number | null
    submitted: number | null
    approved: number | null
  }>(
    database,
    `SELECT
       SUM(CASE WHEN status = 'unassigned' THEN 1 ELSE 0 END)::int AS unassigned,
       SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END)::int AS assigned,
       SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END)::int AS submitted,
       SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END)::int AS approved
     FROM tasks`,
  )) ?? { unassigned: 0, assigned: 0, submitted: 0, approved: 0 }

  const exposure = (await queryOne<{ cents: number }>(
    database,
    `SELECT COALESCE(ROUND(SUM(s.hours * t.rate_cents)::numeric)::double precision, 0) AS cents
     FROM submissions s JOIN tasks t ON t.id = s.task_id
     WHERE s.status = 'approved'`,
  )) ?? { cents: 0 }

  const pendingExperts = await queryAll<{
    id: string
    name: string
    email: string
    created_at: string
    headline: string | null
    domains: string | null
  }>(
    database,
    `SELECT u.id, u.name, u.email, u.created_at, p.headline, p.domains
     FROM users u LEFT JOIN expert_profiles p ON p.user_id = u.id
     WHERE u.role = 'expert' AND u.status = 'pending'
     ORDER BY u.created_at ASC`,
  )

  const reviewQueue = await queryAll<{
    id: string
    created_at: string
    hours: number
    title: string
    rate_cents: number
    expert_name: string
  }>(
    database,
    `SELECT s.id, s.created_at, s.hours, t.title, t.rate_cents, u.name AS expert_name
     FROM submissions s
     JOIN tasks t ON t.id = s.task_id
     JOIN users u ON u.id = s.expert_id
     WHERE s.status = 'submitted'
     ORDER BY s.created_at ASC`,
  )

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Administration</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em] sm:text-[36px]">Evaluation operations</h1>
      <p className="mt-2 text-[14px] text-muted">
        Approve experts, assign work and review submissions before they are paid.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Pending experts" value={expertCounts.pending ?? 0} note="Awaiting approval" />
        <Stat label="Active experts" value={expertCounts.active ?? 0} note="Can receive tasks" />
        <Stat label="Open tasks" value={(taskCounts.unassigned ?? 0) + (taskCounts.assigned ?? 0)} note="Unassigned or in progress" />
        <Stat label="In review" value={taskCounts.submitted ?? 0} note="Submissions awaiting QA" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Stat label="Approved task value" value={formatMoney(exposure.cents)} note="Recorded, before payout processing" />
        <Stat label="Approved tasks" value={taskCounts.approved ?? 0} note="Completed evaluations" />
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[20px] font-semibold tracking-tight">Pending applications</h2>
            <Link href="/admin/experts" className="text-[13px] text-accent hover:text-accent-2">
              All experts →
            </Link>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {pendingExperts.length === 0 ? (
              <EmptyState>No applications waiting for review.</EmptyState>
            ) : (
              pendingExperts.slice(0, 4).map((expert) => (
                <Card key={expert.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-medium">{expert.name}</p>
                      <p className="text-[12px] text-faint">{expert.email}</p>
                    </div>
                    <form action={setExpertStatusAction}>
                      <input type="hidden" name="userId" value={expert.id} />
                      <input type="hidden" name="status" value="active" />
                      <button type="submit" className={buttonClass('primary', 'h-9 px-3.5 text-[12px]')}>
                        Approve
                      </button>
                    </form>
                  </div>
                  <p className="mt-3 text-[13px] text-muted">{expert.headline}</p>
                  <p className="mt-1 text-[12px] text-faint">{expert.domains}</p>
                </Card>
              ))
            )}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[20px] font-semibold tracking-tight">Review queue</h2>
            <Link href="/admin/submissions" className="text-[13px] text-accent hover:text-accent-2">
              All submissions →
            </Link>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {reviewQueue.length === 0 ? (
              <EmptyState>No submissions waiting for review.</EmptyState>
            ) : (
              reviewQueue.map((submission) => (
                <Card key={submission.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-medium leading-snug">{submission.title}</p>
                      <p className="mt-1 text-[12px] text-faint">
                        {submission.expert_name} · {submission.hours} hrs · {formatMoney(submission.rate_cents)}/hr
                      </p>
                    </div>
                    <Badge value="submitted" />
                  </div>
                  <p className="mt-3 text-[12px] text-faint">Submitted {formatDateTime(submission.created_at)}</p>
                </Card>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
