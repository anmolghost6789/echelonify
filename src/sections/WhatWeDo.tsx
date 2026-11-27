import { Check } from 'lucide-react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { whatWeDo } from '../content'

export function WhatWeDo() {
  return (
    <section id="what" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <SectionHeading
              eyebrow={whatWeDo.eyebrow}
              title={whatWeDo.title}
              description={whatWeDo.description}
              align="left"
            />

            <ol className="mt-10 flex flex-col gap-7">
              {whatWeDo.pillars.map((pillar, i) => (
                <Reveal key={pillar.title} delay={i * 0.08}>
                  <li className="flex gap-4">
                    <span className="depth relative mt-0.5 grid size-8 shrink-0 place-items-center rounded-[11px] bg-surface text-[12px] font-semibold tabular-nums text-accent">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-[17px] font-semibold tracking-tight">{pillar.title}</h3>
                      <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-muted">
                        {pillar.description}
                      </p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>

          <Reveal delay={0.1} className="lg:pt-2">
            <div className="depth relative h-full rounded-card bg-surface p-7 shadow-glow sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <p className="text-[13px] font-medium text-fg">{whatWeDo.snapshot.title}</p>
                <span className="rounded-[7px] bg-white/[0.05] px-2 py-1 text-[10px] text-faint">
                  Illustrative
                </span>
              </div>
              <ul className="mt-6 flex flex-col divide-y divide-line">
                {whatWeDo.snapshot.rows.map(([label, value]) => (
                  <li key={label} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                    <span className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-faint">
                      <Check className="size-2.5 text-accent" />
                      {label}
                    </span>
                    <span className="text-[14px] leading-relaxed text-fg/85">{value}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  )
}
