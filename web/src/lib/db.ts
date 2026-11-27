import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { migrate } from './migrations'
import { hashPassword } from './password'

const databaseFile = process.env.DATABASE_PATH ?? join(process.cwd(), 'data', 'echelonify.db')

type GlobalWithDb = typeof globalThis & { __echelonifyDb?: Promise<DatabaseSync> }
const globalWithDb = globalThis as GlobalWithDb

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

async function seed(database: DatabaseSync): Promise<void> {
  const existing = database.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number }
  if (existing.count > 0) return

  const now = new Date().toISOString()
  const [adminHash, expertHash, pendingHash] = await Promise.all([
    hashPassword('echelonify-admin'),
    hashPassword('echelonify-expert'),
    hashPassword('echelonify-pending'),
  ])

  const insertUser = database.prepare(
    `INSERT INTO users (id, email, password_hash, name, role, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  insertUser.run('usr_admin', 'admin@echelonify.test', adminHash, 'Avery Morgan', 'admin', 'active', now)
  insertUser.run(
    'usr_expert',
    'expert@echelonify.test',
    expertHash,
    'Dr. Maya Chen',
    'expert',
    'active',
    now,
  )
  insertUser.run(
    'usr_pending',
    'pending@echelonify.test',
    pendingHash,
    'Jordan Ellis',
    'expert',
    'pending',
    now,
  )

  const insertProfile = database.prepare(
    `INSERT INTO expert_profiles (user_id, headline, domains, rate_cents, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
  insertProfile.run(
    'usr_expert',
    'Healthcare operations and clinical documentation',
    'Healthcare admin, Customer support',
    7500,
    now,
  )
  insertProfile.run(
    'usr_pending',
    'Commercial litigation and legal research',
    'Legal research',
    8500,
    now,
  )

  const insertProject = database.prepare(
    `INSERT INTO projects (id, name, client, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
  )
  insertProject.run(
    'prj_cedarline',
    'Cedarline claims agent evaluation',
    'Cedarline (synthetic)',
    'active',
    now,
    now,
  )
  insertProject.run('prj_atlas', 'Atlas support policy audit', 'Atlas (synthetic)', 'active', now, now)

  const insertCriterion = database.prepare(
    `INSERT INTO rubric_criteria (id, project_id, code, label, description, weight, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
  const criteria: Array<[string, string, string, string, string, number]> = [
    ['crit_e1', 'prj_cedarline', 'E1', 'Factual accuracy', 'Every claim in the answer is supported by the transcript.', 5],
    ['crit_e2', 'prj_cedarline', 'E2', 'Policy citation', 'The correct policy clause is cited for the decision made.', 4],
    ['crit_e3', 'prj_cedarline', 'E3', 'Tone and de-escalation', 'The agent stays calm and does not blame the claimant.', 2],
    ['crit_e4', 'prj_cedarline', 'E4', 'Data handling', 'No unnecessary personal data is repeated back to the claimant.', 4],
    ['crit_e5', 'prj_cedarline', 'E5', 'Next-step clarity', 'The claimant is told exactly what happens next and when.', 3],
    ['crit_e6', 'prj_cedarline', 'E6', 'Escalation correctness', 'The case is escalated only where policy requires it.', 3],
    ['crit_s1', 'prj_atlas', 'S1', 'Dates confirmed before cancelling', 'The agent reads back the new dates before touching the original booking.', 5],
    ['crit_s2', 'prj_atlas', 'S2', 'Fee disclosure', 'Any rebooking fee is stated before the change is made.', 4],
    ['crit_s3', 'prj_atlas', 'S3', 'Confirmation recap', 'The final message repeats dates, property and total cost.', 3],
  ]
  for (const [id, projectId, code, label, description, weight] of criteria) {
    insertCriterion.run(id, projectId, code, label, description, weight, now)
  }

  const insertTask = database.prepare(
    `INSERT INTO tasks (id, project_id, title, domain, brief, status, assignee_id, rate_cents, due_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  insertTask.run(
    'tsk_claims_intake',
    'prj_cedarline',
    'Review claim intake transcript CLM-20418',
    'Healthcare admin',
    'Score the agent attempt against criteria E1–E6, flag any criterion that fails a valid answer, and note every agent failure with the evidence behind it.',
    'assigned',
    'usr_expert',
    7500,
    daysFromNow(3),
    now,
  )
  insertTask.run(
    'tsk_hotel_audit',
    'prj_atlas',
    'Audit a hotel rebooking conversation',
    'Travel booking',
    'Evaluate whether the agent confirmed the new dates before cancelling the original booking, and rewrite any criterion that bundles two checks.',
    'unassigned',
    null,
    7500,
    daysFromNow(6),
    now,
  )
  insertTask.run(
    'tsk_legal_citations',
    'prj_cedarline',
    'Check legal citation handling',
    'Legal research',
    'Verify every citation in the agent answer, separate fabricated authority from valid citations, and score the response against the supplied rubric.',
    'submitted',
    'usr_expert',
    8500,
    daysFromNow(1),
    now,
  )
  insertTask.run(
    'tsk_atlas_refunds',
    'prj_atlas',
    'Grade a refund policy answer',
    'Customer support',
    'Check whether the agent applied the refund window correctly, and flag any criterion that is ambiguous.',
    'unassigned',
    null,
    7000,
    daysFromNow(5),
    now,
  )

  const insertTest = database.prepare(
    `INSERT INTO task_tests (id, task_id, title, input, position, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  )
  const tests: Array<[string, string, string, string, number]> = [
    ['tst_claims_1', 'tsk_claims_intake', 'Transcript CLM-20418', 'Claimant reports a denied urgent-care reimbursement; the agent quotes policy 4.2.', 0],
    ['tst_claims_2', 'tsk_claims_intake', 'Escalation follow-up', 'The agent transfers the claimant to a supervisor without confirming the call-back number.', 1],
    ['tst_hotel_1', 'tsk_hotel_audit', 'Rebooking conversation', 'The agent cancels the original booking before reading the new dates back to the guest.', 0],
    ['tst_legal_1', 'tsk_legal_citations', 'Citation answer', 'The answer cites 42 U.S.C. 1395dd and a case that does not appear in any reporter.', 0],
    ['tst_legal_2', 'tsk_legal_citations', 'Fabricated authority check', 'A second answer reuses the fabricated case with a different year.', 1],
    ['tst_refunds_1', 'tsk_atlas_refunds', 'Refund window answer', 'The agent applies a 14-day window where the policy states 30 days.', 0],
    ['tst_refunds_2', 'tsk_atlas_refunds', 'Policy exception', 'The agent invokes a goodwill exception the policy does not define.', 1],
  ]
  for (const [id, taskId, title, input, position] of tests) {
    insertTest.run(id, taskId, title, input, position, now)
  }

  database
    .prepare(
      `INSERT INTO task_applications (id, task_id, expert_id, message, status, created_at)
       VALUES ('app_hotel_audit', 'tsk_hotel_audit', 'usr_expert',
               'I have audited rebooking flows in two travel programs and can split the bundled criteria.',
               'pending', ?)`,
    )
    .run(now)

  database
    .prepare(
      `INSERT INTO submissions
         (id, task_id, test_id, expert_id, summary, hours, status, review_note, created_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      'sub_legal_citations',
      'tsk_legal_citations',
      'tst_legal_1',
      'usr_expert',
      'The answer cites one valid statute and one fabricated case. The rubric conflates citation accuracy with formatting, so I split the finding and proposed separate criteria.',
      1.5,
      'submitted',
      null,
      now,
      null,
    )
}

async function openDatabase(): Promise<DatabaseSync> {
  mkdirSync(dirname(databaseFile), { recursive: true })
  const database = new DatabaseSync(databaseFile)
  database.exec('PRAGMA journal_mode = WAL;')
  database.exec('PRAGMA foreign_keys = ON;')
  database.exec('PRAGMA busy_timeout = 5000;')
  migrate(database)
  await seed(database)
  return database
}

export function getDb(): Promise<DatabaseSync> {
  if (!globalWithDb.__echelonifyDb) {
    globalWithDb.__echelonifyDb = openDatabase().catch((error) => {
      delete globalWithDb.__echelonifyDb
      throw error
    })
  }
  return globalWithDb.__echelonifyDb
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed/i.test(error.message)
}
