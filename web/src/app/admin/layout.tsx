import { Suspense, type ReactNode } from 'react'

import { AppShell } from '@/components/AppShell'
import { FlashMessage } from '@/components/FlashMessage'
import { requireAdmin } from '@/lib/auth'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin()

  return (
    <AppShell
      user={user}
      nav={[
        { href: '/admin', label: 'Overview' },
        { href: '/admin/experts', label: 'Experts' },
        { href: '/admin/projects', label: 'Projects' },
        { href: '/admin/tasks', label: 'Tasks' },
        { href: '/admin/submissions', label: 'Submissions' },
      ]}
    >
      <Suspense fallback={null}>
        <FlashMessage />
      </Suspense>
      {children}
    </AppShell>
  )
}
