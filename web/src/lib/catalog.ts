import { randomUUID } from 'node:crypto'

import { isUniqueConstraintError, queryAll, queryOne, type DbExecutor } from './db-types'
import type { ProjectStatus, RubricCriterionRow } from './types'

export type CatalogResult<T extends object = Record<string, never>> =
  | ({ ok: true } & T)
  | { ok: false; error: string }

const NAME_LIMIT = 120
const CLIENT_LIMIT = 120
const LABEL_LIMIT = 160
const DESCRIPTION_LIMIT = 600
const CODE_PATTERN = /^[A-Z][A-Z0-9-]{0,11}$/

function invalid(error: string): { ok: false; error: string } {
  return { ok: false, error }
}

function projectFields(input: { name: string; client: string }):
  | { ok: true; name: string; client: string }
  | { ok: false; error: string } {
  const name = input.name.trim()
  const client = input.client.trim()
  if (!name) return invalid('Give the project a name.')
  if (name.length > NAME_LIMIT || client.length > CLIENT_LIMIT) {
    return invalid('Keep the project name and client within 120 characters.')
  }
  return { ok: true, name, client }
}

function criterionFields(input: {
  code: string
  label: string
  description: string
  weight: number
}):
  | { ok: true; code: string; label: string; description: string; weight: number }
  | { ok: false; error: string } {
  const code = input.code.trim().toUpperCase()
  const label = input.label.trim()
  const description = input.description.trim()

  if (!CODE_PATTERN.test(code)) {
    return invalid('Use a short code such as E1 or S2 — letters, digits and dashes, starting with a letter.')
  }
  if (!label) return invalid('Give the criterion a label.')
  if (label.length > LABEL_LIMIT || description.length > DESCRIPTION_LIMIT) {
    return invalid('Keep the label within 160 characters and the description within 600.')
  }
  if (!Number.isInteger(input.weight) || input.weight < 1 || input.weight > 5) {
    return invalid('Choose a whole-number weight between 1 and 5.')
  }
  return { ok: true, code, label, description, weight: input.weight }
}

export async function createProject(
  database: DbExecutor,
  input: { name: string; client: string },
  now = new Date().toISOString(),
): Promise<CatalogResult<{ id: string }>> {
  const fields = projectFields(input)
  if (!fields.ok) return fields

  const id = `prj_${randomUUID()}`
  await database.query(
    `INSERT INTO projects (id, name, client, status, created_at, updated_at)
     VALUES ($1, $2, $3, 'active', $4, $5)`,
    [id, fields.name, fields.client, now, now],
  )
  return { ok: true, id }
}

export async function updateProject(
  database: DbExecutor,
  input: { id: string; name: string; client: string; status: ProjectStatus },
  now = new Date().toISOString(),
): Promise<CatalogResult<{ id: string }>> {
  const fields = projectFields(input)
  if (!fields.ok) return fields
  if (input.status !== 'active' && input.status !== 'archived') {
    return invalid('Choose a valid project status.')
  }

  const existing = await queryOne(database, 'SELECT id FROM projects WHERE id = $1', [input.id])
  if (!existing) return invalid('That project could not be found.')

  await database.query(
    'UPDATE projects SET name = $1, client = $2, status = $3, updated_at = $4 WHERE id = $5',
    [fields.name, fields.client, input.status, now, input.id],
  )
  return { ok: true, id: input.id }
}

/** Deleting is only allowed for empty projects; projects with work are archived. */
export async function deleteProject(database: DbExecutor, id: string): Promise<CatalogResult<{ id: string }>> {
  const project = await queryOne(database, 'SELECT id FROM projects WHERE id = $1', [id])
  if (!project) return invalid('That project could not be found.')

  const tasks = await queryOne<{ count: number }>(
    database,
    'SELECT COUNT(*)::int AS count FROM tasks WHERE project_id = $1',
    [id],
  )
  if ((tasks?.count ?? 0) > 0) {
    return invalid('This project still has tasks. Archive it instead of deleting it.')
  }

  await database.query('DELETE FROM rubric_criteria WHERE project_id = $1', [id])
  await database.query('DELETE FROM projects WHERE id = $1', [id])
  return { ok: true, id }
}

export async function createCriterion(
  database: DbExecutor,
  input: { projectId: string; code: string; label: string; description: string; weight: number },
  now = new Date().toISOString(),
): Promise<CatalogResult<{ id: string; projectId: string }>> {
  const fields = criterionFields(input)
  if (!fields.ok) return fields

  const project = await queryOne(database, 'SELECT id FROM projects WHERE id = $1', [input.projectId])
  if (!project) return invalid('That project could not be found.')

  const id = `crit_${randomUUID()}`
  try {
    await database.query(
      `INSERT INTO rubric_criteria (id, project_id, code, label, description, weight, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, input.projectId, fields.code, fields.label, fields.description, fields.weight, now],
    )
  } catch (error) {
    if (isUniqueConstraintError(error)) return invalid('That criterion code is already used in this project.')
    throw error
  }
  return { ok: true, id, projectId: input.projectId }
}

export async function updateCriterion(
  database: DbExecutor,
  input: { id: string; code: string; label: string; description: string; weight: number },
): Promise<CatalogResult<{ id: string; projectId: string }>> {
  const row = await queryOne<{ project_id: string }>(
    database,
    'SELECT project_id FROM rubric_criteria WHERE id = $1',
    [input.id],
  )
  if (!row) return invalid('That criterion could not be found.')

  const fields = criterionFields(input)
  if (!fields.ok) return fields

  try {
    await database.query(
      'UPDATE rubric_criteria SET code = $1, label = $2, description = $3, weight = $4 WHERE id = $5',
      [fields.code, fields.label, fields.description, fields.weight, input.id],
    )
  } catch (error) {
    if (isUniqueConstraintError(error)) return invalid('That criterion code is already used in this project.')
    throw error
  }
  return { ok: true, id: input.id, projectId: row.project_id }
}

export async function deleteCriterion(
  database: DbExecutor,
  id: string,
): Promise<CatalogResult<{ id: string; projectId: string }>> {
  const row = await queryOne<{ project_id: string }>(
    database,
    'SELECT project_id FROM rubric_criteria WHERE id = $1',
    [id],
  )
  if (!row) return invalid('That criterion could not be found.')

  await database.query('DELETE FROM rubric_criteria WHERE id = $1', [id])
  return { ok: true, id, projectId: row.project_id }
}

export function listCriteria(database: DbExecutor, projectId: string): Promise<RubricCriterionRow[]> {
  return queryAll<RubricCriterionRow>(
    database,
    `SELECT id, project_id, code, label, description, weight, created_at
     FROM rubric_criteria WHERE project_id = $1 ORDER BY code`,
    [projectId],
  )
}
