import Link from 'next/link'

import { Card, Eyebrow, buttonClass } from '@/components/ui'

const work = [
  {
    title: 'Read the transcript',
    body: 'Follow the prompt, the app data and every tool call to the moment the agent’s behavior diverges from the request.',
  },
  {
    title: 'Test the criteria',
    body: 'Judge the criterion, not just the answer: ambiguity, bundled checks and constraints the customer never gave.',
  },
  {
    title: 'Rewrite what fails',
    body: 'Propose precise wording so a valid answer passes, and explain in one sentence why the original fails.',
  },
]

const steps = [
  {
    title: 'Apply with your domain',
    body: 'Tell us the fields you actually know. A short rubric exercise stands in for a résumé screen.',
  },
  {
    title: 'Calibrate on paid tasks',
    body: 'Your first batch is compared against a senior reviewer. You get feedback on every call, and you get paid for the batch.',
  },
  {
    title: 'Choose tasks, get paid weekly',
    body: 'Pick the projects that match your expertise. Hourly pay, weekly payouts, no minimum hours.',
  },
]

const faqs = [
  {
    q: 'Do I need to be an AI expert?',
    a: 'No. You need one domain you know cold and the patience to check data instead of trusting your first read.',
  },
  {
    q: 'How and when am I paid?',
    a: 'Hourly, weekly, as an independent contractor. You log the time you spend on a task, including the note.',
  },
  {
    q: 'Can I use AI tools on a task?',
    a: 'No. Tasks are completed on your own. The point is your judgment about whether an answer is fair.',
  },
  {
    q: 'Do I work under NDA?',
    a: 'Yes. You see only the tasks assigned to your project, under confidentiality terms.',
  },
]

export default function ExpertsPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="grid-lines pointer-events-none absolute inset-x-0 top-0 h-[480px]" />
        <div className="relative mx-auto max-w-[1120px] px-5 pb-16 pt-20 sm:px-8 sm:pb-20 sm:pt-28">
          <div className="max-w-3xl">
            <Eyebrow>Expert network</Eyebrow>
            <h1 className="mt-5 text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[58px]">
              Get paid to grade the work of AI agents.
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-[17px] leading-relaxed text-muted sm:text-[19px]">
              Echelonify’s evaluator network is made up of independent professionals in medicine, law, finance,
              engineering, design and support. You bring the domain judgment; we bring the tasks, the criteria
              and the calibration.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/apply" className={buttonClass('primary', 'h-12 px-6')}>
                Apply to evaluate
              </Link>
              <Link href="/signin" className={buttonClass('secondary', 'h-12 px-6')}>
                Evaluator sign in
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-faint">Paid hourly · weekly payouts · remote, on your schedule</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-20">
        <Eyebrow>The work</Eyebrow>
        <h2 className="mt-4 max-w-2xl text-[30px] font-semibold tracking-[-0.03em] sm:text-[38px]">
          Judge the behavior, not just the answer.
        </h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {work.map((item, index) => (
            <Card key={item.title}>
              <p className="text-[12px] font-medium tabular-nums text-accent">0{index + 1}</p>
              <h3 className="mt-4 text-[18px] font-semibold">{item.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{item.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-surface/30">
        <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-20">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mt-4 text-[30px] font-semibold tracking-[-0.03em] sm:text-[38px]">
            From application to paid in a week.
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map((item, index) => (
              <Card key={item.title}>
                <p className="text-[12px] font-medium tabular-nums text-accent">Step {index + 1}</p>
                <h3 className="mt-4 text-[18px] font-semibold">{item.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-start">
          <div>
            <Eyebrow>Compensation</Eyebrow>
            <h2 className="mt-4 text-[30px] font-semibold tracking-[-0.03em] sm:text-[38px]">
              Paid hourly, set by domain and scope.
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
              The rate for an engagement is confirmed in writing before your first task, and every task —
              including calibration — is paid.
            </p>
            <div className="mt-6 flex items-end gap-2">
              <span className="text-[52px] font-semibold leading-none tracking-tight">$75</span>
              <span className="pb-1 text-[14px] text-muted">per hour, depending on domain and seniority</span>
            </div>
            <ul className="mt-6 flex flex-col gap-2.5 text-[14px] text-muted">
              {[
                'Every task is paid, including the calibration batch',
                'Weekly payouts as an independent contractor',
                'No minimum hours and no task quota',
                'Rate and scope confirmed in writing before you start',
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-accent" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <Card className="p-7">
            <h3 className="text-[18px] font-semibold">Questions, answered</h3>
            <dl className="mt-5 flex flex-col divide-y divide-line">
              {faqs.map((item) => (
                <div key={item.q} className="py-4 first:pt-0 last:pb-0">
                  <dt className="text-[14px] font-medium">{item.q}</dt>
                  <dd className="mt-1.5 text-[13px] leading-relaxed text-muted">{item.a}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 pb-24 sm:px-8">
        <Card className="flex flex-col gap-6 p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <h2 className="text-[26px] font-semibold tracking-[-0.03em]">Apply to evaluate</h2>
            <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-muted">
              Leave your background and domains. Applications are reviewed before portal access is granted.
            </p>
          </div>
          <Link href="/apply" className={buttonClass('primary', 'h-12 shrink-0 px-6')}>
            Start an application
          </Link>
        </Card>
      </section>
    </>
  )
}
