import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'

import { getDb } from './db'
import { canAccessAdmin, canAccessPortal, signInProblem } from './permissions'
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  createSessionRecord,
  deleteSessionRecord,
  findSessionUser,
} from './sessions'
import type { SessionUser } from './types'

const loadCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null

  const database = await getDb()
  return findSessionUser(database, token)
})

export function getCurrentUser(): Promise<SessionUser | null> {
  return loadCurrentUser()
}

export async function createSession(userId: string): Promise<void> {
  const database = await getDb()
  const { token, expiresAt } = await createSessionRecord(database, userId, Date.now(), SESSION_DURATION_MS)

  const store = await cookies()
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  })
}

export async function destroySession(): Promise<void> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE_NAME)?.value
  if (token) {
    const database = await getDb()
    await deleteSessionRecord(database, token)
  }
  store.delete(SESSION_COOKIE_NAME)
}

export async function requireUser(nextPath: string): Promise<SessionUser> {
  const user = await getCurrentUser()
  if (!user) redirect(`/signin?next=${encodeURIComponent(nextPath)}`)
  const problem = signInProblem(user)
  if (problem) redirect(`/signin?error=${encodeURIComponent(problem)}`)
  return user
}

export async function requireExpert(): Promise<SessionUser> {
  const user = await requireUser('/portal')
  const access = canAccessPortal(user)
  if (access.ok) return user
  if (user.role === 'admin') redirect('/admin')
  redirect(`/signin?error=${encodeURIComponent(access.error)}`)
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser('/admin')
  const access = canAccessAdmin(user)
  if (access.ok) return user
  redirect('/portal')
}
