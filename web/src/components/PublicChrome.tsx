import Link from 'next/link'

import { Logo, buttonClass } from './ui'

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-4 px-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/experts"
            className="rounded-[12px] px-2.5 py-2 text-[13px] text-muted transition-colors hover:bg-white/[0.06] hover:text-fg sm:text-[14px]"
          >
            For evaluators
          </Link>
          <Link
            href="/signin"
            className="rounded-[12px] px-2.5 py-2 text-[13px] text-muted transition-colors hover:bg-white/[0.06] hover:text-fg sm:text-[14px]"
          >
            Sign in
          </Link>
          <Link href="/apply" className={buttonClass('primary', 'h-9 px-3.5 text-[13px] sm:px-4 sm:text-[14px]')}>
            Apply
          </Link>
        </nav>
      </div>
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="border-t border-line py-10">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-[13px] text-faint">Human intelligence for AI evaluation.</p>
        </div>
        {process.env.NODE_ENV !== 'production' ? (
          <p className="text-[12px] text-faint">
            Demo foundation. Seeded accounts and synthetic data only.
          </p>
        ) : null}
      </div>
    </footer>
  )
}
