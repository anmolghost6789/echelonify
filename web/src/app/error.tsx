'use client'

import Link from 'next/link'

import { buttonClass } from '@/components/ui'

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 py-20 text-center">
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">Something went wrong</p>
      <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.03em]">That request could not be completed.</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        The action was not applied. Try again, and if it keeps failing go back to the home page.
      </p>
      {error.digest ? <p className="mt-2 text-[12px] text-faint">Reference: {error.digest}</p> : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className={buttonClass('primary', 'h-11 px-5')}>
          Try again
        </button>
        <Link href="/" className={buttonClass('secondary', 'h-11 px-5')}>
          Home
        </Link>
      </div>
    </section>
  )
}
