import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { showcase, task } from '../content'
import { cx } from '../lib/cx'

export function Showcase() {
  const [active, setActive] = useState(showcase.tabs[0].key)
  const critical = task.rubric.filter((criterion) => criterion.level === 'Critical').length
  return (
    <section id="sample" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeading eyebrow={showcase.eyebrow} title={showcase.title} align="left" />
        <div className="mt-12 grid gap-8 lg:grid-cols-[320px_1fr] lg:gap-12">
          <Reveal>
            <ul className="flex flex-col gap-1">
              {showcase.tabs.map((tab) => {
                const isActive = tab.key === active
                return (
                  <li key={tab.key}>
                    <button
                      type="button"
                      onClick={() => setActive(tab.key)}
                      aria-pressed={isActive}
                      className={cx(
                        'relative w-full rounded-card-sm px-5 py-4 text-left transition-colors',
                        isActive ? 'bg-surface' : 'hover:bg-white/[0.03]',
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="showcase-active"
                          className="depth absolute inset-0 rounded-card-sm"
                          transition={{ type: 'spring', stiffness: 400, damping: 36 }}
                        />
                      )}
                      <span className={cx('relative block text-[16px] font-semibold', isActive ? 'text-fg' : 'text-muted')}>
                        {tab.title}
                      </span>
                      <span className="relative mt-1 block text-[14px] leading-relaxed text-muted">{tab.description}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="mt-5 px-5 text-[12px] leading-relaxed text-faint">{showcase.disclaimer}</p>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="depth relative aspect-[4/3] overflow-hidden rounded-card bg-surface shadow-glow sm:aspect-[16/10]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.99 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 overflow-y-auto p-5 sm:p-7"
                >
                  {active === 'prompt' && <PromptPanel />}
                  {active === 'rubric' && <RubricPanel critical={critical} />}
                  {active === 'attempt' && <AttemptPanel />}
                  {active === 'review' && <ReviewPanel />}
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  )
}

function PromptPanel() {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="depth relative rounded-[7px] bg-white/[0.05] px-1.5 py-0.5 text-muted">Prompt</span>
        <span className="text-faint">{task.promptDate}</span>
        <span className="rounded-[7px] bg-white/[0.04] px-1.5 py-0.5 text-faint">{task.appLabel}</span>
      </div>
      <p className="depth relative rounded-[14px] bg-white/[0.03] p-3 text-[12px] leading-relaxed text-fg/90 sm:text-[13px]">
        “{task.prompt}”
      </p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {task.appData.map((row) => (
          <li key={row.label} className="depth relative rounded-[12px] bg-white/[0.02] p-2.5 [--depth-edge:var(--color-line)]">
            <p className="text-[9px] uppercase tracking-[0.12em] text-faint">{row.label}</p>
            <p className="mt-1 text-[11px] leading-snug text-fg/80">{row.value}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function RubricPanel({ critical }: { critical: number }) {
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between text-[11px] text-faint">
        <span>Criteria · {task.rubric.length} checks</span>
        <span>
          {critical} critical, {task.rubric.length - critical} non-critical
        </span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {task.rubric.map((criterion) => (
          <li
            key={criterion.n}
            className={cx(
              'flex items-start gap-3 rounded-[11px] px-3 py-2',
              criterion.flawed ? 'bg-accent/[0.06]' : 'bg-white/[0.02]',
            )}
          >
            <span className="mt-0.5 shrink-0 rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-muted">
              {criterion.n}
            </span>
            <p className="min-w-0 flex-1 text-[11px] leading-snug text-fg/85 sm:text-[12px]">{criterion.text}</p>
            <span
              className={cx(
                'shrink-0 rounded-[5px] px-1.5 py-0.5 text-[9px]',
                criterion.level === 'Critical' ? 'bg-accent/12 text-accent' : 'bg-white/[0.05] text-faint',
              )}
            >
              {criterion.level}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-auto text-[10px] leading-snug text-faint">
        Criticality decides how a failure is weighted. It does not decide whether the criterion is fair.
      </p>
    </div>
  )
}

function AttemptPanel() {
  return (
    <div className="grid h-full gap-4 sm:grid-cols-[1fr_1fr]">
      <div className="flex min-h-0 flex-col gap-2">
        <p className="text-[11px] text-faint">Tool calls</p>
        <ul className="flex flex-col gap-1.5">
          {task.attempt.toolCalls.map(([call, result]) => (
            <li key={call} className="depth relative rounded-[10px] bg-white/[0.02] px-3 py-2">
              <p className="break-words font-mono text-[10px] leading-snug text-fg/85">{call}</p>
              <p className="mt-1 text-[10px] leading-snug text-faint">{result}</p>
            </li>
          ))}
        </ul>
        <p className="depth relative mt-auto rounded-[10px] bg-accent/[0.06] px-3 py-2 text-[11px] leading-snug text-fg/85 [--depth-edge:rgb(255_122_69/0.3)]">
          {task.attempt.note}
        </p>
      </div>
      <div className="flex min-h-0 flex-col gap-2">
        <p className="text-[11px] text-faint">What it submitted</p>
        <ul className="flex flex-col gap-1.5">
          {task.attempt.submitted.map(([label, value]) => (
            <li key={label} className="flex items-start justify-between gap-2 rounded-[10px] bg-white/[0.03] px-3 py-2 text-[11px]">
              <span className="shrink-0 text-faint">{label}</span>
              <span className="min-w-0 text-right leading-snug text-fg/85">{value}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ReviewPanel() {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between text-[11px] text-faint">
        <span>Review · 3 of 6 shown</span>
        <span>3 flawed criteria · 2 fair failures</span>
      </div>
      <ul className="flex flex-col gap-2">
        {task.review.map((row) => (
          <li key={row.n} className="depth relative rounded-[12px] bg-white/[0.02] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-muted">{row.n}</span>
              <span
                className={cx(
                  'rounded-[5px] px-1.5 py-0.5 text-[10px]',
                  row.verdict === 'Fail' ? 'bg-accent-3/15 text-accent-3' : 'bg-accent-2/15 text-accent-2',
                )}
              >
                {row.verdict}
              </span>
              <span className="rounded-[5px] bg-accent/12 px-1.5 py-0.5 text-[10px] text-accent">Flawed</span>
              <span className="ml-auto text-[10px] text-faint">Rewrite below</span>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-muted">{row.flaw}</p>
            <p className="mt-2 border-l-2 border-accent/40 pl-2.5 text-[11px] leading-snug text-fg/90">“{row.rewrite}”</p>
          </li>
        ))}
      </ul>
      <p className="mt-auto text-[10px] leading-snug text-faint">{task.reviewNote}</p>
    </div>
  )
}
