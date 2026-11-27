import { ArrowRight, Check } from 'lucide-react'

import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { pay } from '../content'

export function Pay() {
  return (
    <section id="pay" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeading eyebrow={pay.eyebrow} title={pay.title} description={pay.description} />

        <Reveal className="mx-auto mt-14 max-w-4xl">
          <div className="depth relative grid overflow-hidden rounded-card bg-surface shadow-glow lg:grid-cols-[1.1fr_1fr]">
            <div className="relative border-b border-line p-8 sm:p-10 lg:border-b-0 lg:border-r">
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_0%,rgb(255_122_69/0.16),transparent)]" />
              <p className="relative text-[13px] font-medium text-accent">Earn up to</p>
              <div className="relative mt-4 flex flex-wrap items-baseline gap-x-3">
                <span className="text-[52px] font-semibold leading-none tracking-[-0.04em] tabular-nums sm:text-[64px]">
                  {pay.rate}
                </span>
                <span className="text-[15px] text-muted">{pay.unit}</span>
              </div>
              <p className="relative mt-6 max-w-sm text-[14px] leading-relaxed text-muted">
                Rates are set per engagement and confirmed in writing before your first task.
              </p>
              <Button href={pay.cta.href} className="relative mt-8 w-full sm:w-auto">
                {pay.cta.label}
                <ArrowRight />
              </Button>
            </div>

            <div className="p-8 sm:p-10">
              <p className="text-[13px] font-medium text-fg">What the engagement includes</p>
              <ul className="mt-5 flex flex-col gap-4">
                {pay.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-[14px] leading-snug text-fg/90">
                    <span className="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-[6px] bg-white/[0.08]">
                      <Check className="size-3" />
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>

        <p className="mx-auto mt-8 max-w-xl text-center text-[13px] leading-relaxed text-faint">{pay.note}</p>
      </Container>
    </section>
  )
}
