import Link from 'next/link'

import { buttonClass } from '@/components/ui'

export const metadata = { title: 'Not found' }

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 py-20 text-center">
      <p className="text-[12px] uppercase tracking-[0.16em] text-faint">404</p>
      <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.03em]">That page does not exist.</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        The link may be out of date, or the task belongs to another account.
      </p>
      <Link href="/" className={buttonClass('primary', 'mt-6 h-11 px-5')}>
        Back to home
      </Link>
    </section>
  )
}
