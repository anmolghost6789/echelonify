import Link from 'next/link'

import { Card, Eyebrow, Field, buttonClass, inputClass, textareaClass } from '@/components/ui'
import { applyAction } from '@/lib/actions'

export const metadata = { title: 'Apply to evaluate' }

type SearchParams = Promise<{ submitted?: string; error?: string }>

export default async function ApplyPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams

  return (
    <section className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-24">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
        <div>
          <Eyebrow>Expert application</Eyebrow>
          <h1 className="mt-4 text-balance text-[36px] font-semibold leading-tight tracking-[-0.035em] sm:text-[48px]">
            Bring your domain judgment.
          </h1>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-muted">
            Create a standalone Echelonify account with your background and the domains you actually know.
            An administrator reviews every application before portal access is enabled.
          </p>
          <ul className="mt-7 flex flex-col gap-3 text-[14px] text-muted">
            <li>Paid hourly, with the rate confirmed before your first task.</li>
            <li>Tasks matched to your domain, not a general labeling queue.</li>
            <li>Calibration and feedback before production work.</li>
          </ul>
          <p className="mt-8 text-[13px] text-faint">
            Already approved?{' '}
            <Link href="/signin" className="text-accent hover:text-accent-2">
              Sign in
            </Link>
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          {params.submitted ? (
            <div>
              <Eyebrow>Application received</Eyebrow>
              <h2 className="mt-3 text-[24px] font-semibold">Thanks — you’re in the review queue.</h2>
              <p className="mt-3 text-[14px] leading-relaxed text-muted">
                Your account is pending approval. Once an administrator activates it, you can sign in with the
                email and password you just created and see assigned tasks.
              </p>
              <Link href="/signin" className={buttonClass('primary', 'mt-6 h-11 px-5')}>
                Go to sign in
              </Link>
            </div>
          ) : (
            <>
              {params.error ? (
                <p role="alert" className="mb-5 rounded-control border border-accent-3/30 bg-accent-3/10 px-4 py-3 text-[13px] text-red-200">
                  {params.error}
                </p>
              ) : null}
              <form action={applyAction} className="flex flex-col gap-4">
                <Field label="Full name">
                  <input name="name" required autoComplete="name" className={inputClass} placeholder="Maya Chen" />
                </Field>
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
                <Field label="Password" hint="At least 8 characters. This is your standalone Echelonify account.">
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className={inputClass}
                    placeholder="Choose a password"
                  />
                </Field>
                <Field label="Professional headline">
                  <input
                    name="headline"
                    required
                    className={inputClass}
                    placeholder="Clinical documentation lead"
                  />
                </Field>
                <Field label="Domains of expertise" hint="Comma separated, for example: Healthcare admin, Customer support">
                  <textarea name="domains" required className={textareaClass} placeholder="Legal research, Customer support" />
                </Field>
                <button type="submit" className={buttonClass('primary', 'mt-1 h-12 w-full')}>
                  Submit application
                </button>
                <p className="text-center text-[12px] text-faint">
                  Demo only. Data is stored in the configured Supabase Postgres database.
                </p>
              </form>
            </>
          )}
        </Card>
      </div>
    </section>
  )
}
