import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { ProjectStatus } from './types'
import {
  createCriterion,
  createProject,
  deleteCriterion,
  deleteProject,
  listCriteria,
  updateCriterion,
  updateProject,
} from './catalog'
import { createTestDb, insertTask } from './test-support'

function setup() {
  const database = createTestDb()
  const project = createProject(database, { name: 'Cedarline evaluation', client: 'Cedarline' })
  if (!project.ok) throw new Error(project.error)
  return { database, projectId: project.id }
}

test('creating a project trims its fields and starts it active', () => {
  const { database, projectId } = setup()

  const row = database.prepare('SELECT name, client, status, updated_at FROM projects WHERE id = ?').get(projectId) as {
    name: string
    client: string
    status: string
    updated_at: string | null
  }

  assert.equal(row.name, 'Cedarline evaluation')
  assert.equal(row.client, 'Cedarline')
  assert.equal(row.status, 'active')
  assert.ok(row.updated_at)
})

test('a project needs a name and bounded fields', () => {
  const { database } = setup()

  assert.equal(createProject(database, { name: '   ', client: 'Cedarline' }).ok, false)
  assert.equal(createProject(database, { name: 'x'.repeat(121), client: '' }).ok, false)
  assert.equal(createProject(database, { name: 'Valid', client: 'x'.repeat(121) }).ok, false)
})

test('updating a project changes its details and status', () => {
  const { database, projectId } = setup()

  const outcome = updateProject(database, {
    id: projectId,
    name: '  Cedarline audit  ',
    client: 'Cedarline claims',
    status: 'archived',
  })
  assert.equal(outcome.ok, true)

  const row = database.prepare('SELECT name, client, status FROM projects WHERE id = ?').get(projectId) as {
    name: string
    client: string
    status: string
  }
  assert.deepEqual({ ...row }, { name: 'Cedarline audit', client: 'Cedarline claims', status: 'archived' })
})

test('updating rejects an unknown status or missing project', () => {
  const { database, projectId } = setup()

  assert.equal(
    updateProject(database, { id: projectId, name: 'Keep', client: '', status: 'deleted' as ProjectStatus }).ok,
    false,
  )
  assert.equal(updateProject(database, { id: 'prj_missing', name: 'Keep', client: '', status: 'active' }).ok, false)
})

test('deleting an empty project removes its rubric', () => {
  const { database, projectId } = setup()
  createCriterion(database, { projectId, code: 'E1', label: 'Accuracy', description: '', weight: 3 })

  assert.equal(deleteProject(database, projectId).ok, true)
  assert.equal(listCriteria(database, projectId).length, 0)
  assert.equal(
    (database.prepare('SELECT COUNT(*) AS count FROM projects WHERE id = ?').get(projectId) as { count: number })
      .count,
    0,
  )
})

test('a project with tasks cannot be deleted', () => {
  const { database, projectId } = setup()
  insertTask(database, { id: 'tsk_1', projectId })

  const outcome = deleteProject(database, projectId)

  assert.equal(outcome.ok, false)
  assert.match(outcome.ok ? '' : outcome.error, /archive/i)
  assert.equal(
    (database.prepare('SELECT COUNT(*) AS count FROM projects WHERE id = ?').get(projectId) as { count: number })
      .count,
    1,
  )
})

test('a criterion is stored with a normalised code and its rubric position', () => {
  const { database, projectId } = setup()

  const outcome = createCriterion(database, {
    projectId,
    code: ' e1 ',
    label: ' Factual accuracy ',
    description: 'Only count unsupported claims.',
    weight: 4,
  })
  assert.equal(outcome.ok, true)

  const criteria = listCriteria(database, projectId)
  assert.deepEqual(
    criteria.map((criterion) => ({ code: criterion.code, label: criterion.label, weight: criterion.weight })),
    [{ code: 'E1', label: 'Factual accuracy', weight: 4 }],
  )
})

test('criterion codes are unique within a project but not across projects', () => {
  const { database, projectId } = setup()
  const other = createProject(database, { name: 'Atlas audit', client: 'Atlas' })
  if (!other.ok) throw new Error(other.error)

  assert.equal(createCriterion(database, { projectId, code: 'E1', label: 'Accuracy', description: '', weight: 1 }).ok, true)
  assert.equal(createCriterion(database, { projectId, code: 'e1', label: 'Duplicate', description: '', weight: 1 }).ok, false)
  assert.equal(
    createCriterion(database, { projectId: other.id, code: 'E1', label: 'Accuracy', description: '', weight: 1 }).ok,
    true,
  )
})

test('invalid criterion fields are rejected', () => {
  const { database, projectId } = setup()

  assert.equal(createCriterion(database, { projectId, code: '1E', label: 'Label', description: '', weight: 1 }).ok, false)
  assert.equal(createCriterion(database, { projectId, code: 'E1', label: '  ', description: '', weight: 1 }).ok, false)
  assert.equal(createCriterion(database, { projectId, code: 'E1', label: 'Label', description: '', weight: 0 }).ok, false)
  assert.equal(createCriterion(database, { projectId, code: 'E1', label: 'Label', description: '', weight: 2.5 }).ok, false)
  assert.equal(createCriterion(database, { projectId, code: 'E1', label: 'Label', description: '', weight: 6 }).ok, false)
  assert.equal(
    createCriterion(database, { projectId: 'prj_missing', code: 'E1', label: 'Label', description: '', weight: 1 }).ok,
    false,
  )
})

test('a criterion can be edited and deleted', () => {
  const { database, projectId } = setup()
  const created = createCriterion(database, {
    projectId,
    code: 'E1',
    label: 'Accuracy',
    description: '',
    weight: 2,
  })
  if (!created.ok) throw new Error(created.error)

  const updated = updateCriterion(database, {
    id: created.id,
    code: 'E2',
    label: 'Policy citation',
    description: 'Cites the right clause.',
    weight: 5,
  })
  assert.equal(updated.ok, true)
  const [criterion] = listCriteria(database, projectId)
  assert.equal(criterion.code, 'E2')
  assert.equal(criterion.label, 'Policy citation')
  assert.equal(criterion.description, 'Cites the right clause.')
  assert.equal(criterion.weight, 5)

  assert.equal(deleteCriterion(database, created.id).ok, true)
  assert.equal(listCriteria(database, projectId).length, 0)
  assert.equal(updateCriterion(database, { id: created.id, code: 'E3', label: 'Gone', description: '', weight: 1 }).ok, false)
  assert.equal(deleteCriterion(database, created.id).ok, false)
})
