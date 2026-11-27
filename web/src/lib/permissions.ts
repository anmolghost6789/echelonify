import type { SessionUser, SubmissionStatus, TaskStatus, UserStatus } from './types'

export type PermissionResult = { ok: true } | { ok: false; error: string }

const allowed: PermissionResult = { ok: true }

function deny(error: string): PermissionResult {
  return { ok: false, error }
}

type Actor = Pick<SessionUser, 'role' | 'status'>

export function homePathFor(user: Pick<SessionUser, 'role'>): '/admin' | '/portal' {
  return user.role === 'admin' ? '/admin' : '/portal'
}

export function signInProblem(user: Pick<SessionUser, 'status'>): string | null {
  if (user.status === 'pending') {
    return 'Your application is still under review. You will be able to sign in once approved.'
  }
  if (user.status === 'rejected') {
    return 'This application was not approved. Contact an administrator if you think that is a mistake.'
  }
  if (user.status === 'suspended') {
    return 'This account is suspended. Contact an administrator.'
  }
  return null
}

export function canAccessPortal(user: Actor): PermissionResult {
  if (user.status !== 'active') return deny('This account is not active yet. Contact an administrator.')
  if (user.role !== 'expert') return deny('Only experts can use the expert portal.')
  return allowed
}

export function canAccessAdmin(user: Actor): PermissionResult {
  if (user.status !== 'active') return deny('This account is not active yet. Contact an administrator.')
  if (user.role !== 'admin') return deny('Administrator access is required.')
  return allowed
}

/**
 * Submission is per test: a task can hold several tests, so one test awaiting
 * review must not block the others.
 */
export function canSubmitTest(
  user: Pick<SessionUser, 'id' | 'role' | 'status'>,
  task: { assignee_id: string | null; status: TaskStatus },
  submission: { status: SubmissionStatus } | null,
): PermissionResult {
  if (user.status !== 'active') return deny('This account is not active yet. Contact an administrator.')
  if (user.role !== 'expert') return deny('Only experts can submit findings.')
  if (task.assignee_id !== user.id) return deny('That task is not assigned to you.')
  if (task.status === 'approved') return deny('This task is already approved and cannot be resubmitted.')
  if (submission?.status === 'submitted') return deny('These findings are already awaiting review.')
  if (submission?.status === 'approved') return deny('This test is already approved and cannot be resubmitted.')
  return allowed
}

/** Assignment is only meaningful before work is submitted. */
export function canAssignTask(task: { status: TaskStatus }): PermissionResult {
  if (task.status === 'assigned' || task.status === 'unassigned') return allowed
  return deny('Only unassigned or assigned tasks can be assigned or reassigned.')
}

/** Approving requires the submission to still belong to the task's assignee. */
export function canApproveSubmission(assigneeId: string | null, expertId: string): PermissionResult {
  if (assigneeId === expertId) return allowed
  return deny('The task was reassigned after this submission was made. Resolve the assignment first.')
}

const EXPERT_STATUS_TRANSITIONS: Record<UserStatus, UserStatus[]> = {
  pending: ['active', 'rejected'],
  active: ['suspended'],
  suspended: ['active', 'rejected'],
  rejected: ['active'],
}

export function canTransitionExpertStatus(from: UserStatus, to: UserStatus): PermissionResult {
  if (!EXPERT_STATUS_TRANSITIONS[from].includes(to)) {
    return deny(`An expert cannot move from ${from} to ${to}.`)
  }
  return allowed
}
