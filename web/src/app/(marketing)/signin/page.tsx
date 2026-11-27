import Link from 'next/link'

import { Card, Eyebrow, Field, buttonClass, inputClass } from '@/components/ui'
import { signInAction } from '@/lib/actions'

export const metadata = { title: 'Sign in' }

type SearchParams = Promise<{ error?: string; next?: string }>

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams

  return (
    <section className="mx-auto flex max-w-[1120px] justify-center px-5 py-16 sm:px-8 sm:py-24">
      <div className="w-full max-w-md">
        <div className="text-center">
          <Eyebrow>Account access</Eyebrow>
          <h1 className="mt-4 text-[34px] font-semibold tracking-[-0.035em]">Sign in to Echelonify</h1>
          <p className="mt-3 text-[14px] text-muted">
            Experts and administrators use the same standalone sign-in.
          </p>
        </div>

        <Card className="mt-8 p-6 sm:p-8">
          {params.error ? (
            <p role="alert" className="mb-5 rounded-control border border-accent-3/30 bg-accent-3/10 px-4 py-3 text-[13px] text-red-200">
              {params.error}
            </p>
          ) : null}

          <form action={signInAction} className="flex flex-col gap-4">
            <input type="hidden" name="next" value={params.next ?? ''} />
            <Field label="Email">
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className={inputClass}
                placeholder="you@domain.com"
              />
            </Field>
            <Field label="Password">
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className={inputClass}
                placeholder="Your password"
              />
            </Field>
            <button type="submit" className={buttonClass('primary', 'mt-1 h-12 w-full')}>
              Sign in
            </button>
          </form>

        </Card>

        <p className="mt-6 text-center text-[13px] text-faint">
          Need an account?{' '}
          <Link href="/apply" className="text-accent hover:text-accent-2">
            Apply to evaluate
          </Link>
        </p>
      </div>
    </section>
  )
}
