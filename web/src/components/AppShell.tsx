import Link from 'next/link'
import type { ReactNode } from 'react'

import { signOutAction } from '../lib/actions'
import type { SessionUser } from '../lib/types'
import { Badge, Logo, buttonClass } from './ui'

type NavItem = { href: string; label: string }

export function AppShell({
  user,
  nav,
  children,
}: {
  user: SessionUser
  nav: NavItem[]
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3 sm:px-8">
          <Logo href={user.role === 'admin' ? '/admin' : '/portal'} />
          <nav className="order-3 flex w-full flex-1 items-center gap-1 overflow-x-auto sm:order-none sm:w-auto">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-[11px] px-3 py-2 text-[13px] text-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[13px] font-medium leading-tight">{user.name}</p>
              <p className="text-[11px] capitalize text-faint">{user.role === 'admin' ? 'Administrator' : 'Expert'}</p>
            </div>
            <Badge value={user.status} />
            <form action={signOutAction}>
              <button type="submit" className={buttonClass('ghost', 'h-9 px-3 text-[13px]')}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1120px] px-5 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  )
}
