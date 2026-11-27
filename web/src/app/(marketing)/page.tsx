import Link from 'next/link'

import { Badge, Card, Eyebrow, buttonClass } from '@/components/ui'

const capabilities = [
  {
    title: 'Agent evaluation',
    body: 'End-to-end review of how an agent handles representative tasks, scored against your requirements and checked by a domain practitioner.',
  },
  {
    title: 'Rubric engineering',
    body: 'Ambiguous, bundled or unfair criteria are audited and rewritten so a valid answer can pass.',
  },
  {
    title: 'Domain expert review',
    body: 'Clinicians, lawyers, accountants and support leads make the calls automated graders cannot.',
  },
  {
    title: 'Continuous QA',
    body: 'Recurring cycles, calibration and drift checks keep scores comparable as the agent changes.',
  },
]

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden className="grid-lines pointer-events-none absolute inset-x-0 top-0 h-[620px]" />
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[-220px] h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,122,69,0.18),transparent)] blur-2xl"
        />
        <div className="relative mx-auto max-w-[1120px] px-5 pb-20 pt-24 sm:px-8 sm:pt-32">
          <div className="max-w-3xl">
            <Eyebrow>Expert-led AI evaluation</Eyebrow>
            <h1 className="mt-5 max-w-3xl text-balance text-[42px] font-semibold leading-[1.03] tracking-[-0.035em] sm:text-[64px]">
              Human experts for <span className="text-gradient">AI agents</span>
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-[17px] leading-relaxed text-muted sm:text-[19px]">
              Automated tests check whether an output matches a pattern. We staff the judgments that decide
              whether an agent can be trusted with real work.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/apply" className={buttonClass('primary', 'h-12 px-6')}>
                Join the expert network
              </Link>
              <a
                href="mailto:hello@echelonify.test?subject=Evaluation%20enquiry"
                className={buttonClass('secondary', 'h-12 px-6')}
              >
                Discuss an evaluation
              </a>
            </div>
            <p className="mt-4 text-[13px] text-faint">
              Paid hourly · remote · managed evaluation programs for AI labs and enterprises
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-surface/30">
        <div className="mx-auto max-w-[1120px] px-5 py-16 sm:px-8 sm:py-20">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {capabilities.map((item, index) => (
              <Card key={item.title} className="flex flex-col">
                <p className="text-[12px] font-medium tabular-nums text-accent">0{index + 1}</p>
                <h2 className="mt-4 text-[17px] font-semibold tracking-tight">{item.title}</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <Eyebrow>Two sides of the work</Eyebrow>
            <h2 className="mt-4 text-balance text-[30px] font-semibold leading-tight tracking-[-0.03em] sm:text-[38px]">
              A managed evaluation layer, staffed by people who know the domain.
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted">
              Organizations get scored tasks, the evidence behind every call, rewritten criteria and the
              failure patterns that repeat. Experts get paid work matched to their own field.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <Badge value="active" label="For organizations" />
              <h3 className="mt-4 text-[18px] font-semibold">Commission an evaluation</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                Agree the agent surface, task distribution and the questions your team needs answered.
              </p>
              <a href="mailto:hello@echelonify.test" className="mt-5 inline-flex text-[14px] font-medium text-accent hover:text-accent-2">
                Talk to us →
              </a>
            </Card>
            <Card>
              <Badge value="pending" label="For evaluators" />
              <h3 className="mt-4 text-[18px] font-semibold">Bring your judgment</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                Apply with your domain, calibrate on paid tasks, then choose work that matches your expertise.
              </p>
              <Link href="/experts" className="mt-5 inline-flex text-[14px] font-medium text-accent hover:text-accent-2">
                See how it works →
              </Link>
            </Card>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 pb-24 sm:px-8">
        <Card className="overflow-hidden p-8 sm:p-12">
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-end">
            <div>
              <Eyebrow>Start here</Eyebrow>
              <h2 className="mt-4 text-balance text-[30px] font-semibold tracking-[-0.03em] sm:text-[38px]">
                Evaluate the behavior, not just the answer.
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted">
                This is the v1 platform foundation: standalone expert accounts, an application and approval
                flow, assigned tasks and an admin review queue.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
              <Link href="/signin" className={buttonClass('secondary', 'h-12 px-6')}>
                Sign in
              </Link>
              <Link href="/apply" className={buttonClass('primary', 'h-12 px-6')}>
                Apply to evaluate
              </Link>
            </div>
          </div>
        </Card>
      </section>
    </>
  )
}
