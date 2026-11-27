'use server'

import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { applyForTask, closePendingApplications, reviewApplication } from './applications'
import { createSession, destroySession, requireAdmin, requireExpert } from './auth'
import {
  createCriterion,
  createProject,
  deleteCriterion,
  deleteProject,
  updateCriterion,
  updateProject,
} from './catalog'
import { authenticate } from './credentials'
import { getDb, isUniqueConstraintError } from './db'
import { archiveSubmissionRevision, recordStatusEvent } from './history'
import { hashPassword } from './password'
import { canAssignTask, canSubmitTest, canTransitionExpertStatus } from './permissions'
import { clearRateLimit, consumeRateLimit, purgeStaleRateLimits } from './rate-limit'
import { safeNextPath } from './redirects'
import { clientKey } from './request'
import { refreshTaskStatus, reviewSubmission } from './review'
import { deleteExpiredSessions, deleteSessionsForUser } from './sessions'
import type { ProjectStatus, SubmissionStatus, TaskStatus, UserStatus } from './types'

const SIGN_IN_LIMIT = 10
const SIGN_IN_WINDOW_MS = 10 * 60 * 1000
const APPLY_LIMIT = 5
const APPLY_WINDOW_MS = 60 * 60 * 1000

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value.trim() : ''
}

function minutesUntil(ms: number): number {
  return Math.max(1, Math.ceil(ms / 60_000))
}

function fail(path: string, message: string, next = ''): never {
  const params = new URLSearchParams({ error: message })
  if (next) params.set('next', next)
  redirect(`${path}?${params.toString()}`)
}

export async function signInAction(formData: FormData): Promise<void> {
  const email = text(formData.get('email')).toLowerCase()
  const password = text(formData.get('password'))
  const next = safeNextPath(text(formData.get('next')))

  if (!email || !password) fail('/signin', 'Enter your email and password.', next)

  const database = await getDb()
  purgeStaleRateLimits(database, SIGN_IN_WINDOW_MS * 6)
  deleteExpiredSessions(database)

  const limitKey = `signin:${await clientKey()}:${email}`
  const verdict = consumeRateLimit(database, limitKey, {
    limit: SIGN_IN_LIMIT,
    windowMs: SIGN_IN_WINDOW_MS,
  })
  if (!verdict.ok) {
    fail('/signin', `Too many sign-in attempts. Try again in ${minutesUntil(verdict.retryAfterMs)} minutes.`, next)
  }

  const result = await authenticate(database, email, password)
  if (!result.ok) fail('/signin', result.error, next)

  clearRateLimit(database, limitKey)
  await createSession(result.user.id)
  redirect(next || (result.user.role === 'admin' ? '/admin' : '/portal'))
}

export async function signOutAction(): Promise<void> {
  await destroySession()
  redirect('/')
}

export async function applyAction(formData: FormData): Promise<void> {
  const name = text(formData.get('name'))
  const email = text(formData.get('email')).toLowerCase()
  const password = text(formData.get('password'))
  const headline = text(formData.get('headline'))
  const domains = text(formData.get('domains'))

  if (!name || !email || !password || !headline || !domains) {
    fail('/apply', 'Complete every field before submitting.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail('/apply', 'Enter a valid email address.')
  }
  if (password.length < 8) {
    fail('/apply', 'Choose a password with at least 8 characters.')
  }
  if (name.length > 120 || headline.length > 160 || domains.length > 500) {
    fail('/apply', 'Keep your name, headline and domains within the field limits.')
  }

  const database = await getDb()
  const verdict = consumeRateLimit(database, `apply:${await clientKey()}`, {
    limit: APPLY_LIMIT,
    windowMs: APPLY_WINDOW_MS,
  })
  if (!verdict.ok) {
    fail('/apply', `Too many applications from this network. Try again in ${minutesUntil(verdict.retryAfterMs)} minutes.`)
  }

  const existing = database.prepare('SELECT id FROM users WHERE email = ?').get(email)
  if (existing) {
    fail('/apply', 'An account with that email already exists. Try signing in instead.')
  }

  const now = new Date().toISOString()
  const userId = randomUUID()
  const passwordHash = await hashPassword(password)

  database.exec('BEGIN IMMEDIATE')
  try {
    database
      .prepare(
        `INSERT INTO users (id, email, password_hash, name, role, status, created_at)
         VALUES (?, ?, ?, ?, 'expert', 'pending', ?)`,
      )
      .run(userId, email, passwordHash, name, now)
    database
      .prepare(
        `INSERT INTO expert_profiles (user_id, headline, domains, rate_cents, created_at)
         VALUES (?, ?, ?, 0, ?)`,
      )
      .run(userId, headline, domains, now)
    recordStatusEvent(database, {
      entityType: 'user',
      entityId: userId,
      fromStatus: null,
      toStatus: 'pending',
      actorId: null,
      note: 'Application submitted.',
      now,
    })
  } catch (error) {
    database.exec('ROLLBACK')
    if (isUniqueConstraintError(error)) {
      fail('/apply', 'An account with that email already exists. Try signing in instead.')
    }
    throw error
  }
  database.exec('COMMIT')

  redirect('/apply?submitted=1')
}

function assignmentProblem(database: DatabaseSync, assigneeId: string): string | null {
  const row = database
    .prepare("SELECT id FROM users WHERE id = ? AND role = 'expert' AND status = 'active'")
    .get(assigneeId)
  return row ? null : 'Tasks can only be assigned to an active expert.'
}

export async function setExpertStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const userId = text(formData.get('userId'))
  const status = text(formData.get('status')) as UserStatus
  if (!userId || !['active', 'suspended', 'rejected'].includes(status)) {
    fail('/admin/experts', 'That account change is not valid.')
  }

  const database = await getDb()
  const current = database
    .prepare("SELECT id, status FROM users WHERE id = ? AND role = 'expert'")
    .get(userId) as { id: string; status: UserStatus } | undefined
  if (!current) fail('/admin/experts', 'That expert could not be found.')

  const transition = canTransitionExpertStatus(current.status, status)
  if (!transition.ok) fail('/admin/experts', transition.error)

  const now = new Date().toISOString()
  database.prepare("UPDATE users SET status = ? WHERE id = ? AND role = 'expert'").run(status, userId)
  recordStatusEvent(database, {
    entityType: 'user',
    entityId: userId,
    fromStatus: current.status,
    toStatus: status,
    actorId: admin.id,
    now,
  })
  if (status !== 'active') {
    deleteSessionsForUser(database, userId)
  }

  revalidatePath('/admin')
  revalidatePath('/admin/experts')
  redirect('/admin/experts')
}

export async function createTaskAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const title = text(formData.get('title'))
  const domain = text(formData.get('domain'))
  const brief = text(formData.get('brief'))
  const projectId = text(formData.get('projectId'))
  const assigneeId = text(formData.get('assigneeId'))
  const rate = Number(text(formData.get('rate')) || '0')
  const dueAt = text(formData.get('dueAt'))

  if (!title || !domain || !projectId) {
    fail('/admin/tasks', 'Title, domain and project are required.')
  }
  if (!Number.isFinite(rate) || rate < 0 || rate > 1000) {
    fail('/admin/tasks', 'Enter an hourly rate between 0 and 1000.')
  }

  const dueDate = dueAt ? new Date(`${dueAt}T12:00:00`) : null
  if (dueDate && Number.isNaN(dueDate.getTime())) {
    fail('/admin/tasks', 'Enter a valid due date.')
  }

  const database = await getDb()
  const project = database.prepare('SELECT id FROM projects WHERE id = ?').get(projectId)
  if (!project) fail('/admin/tasks', 'Choose an existing project.')

  if (assigneeId) {
    const problem = assignmentProblem(database, assigneeId)
    if (problem) fail('/admin/tasks', problem)
  }

  const taskId = randomUUID()
  const status: TaskStatus = assigneeId ? 'assigned' : 'unassigned'
  const now = new Date().toISOString()

  const testTitles = formData
    .getAll('tests')
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean)
    .slice(0, 20)

  database.exec('BEGIN IMMEDIATE')
  try {
    database
      .prepare(
        `INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        taskId,
        projectId,
        title,
        domain,
        brief,
        status,
        assigneeId || null,
        Math.round(rate * 100),
        dueDate ? dueDate.toISOString() : null,
        now,
      )

    const insertTest = database.prepare(
      `INSERT INTO task_tests (id, task_id, title, input, position, created_at) VALUES (?, ?, ?, '', ?, ?)`,
    )
    for (const [index, testTitle] of (testTitles.length > 0 ? testTitles : [title]).entries()) {
      insertTest.run(`tst_${randomUUID()}`, taskId, testTitle, index, now)
    }

    recordStatusEvent(database, {
      entityType: 'task',
      entityId: taskId,
      fromStatus: null,
      toStatus: status,
      actorId: admin.id,
      now,
    })
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  revalidatePath('/admin')
  revalidatePath('/admin/tasks')
  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  redirect('/admin/tasks')
}

export async function assignTaskAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const taskId = text(formData.get('taskId'))
  const assigneeId = text(formData.get('assigneeId')) || null

  if (!taskId) fail('/admin/tasks', 'Choose a task to assign.')

  const database = await getDb()
  const task = database.prepare('SELECT id, status FROM tasks WHERE id = ?').get(taskId) as
    | { id: string; status: TaskStatus }
    | undefined
  if (!task) fail('/admin/tasks', 'That task could not be found.')

  const assignment = canAssignTask(task)
  if (!assignment.ok) fail('/admin/tasks', assignment.error)

  if (assigneeId) {
    const problem = assignmentProblem(database, assigneeId)
    if (problem) fail('/admin/tasks', problem)
  }

  const status: TaskStatus = assigneeId ? 'assigned' : 'unassigned'
  const now = new Date().toISOString()

  database.exec('BEGIN IMMEDIATE')
  try {
    database.prepare('UPDATE tasks SET assignee_id = ?, status = ? WHERE id = ?').run(assigneeId, status, taskId)
    recordStatusEvent(database, {
      entityType: 'task',
      entityId: taskId,
      fromStatus: task.status,
      toStatus: status,
      actorId: admin.id,
      now,
    })
    if (assigneeId) {
      closePendingApplications(database, taskId, admin.id, 'Task assigned directly by an administrator.', now)
    }
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  revalidatePath('/admin')
  revalidatePath('/admin/tasks')
  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  redirect('/admin/tasks')
}

export async function submitTestAction(formData: FormData): Promise<void> {
  const user = await requireExpert()
  const taskId = text(formData.get('taskId'))
  const testId = text(formData.get('testId'))
  const summary = text(formData.get('summary'))
  const hours = Number(text(formData.get('hours')) || '0')

  if (!taskId || !testId) fail('/portal/tasks', 'Choose a test to submit.')
  if (summary.length < 20) fail(`/portal/tasks/${taskId}`, 'Write at least a short paragraph describing your findings.')
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    fail(`/portal/tasks/${taskId}`, 'Enter the hours worked, between 0.25 and 24.')
  }

  const database = await getDb()
  const task = database
    .prepare('SELECT id, status, assignee_id FROM tasks WHERE id = ?')
    .get(taskId) as { id: string; status: TaskStatus; assignee_id: string | null } | undefined
  if (!task || task.assignee_id !== user.id) {
    fail('/portal/tasks', 'That task is not assigned to you.')
  }

  const test = database
    .prepare('SELECT id FROM task_tests WHERE id = ? AND task_id = ?')
    .get(testId, taskId)
  if (!test) fail(`/portal/tasks/${taskId}`, 'That test does not belong to this task.')

  const previous = database
    .prepare(
      'SELECT id, summary, hours, status, review_note, created_at FROM submissions WHERE test_id = ?',
    )
    .get(testId) as
    | {
        id: string
        summary: string
        hours: number
        status: SubmissionStatus
        review_note: string | null
        created_at: string
      }
    | undefined

  const allowed = canSubmitTest(user, task, previous ?? null)
  if (!allowed.ok) fail(`/portal/tasks/${taskId}`, allowed.error)

  const now = new Date().toISOString()
  const submissionId = previous?.id ?? randomUUID()

  database.exec('BEGIN IMMEDIATE')
  try {
    if (previous) {
      archiveSubmissionRevision(database, previous, now)
    }

    database
      .prepare(
        `INSERT INTO submissions (id, task_id, test_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, 'submitted', NULL, ?, NULL)
         ON CONFLICT(test_id) DO UPDATE SET
           summary = excluded.summary,
           hours = excluded.hours,
           status = 'submitted',
           review_note = NULL,
           created_at = excluded.created_at,
           reviewed_at = NULL,
           reviewed_by = NULL`,
      )
      .run(submissionId, taskId, testId, user.id, summary, hours, now)

    const taskStatus = refreshTaskStatus(database, taskId)

    recordStatusEvent(database, {
      entityType: 'submission',
      entityId: submissionId,
      fromStatus: previous?.status ?? null,
      toStatus: 'submitted',
      actorId: user.id,
      now,
    })
    if (taskStatus !== task.status) {
      recordStatusEvent(database, {
        entityType: 'task',
        entityId: taskId,
        fromStatus: task.status,
        toStatus: taskStatus,
        actorId: user.id,
        now,
      })
    }

    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }

  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  revalidatePath(`/portal/tasks/${taskId}`)
  revalidatePath('/admin/submissions')
  redirect(`/portal/tasks/${taskId}?submitted=1`)
}

export async function addTaskTestAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const taskId = text(formData.get('taskId'))
  const title = text(formData.get('title'))
  const input = text(formData.get('input'))

  if (!taskId || !title) fail('/admin/tasks', 'Give the test a title.')
  if (title.length > 160 || input.length > 2000) {
    fail('/admin/tasks', 'Keep the test title within 160 characters and its input within 2000.')
  }

  const database = await getDb()
  const task = database.prepare('SELECT id, status FROM tasks WHERE id = ?').get(taskId) as
    | { id: string; status: TaskStatus }
    | undefined
  if (!task) fail('/admin/tasks', 'That task could not be found.')
  if (task.status === 'submitted' || task.status === 'approved') {
    fail('/admin/tasks', 'Tests can only be added before review starts.')
  }

  const position = database
    .prepare('SELECT COALESCE(MAX(position), -1) + 1 AS next FROM task_tests WHERE task_id = ?')
    .get(taskId) as { next: number }

  database
    .prepare(
      `INSERT INTO task_tests (id, task_id, title, input, position, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(`tst_${randomUUID()}`, taskId, title, input, position.next, new Date().toISOString())

  revalidatePath('/admin')
  revalidatePath('/admin/tasks')
  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  revalidatePath(`/portal/tasks/${taskId}`)
  redirect(`/admin/tasks?saved=${encodeURIComponent('Test added.')}`)
}

export async function reviewSubmissionAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const submissionId = text(formData.get('submissionId'))
  const decision = text(formData.get('decision'))
  const note = text(formData.get('note'))

  if (!submissionId) fail('/admin/submissions', 'That review action is not valid.')

  const database = await getDb()
  const outcome = reviewSubmission(database, {
    submissionId,
    decision,
    note,
    reviewerId: admin.id,
  })
  if (!outcome.ok) fail('/admin/submissions', outcome.error)

  revalidatePath('/admin')
  revalidatePath('/admin/submissions')
  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  revalidatePath(`/portal/tasks/${outcome.taskId}`)
  redirect('/admin/submissions')
}

export async function applyForTaskAction(formData: FormData): Promise<void> {
  const user = await requireExpert()
  const taskId = text(formData.get('taskId'))
  if (!taskId) fail('/portal/tasks', 'Choose a task to apply for.')

  const database = await getDb()
  const outcome = applyForTask(database, {
    taskId,
    expertId: user.id,
    message: text(formData.get('message')),
  })
  if (!outcome.ok) fail(`/portal/tasks/${taskId}`, outcome.error)

  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  revalidatePath(`/portal/tasks/${taskId}`)
  revalidatePath('/admin/tasks')
  redirect(`/portal/tasks/${taskId}?applied=1`)
}

export async function reviewApplicationAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const database = await getDb()
  const outcome = reviewApplication(database, {
    applicationId: text(formData.get('applicationId')),
    decision: text(formData.get('decision')),
    reviewerId: admin.id,
  })
  if (!outcome.ok) fail('/admin/tasks', outcome.error)

  revalidatePath('/admin')
  revalidatePath('/admin/tasks')
  revalidatePath('/portal')
  revalidatePath('/portal/tasks')
  revalidatePath(`/portal/tasks/${outcome.taskId}`)
  redirect(`/admin/tasks?saved=${encodeURIComponent('Application reviewed.')}`)
}

export async function createProjectAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const database = await getDb()
  const outcome = createProject(database, {
    name: text(formData.get('name')),
    client: text(formData.get('client')),
  })
  if (!outcome.ok) fail('/admin/projects', outcome.error)

  revalidatePath('/admin')
  revalidatePath('/admin/projects')
  revalidatePath('/admin/tasks')
  redirect(`/admin/projects/${outcome.id}?saved=${encodeURIComponent('Project created. Add its rubric criteria.')}`)
}

export async function updateProjectAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const database = await getDb()
  const outcome = updateProject(database, {
    id: text(formData.get('projectId')),
    name: text(formData.get('name')),
    client: text(formData.get('client')),
    status: text(formData.get('status')) as ProjectStatus,
  })
  if (!outcome.ok) fail('/admin/projects', outcome.error)

  revalidatePath('/admin')
  revalidatePath('/admin/projects')
  revalidatePath(`/admin/projects/${outcome.id}`)
  revalidatePath('/admin/tasks')
  redirect(`/admin/projects?saved=${encodeURIComponent('Project saved.')}`)
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const database = await getDb()
  const outcome = deleteProject(database, text(formData.get('projectId')))
  if (!outcome.ok) fail('/admin/projects', outcome.error)

  revalidatePath('/admin')
  revalidatePath('/admin/projects')
  revalidatePath('/admin/tasks')
  redirect(`/admin/projects?saved=${encodeURIComponent('Project deleted.')}`)
}

export async function createCriterionAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const projectId = text(formData.get('projectId'))
  const database = await getDb()
  const outcome = createCriterion(database, {
    projectId,
    code: text(formData.get('code')),
    label: text(formData.get('label')),
    description: text(formData.get('description')),
    weight: Number(text(formData.get('weight')) || '1'),
  })
  if (!outcome.ok) fail(`/admin/projects/${projectId}`, outcome.error)

  revalidatePath(`/admin/projects/${projectId}`)
  revalidatePath('/admin/projects')
  revalidatePath('/admin/tasks')
  redirect(`/admin/projects/${projectId}?saved=${encodeURIComponent('Criterion added.')}`)
}

export async function updateCriterionAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const database = await getDb()
  const outcome = updateCriterion(database, {
    id: text(formData.get('criterionId')),
    code: text(formData.get('code')),
    label: text(formData.get('label')),
    description: text(formData.get('description')),
    weight: Number(text(formData.get('weight')) || '1'),
  })
  if (!outcome.ok) fail('/admin/projects', outcome.error)

  revalidatePath(`/admin/projects/${outcome.projectId}`)
  revalidatePath('/admin/projects')
  redirect(`/admin/projects/${outcome.projectId}?saved=${encodeURIComponent('Criterion saved.')}`)
}

export async function deleteCriterionAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const database = await getDb()
  const outcome = deleteCriterion(database, text(formData.get('criterionId')))
  if (!outcome.ok) fail('/admin/projects', outcome.error)

  revalidatePath(`/admin/projects/${outcome.projectId}`)
  revalidatePath('/admin/projects')
  redirect(`/admin/projects/${outcome.projectId}?saved=${encodeURIComponent('Criterion removed.')}`)
}
