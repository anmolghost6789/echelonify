import Link from 'next/link'

import { Badge, Card, EmptyState, Field, buttonClass, inputClass } from '@/components/ui'
import { createProjectAction, deleteProjectAction, updateProjectAction } from '@/lib/actions'
import { requireAdmin } from '@/lib/auth'
import { getDb } from '@/lib/db'
import { formatDateTime } from '@/lib/format'
import type { ProjectRow } from '@/lib/types'

export const metadata = { title: 'Projects' }

type ProjectListRow = ProjectRow & { task_count: number; criterion_count: number }

export default async function AdminProjectsPage() {
  await requireAdmin()
  const database = await getDb()

  const projects = database
    .prepare(
      `SELECT p.id, p.name, p.client, p.status, p.created_at, p.updated_at,
              (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count,
              (SELECT COUNT(*) FROM rubric_criteria c WHERE c.project_id = p.id) AS criterion_count
       FROM projects p
       ORDER BY CASE p.status WHEN 'active' THEN 0 ELSE 1 END, p.name`,
    )
    .all() as unknown as ProjectListRow[]

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Administration</p>
      <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.03em]">Projects & rubrics</h1>
      <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
        A project groups the work for one client and owns the rubric experts are scored against. Archived
        projects stay readable but disappear from the new-task form.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <Card className="p-6">
          <h2 className="text-[17px] font-semibold">New project</h2>
          <form action={createProjectAction} className="mt-5 flex flex-col gap-4">
            <Field label="Name">
              <input name="name" required className={inputClass} placeholder="Cedarline claims evaluation" />
            </Field>
            <Field label="Client" hint="Synthetic names are used throughout the demo data.">
              <input name="client" className={inputClass} placeholder="Cedarline (synthetic)" />
            </Field>
            <button type="submit" className={buttonClass('primary', 'h-11 w-full')}>
              Create project
            </button>
          </form>
        </Card>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-semibold">All projects</h2>
            <span className="text-[12px] text-faint">{projects.length} total</span>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {projects.length === 0 ? (
              <EmptyState>No projects yet. Create one to start a rubric.</EmptyState>
            ) : (
              projects.map((project) => (
                <Card key={project.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[16px] font-medium">{project.name}</p>
                        <Badge value={project.status} />
                      </div>
                      <p className="mt-0.5 text-[12px] text-faint">
                        {project.client || 'No client named'} · {project.task_count}{' '}
                        {project.task_count === 1 ? 'task' : 'tasks'} · {project.criterion_count}{' '}
                        {project.criterion_count === 1 ? 'criterion' : 'criteria'}
                      </p>
                    </div>
                    <Link
                      href={`/admin/projects/${project.id}`}
                      className="text-[13px] text-accent hover:text-accent-2"
                    >
                      Open rubric →
                    </Link>
                  </div>

                  <form action={updateProjectAction} className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="projectId" value={project.id} />
                    <input
                      name="name"
                      defaultValue={project.name}
                      required
                      aria-label={`Name for ${project.name}`}
                      className={inputClass}
                    />
                    <input
                      name="client"
                      defaultValue={project.client}
                      aria-label={`Client for ${project.name}`}
                      placeholder="Client"
                      className={inputClass}
                    />
                    <select
                      name="status"
                      defaultValue={project.status}
                      aria-label={`Status for ${project.name}`}
                      className={inputClass}
                    >
                      <option value="active">Active</option>
                      <option value="archived">Archived</option>
                    </select>
                    <button type="submit" className={buttonClass('secondary', 'h-11 shrink-0 px-4 text-[13px]')}>
                      Save
                    </button>
                  </form>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] text-faint">
                      Updated {formatDateTime(project.updated_at ?? project.created_at)}
                    </p>
                    {project.task_count === 0 ? (
                      <form action={deleteProjectAction}>
                        <input type="hidden" name="projectId" value={project.id} />
                        <button
                          type="submit"
                          className={buttonClass('ghost', 'h-8 px-2 text-[12px]')}
                          aria-label={`Delete ${project.name}`}
                        >
                          Delete project
                        </button>
                      </form>
                    ) : (
                      <p className="text-[12px] text-faint">Projects with tasks can be archived, not deleted.</p>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
