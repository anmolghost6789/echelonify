import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { isUniqueConstraintError } from './db'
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

export function createProject(
  database: DatabaseSync,
  input: { name: string; client: string },
  now = new Date().toISOString(),
): CatalogResult<{ id: string }> {
  const fields = projectFields(input)
  if (!fields.ok) return fields

  const id = `prj_${randomUUID()}`
  database
    .prepare(
      `INSERT INTO projects (id, name, client, status, created_at, updated_at)
       VALUES (?, ?, ?, 'active', ?, ?)`,
    )
    .run(id, fields.name, fields.client, now, now)
  return { ok: true, id }
}

export function updateProject(
  database: DatabaseSync,
  input: { id: string; name: string; client: string; status: ProjectStatus },
  now = new Date().toISOString(),
): CatalogResult<{ id: string }> {
  const fields = projectFields(input)
  if (!fields.ok) return fields
  if (input.status !== 'active' && input.status !== 'archived') {
    return invalid('Choose a valid project status.')
  }

  const existing = database.prepare('SELECT id FROM projects WHERE id = ?').get(input.id)
  if (!existing) return invalid('That project could not be found.')

  database
    .prepare('UPDATE projects SET name = ?, client = ?, status = ?, updated_at = ? WHERE id = ?')
    .run(fields.name, fields.client, input.status, now, input.id)
  return { ok: true, id: input.id }
}

/** Deleting is only allowed for empty projects; projects with work are archived. */
export function deleteProject(database: DatabaseSync, id: string): CatalogResult<{ id: string }> {
  const project = database.prepare('SELECT id FROM projects WHERE id = ?').get(id)
  if (!project) return invalid('That project could not be found.')

  const tasks = database.prepare('SELECT COUNT(*) AS count FROM tasks WHERE project_id = ?').get(id) as {
    count: number
  }
  if (tasks.count > 0) {
    return invalid('This project still has tasks. Archive it instead of deleting it.')
  }

  database.prepare('DELETE FROM rubric_criteria WHERE project_id = ?').run(id)
  database.prepare('DELETE FROM projects WHERE id = ?').run(id)
  return { ok: true, id }
}

export function createCriterion(
  database: DatabaseSync,
  input: { projectId: string; code: string; label: string; description: string; weight: number },
  now = new Date().toISOString(),
): CatalogResult<{ id: string; projectId: string }> {
  const fields = criterionFields(input)
  if (!fields.ok) return fields

  const project = database.prepare('SELECT id FROM projects WHERE id = ?').get(input.projectId)
  if (!project) return invalid('That project could not be found.')

  const id = `crit_${randomUUID()}`
  try {
    database
      .prepare(
        `INSERT INTO rubric_criteria (id, project_id, code, label, description, weight, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, input.projectId, fields.code, fields.label, fields.description, fields.weight, now)
  } catch (error) {
    if (isUniqueConstraintError(error)) return invalid('That criterion code is already used in this project.')
    throw error
  }
  return { ok: true, id, projectId: input.projectId }
}

export function updateCriterion(
  database: DatabaseSync,
  input: { id: string; code: string; label: string; description: string; weight: number },
): CatalogResult<{ id: string; projectId: string }> {
  const row = database.prepare('SELECT project_id FROM rubric_criteria WHERE id = ?').get(input.id) as
    | { project_id: string }
    | undefined
  if (!row) return invalid('That criterion could not be found.')

  const fields = criterionFields(input)
  if (!fields.ok) return fields

  try {
    database
      .prepare('UPDATE rubric_criteria SET code = ?, label = ?, description = ?, weight = ? WHERE id = ?')
      .run(fields.code, fields.label, fields.description, fields.weight, input.id)
  } catch (error) {
    if (isUniqueConstraintError(error)) return invalid('That criterion code is already used in this project.')
    throw error
  }
  return { ok: true, id: input.id, projectId: row.project_id }
}

export function deleteCriterion(
  database: DatabaseSync,
  id: string,
): CatalogResult<{ id: string; projectId: string }> {
  const row = database.prepare('SELECT project_id FROM rubric_criteria WHERE id = ?').get(id) as
    | { project_id: string }
    | undefined
  if (!row) return invalid('That criterion could not be found.')

  database.prepare('DELETE FROM rubric_criteria WHERE id = ?').run(id)
  return { ok: true, id, projectId: row.project_id }
}

export function listCriteria(database: DatabaseSync, projectId: string): RubricCriterionRow[] {
  return database
    .prepare(
      `SELECT id, project_id, code, label, description, weight, created_at
       FROM rubric_criteria WHERE project_id = ? ORDER BY code`,
    )
    .all(projectId) as unknown as RubricCriterionRow[]
}
