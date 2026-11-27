import type { ReactNode } from 'react'

import { AppShell } from '@/components/AppShell'
import { requireExpert } from '@/lib/auth'

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const user = await requireExpert()

  return (
    <AppShell
      user={user}
      nav={[
        { href: '/portal', label: 'Overview' },
        { href: '/portal/tasks', label: 'My tasks' },
      ]}
    >
      {children}
    </AppShell>
  )
}
