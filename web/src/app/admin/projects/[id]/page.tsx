import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Badge, Card, EmptyState, Field, buttonClass, inputClass, textareaClass } from '@/components/ui'
import { createCriterionAction, deleteCriterionAction, updateCriterionAction } from '@/lib/actions'
import { requireAdmin } from '@/lib/auth'
import { listCriteria } from '@/lib/catalog'
import { getDb, queryAll, queryOne } from '@/lib/db'
import { formatDate } from '@/lib/format'
import type { ProjectRow, TaskStatus } from '@/lib/types'

export const metadata = { title: 'Project rubric' }

type ProjectTaskRow = {
  id: string
  title: string
  status: TaskStatus
  due_at: string | null
  expert_name: string | null
}

const WEIGHTS = [1, 2, 3, 4, 5]

export default async function AdminProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const database = await getDb()

  const project = await queryOne<ProjectRow>(
    database,
    'SELECT id, name, client, status, created_at, updated_at FROM projects WHERE id = $1',
    [id],
  )
  if (!project) notFound()

  const criteria = await listCriteria(database, id)
  const tasks = await queryAll<ProjectTaskRow>(
    database,
    `SELECT t.id, t.title, t.status, t.due_at, u.name AS expert_name
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assignee_id
     WHERE t.project_id = $1
     ORDER BY t.created_at DESC`,
    [id],
  )

  return (
    <div className="max-w-4xl">
      <Link href="/admin/projects" className="text-[13px] text-muted hover:text-fg">
        ← Back to projects
      </Link>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Badge value={project.status} />
        <span className="text-[12px] text-faint">{project.client || 'No client named'}</span>
      </div>
      <h1 className="mt-3 text-[30px] font-semibold tracking-[-0.03em]">{project.name}</h1>

      <Card className="mt-7 p-6">
        <h2 className="text-[17px] font-semibold">Rubric</h2>
        <p className="mt-1 text-[13px] text-muted">
          Criteria are shared by every task in this project and shown to the expert alongside the brief.
        </p>

        <form action={createCriterionAction} className="mt-5 rounded-control border border-line p-4">
          <input type="hidden" name="projectId" value={project.id} />
          <div className="grid gap-3 sm:grid-cols-[90px_1fr_110px]">
            <Field label="Code">
              <input name="code" required maxLength={12} placeholder="E1" className={inputClass} />
            </Field>
            <Field label="Criterion">
              <input name="label" required maxLength={160} placeholder="Factual accuracy" className={inputClass} />
            </Field>
            <Field label="Weight">
              <select name="weight" defaultValue="1" className={inputClass}>
                {WEIGHTS.map((weight) => (
                  <option key={weight} value={weight}>
                    {weight}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Description" hint="What the expert should check, in one or two sentences.">
              <textarea name="description" maxLength={600} className={textareaClass} />
            </Field>
          </div>
          <button type="submit" className={buttonClass('primary', 'mt-4 h-10 px-4 text-[13px]')}>
            Add criterion
          </button>
        </form>

        <div className="mt-5 flex flex-col gap-3">
          {criteria.length === 0 ? (
            <EmptyState>No criteria yet. Add the first one above.</EmptyState>
          ) : (
            criteria.map((criterion) => (
              <div key={criterion.id} className="rounded-control border border-line p-4">
                <form action={updateCriterionAction} className="flex flex-col gap-3">
                  <input type="hidden" name="criterionId" value={criterion.id} />
                  <div className="grid gap-3 sm:grid-cols-[90px_1fr_110px]">
                    <Field label="Code">
                      <input
                        name="code"
                        required
                        maxLength={12}
                        defaultValue={criterion.code}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Criterion">
                      <input
                        name="label"
                        required
                        maxLength={160}
                        defaultValue={criterion.label}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Weight">
                      <select name="weight" defaultValue={String(criterion.weight)} className={inputClass}>
                        {WEIGHTS.map((weight) => (
                          <option key={weight} value={weight}>
                            {weight}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Description">
                    <textarea
                      name="description"
                      maxLength={600}
                      defaultValue={criterion.description}
                      className={textareaClass}
                    />
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="submit" className={buttonClass('secondary', 'h-9 px-3.5 text-[12px]')}>
                      Save criterion
                    </button>
                    <span className="text-[12px] text-faint">Added {formatDate(criterion.created_at)}</span>
                  </div>
                </form>
                <form action={deleteCriterionAction} className="mt-2">
                  <input type="hidden" name="criterionId" value={criterion.id} />
                  <button
                    type="submit"
                    className={buttonClass('ghost', 'h-8 px-2 text-[12px]')}
                    aria-label={`Delete criterion ${criterion.code}`}
                  >
                    Delete criterion
                  </button>
                </form>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card className="mt-6 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold">Tasks</h2>
          <span className="text-[12px] text-faint">{tasks.length} total</span>
        </div>
        <div className="mt-4 flex flex-col gap-3">
          {tasks.length === 0 ? (
            <EmptyState>No tasks in this project yet.</EmptyState>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 first:border-0 first:pt-0">
                <div>
                  <p className="text-[14px] font-medium">{task.title}</p>
                  <p className="text-[12px] text-faint">
                    {task.expert_name ?? 'Unassigned'} · due {formatDate(task.due_at)}
                  </p>
                </div>
                <Badge value={task.status} />
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  )
}
