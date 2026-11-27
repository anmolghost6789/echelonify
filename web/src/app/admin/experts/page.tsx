import { Badge, Card, buttonClass } from '@/components/ui'
import { setExpertStatusAction } from '@/lib/actions'
import { requireAdmin } from '@/lib/auth'
import { getDb } from '@/lib/db'
import { formatDate, formatDateTime, formatMoney } from '@/lib/format'
import type { UserStatus } from '@/lib/types'

export const metadata = { title: 'Experts' }

type ExpertDirectoryRow = {
  id: string
  name: string
  email: string
  status: UserStatus
  created_at: string
  headline: string | null
  domains: string | null
  rate_cents: number | null
  last_to_status: string | null
  last_event_at: string | null
  last_actor: string | null
}

export default async function AdminExpertsPage() {
  await requireAdmin()
  const database = await getDb()

  const experts = database
    .prepare(
      `SELECT u.id, u.name, u.email, u.status, u.created_at,
              p.headline, p.domains, p.rate_cents,
              e.to_status AS last_to_status, e.created_at AS last_event_at, actor.name AS last_actor
       FROM users u
       LEFT JOIN expert_profiles p ON p.user_id = u.id
       LEFT JOIN status_events e ON e.id = (
         SELECT id FROM status_events
         WHERE entity_type = 'user' AND entity_id = u.id
         ORDER BY created_at DESC, rowid DESC
         LIMIT 1
       )
       LEFT JOIN users actor ON actor.id = e.actor_id
       WHERE u.role = 'expert'
       ORDER BY CASE u.status
                  WHEN 'pending' THEN 0
                  WHEN 'active' THEN 1
                  WHEN 'suspended' THEN 2
                  ELSE 3
                END,
                u.name ASC`,
    )
    .all() as unknown as ExpertDirectoryRow[]

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Administration</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em]">Experts</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
        Applications start as pending and cannot sign in. Approving activates the account, rejecting closes an
        application, and suspending revokes portal access and existing sessions. Every change is recorded.
      </p>

      <div className="mt-8 flex flex-col gap-3">
        {experts.map((expert) => (
          <Card key={expert.id} className="p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[16px] font-medium">{expert.name}</p>
                  <Badge value={expert.status} />
                </div>
                <p className="mt-0.5 text-[12px] text-faint">{expert.email}</p>
                <p className="mt-3 text-[14px] text-muted">{expert.headline ?? 'No profile headline yet'}</p>
                <p className="mt-1 text-[12px] text-faint">
                  {expert.domains ?? 'No domains listed'} · applied {formatDate(expert.created_at)}
                  {expert.rate_cents ? ` · ${formatMoney(expert.rate_cents)}/hr` : ''}
                </p>
                {expert.last_event_at ? (
                  <p className="mt-2 text-[12px] text-faint">
                    Last change: {expert.last_to_status?.replaceAll('_', ' ')} ·{' '}
                    {formatDateTime(expert.last_event_at)}
                    {expert.last_actor ? ` by ${expert.last_actor}` : ' by the applicant'}
                  </p>
                ) : null}
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                {expert.status !== 'active' ? (
                  <form action={setExpertStatusAction}>
                    <input type="hidden" name="userId" value={expert.id} />
                    <input type="hidden" name="status" value="active" />
                    <button type="submit" className={buttonClass('primary', 'h-9 px-3.5 text-[12px]')}>
                      {expert.status === 'rejected' ? 'Reconsider' : 'Approve'}
                    </button>
                  </form>
                ) : null}
                {expert.status === 'active' ? (
                  <form action={setExpertStatusAction}>
                    <input type="hidden" name="userId" value={expert.id} />
                    <input type="hidden" name="status" value="suspended" />
                    <button type="submit" className={buttonClass('danger', 'h-9 px-3.5 text-[12px]')}>
                      Suspend
                    </button>
                  </form>
                ) : null}
                {expert.status === 'pending' || expert.status === 'suspended' ? (
                  <form action={setExpertStatusAction}>
                    <input type="hidden" name="userId" value={expert.id} />
                    <input type="hidden" name="status" value="rejected" />
                    <button type="submit" className={buttonClass('ghost', 'h-9 px-3.5 text-[12px]')}>
                      {expert.status === 'pending' ? 'Reject application' : 'Archive'}
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
