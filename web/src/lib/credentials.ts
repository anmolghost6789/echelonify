import { queryOne, type DbExecutor } from './db-types'
import { hashPassword, verifyPassword } from './password'
import { signInProblem } from './permissions'
import type { Role, SessionUser, UserStatus } from './types'

export type AuthenticationResult = { ok: true; user: SessionUser } | { ok: false; error: string }

type CredentialRow = {
  id: string
  email: string
  password_hash: string
  name: string
  role: Role
  status: UserStatus
}

let dummyHash: Promise<string> | null = null

/** A throwaway hash so unknown emails still pay the PBKDF2 cost. */
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('echelonify-timing-equaliser')
  return dummyHash
}

export async function authenticate(
  database: DbExecutor,
  email: string,
  password: string,
): Promise<AuthenticationResult> {
  const normalizedEmail = email.trim().toLowerCase()
  if (!normalizedEmail || !password) {
    return { ok: false, error: 'Enter your email and password.' }
  }

  const user = await queryOne<CredentialRow>(
    database,
    'SELECT id, email, password_hash, name, role, status FROM users WHERE LOWER(email) = LOWER($1)',
    [normalizedEmail],
  )

  const valid = await verifyPassword(password, user?.password_hash ?? (await getDummyHash()))

  if (!user || !valid) {
    return { ok: false, error: 'Email or password is incorrect.' }
  }

  const problem = signInProblem(user)
  if (problem) return { ok: false, error: problem }

  return {
    ok: true,
    user: { id: user.id, email: user.email, name: user.name, role: user.role, status: user.status },
  }
}
