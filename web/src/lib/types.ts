export type Role = 'admin' | 'expert'
export type ProjectStatus = 'active' | 'archived'
export type UserStatus = 'pending' | 'active' | 'suspended' | 'rejected'
export type TaskStatus = 'unassigned' | 'assigned' | 'submitted' | 'approved'
export type SubmissionStatus = 'submitted' | 'approved' | 'changes_requested'
export type ApplicationStatus = 'pending' | 'approved' | 'declined'
export type StatusEntity = 'user' | 'task' | 'submission' | 'task_application'

export type SessionUser = {
  id: string
  email: string
  name: string
  role: Role
  status: UserStatus
}

export type ProjectRow = {
  id: string
  name: string
  client: string
  status: ProjectStatus
  created_at: string
  updated_at: string | null
}

export type TaskTestRow = {
  id: string
  task_id: string
  title: string
  input: string
  position: number
  created_at: string
}

export type TaskApplicationRow = {
  id: string
  task_id: string
  expert_id: string
  message: string
  status: ApplicationStatus
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export type RubricCriterionRow = {
  id: string
  project_id: string
  code: string
  label: string
  description: string
  weight: number
  created_at: string
}

export type TaskRow = {
  id: string
  project_id: string
  title: string
  domain: string
  brief: string
  status: TaskStatus
  assignee_id: string | null
  rate_cents: number
  due_at: string | null
  created_at: string
}

export type PortalTaskRow = TaskRow & {
  project_name: string
  client: string
  submission_id: string | null
  submission_status: SubmissionStatus | null
  review_note: string | null
}

export type SubmissionRow = {
  id: string
  task_id: string
  test_id: string | null
  test_title: string | null
  expert_id: string
  summary: string
  hours: number
  status: SubmissionStatus
  review_note: string | null
  created_at: string
  reviewed_at: string | null
  reviewed_by: string | null
  reviewer_name: string | null
  task_title: string
  expert_name: string
  rate_cents: number
}

export type SubmissionRevisionRow = {
  id: string
  submission_id: string
  summary: string
  hours: number
  status: SubmissionStatus
  review_note: string | null
  created_at: string
  archived_at: string
}

export type StatusEventRow = {
  id: string
  entity_type: StatusEntity
  entity_id: string
  from_status: string | null
  to_status: string
  actor_id: string | null
  actor_name: string | null
  note: string | null
  created_at: string
}
