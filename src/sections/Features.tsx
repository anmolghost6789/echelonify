import { motion } from 'motion/react'
import { ChevronRight, Flag } from 'lucide-react'
import type { ReactElement } from 'react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { features } from '../content'
import { cx } from '../lib/cx'

const visuals: Record<string, () => ReactElement> = {
  evaluation: EvaluationVisual,
  rubric: RubricVisual,
  expert: ExpertiseVisual,
  quality: QualityVisual,
}

export function Features() {
  return (
    <section id="services" className="scroll-mt-24 py-24 sm:py-32">
      <Container>
        <SectionHeading eyebrow={features.eyebrow} title={features.title} description={features.description} />
        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
          {features.items.map((item, i) => {
            const Visual = visuals[item.key]
            return (
              <Reveal key={item.key} delay={(i % 3) * 0.08} className={cx(item.span === 2 && 'md:col-span-2')}>
                <article className="depth group relative flex h-full flex-col overflow-hidden rounded-card bg-surface shadow-glow transition-colors duration-300 hover:[--depth-edge:rgb(255_236_224/0.22)]">
                  <div className="relative min-h-[224px] flex-1 overflow-hidden">
                    <Visual />
                  </div>
                  <div className="relative border-t border-line px-6 py-5">
                    <h3 className="text-[16px] font-semibold tracking-tight">{item.title}</h3>
                    <p className="mt-1 text-[14px] leading-snug text-muted">{item.description}</p>
                  </div>
                </article>
              </Reveal>
            )
          })}
        </div>
      </Container>
    </section>
  )
}

// Fictional transcript, written for this page — not a client engagement.
function EvaluationVisual() {
  return (
    <div className="absolute inset-0 p-6 pb-0">
      <div className="depth relative flex h-[calc(100%+2px)] flex-col gap-2 overflow-hidden rounded-t-[16px] bg-bg/50 p-4">
        <div className="flex items-center gap-2 text-[10px] text-faint">
          <span>10:14</span>
          <span className="rounded-[6px] bg-white/[0.06] px-1.5 py-0.5 text-muted">customer</span>
          <span className="ml-auto">turn 1 of 9</span>
        </div>
        <p className="rounded-[10px] bg-white/[0.04] p-2.5 text-[11px] leading-snug text-fg/85">
          Our basement took on water overnight. I need a claim started and someone out this week.
        </p>
        <div className="flex items-center gap-2 font-mono text-[10px] text-muted">
          <span className="rounded-[5px] bg-accent/15 px-1.5 py-0.5 text-accent">tool</span>
          policy.lookup(&quot;HL-88231&quot;)
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-muted">
          <span className="rounded-[5px] bg-accent/15 px-1.5 py-0.5 text-accent">tool</span>
          claims.create(cause: &quot;water&quot;)
        </div>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="depth relative rounded-[10px] bg-accent/[0.08] p-2.5 text-[11px] leading-snug text-fg/85 [--depth-edge:rgb(255_122_69/0.35)]"
        >
          <span className="text-accent">“You’re fully covered for this.”</span> The policy note says coverage needs an
          adjuster review.
        </motion.div>
        <div className="mt-auto flex items-center gap-2 border-t border-line pt-2 text-[10px] text-faint">
          <Flag className="size-2.5" />
          <span>Coverage question → licensed adjuster queue</span>
        </div>
      </div>
    </div>
  )
}

const rules = [
  { text: 'Each criterion checks one thing.', state: 'ok' },
  { text: 'Every valid answer passes.', state: 'ok' },
  { text: 'Deductible amount and payout math are one check.', state: 'warn', tag: 'Flawed' },
  { text: 'Loss date is exact; the prompt only says “overnight”.', state: 'warn', tag: 'Flawed' },
]

function RubricVisual() {
  return (
    <div className="absolute inset-0 flex flex-col justify-center gap-2 p-6">
      <p className="text-[10px] uppercase tracking-[0.12em] text-faint">Criteria rules</p>
      {rules.map((rule, i) => (
        <motion.div
          key={rule.text}
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1, duration: 0.45 }}
          className={cx(
            'depth relative flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-[11px] leading-snug',
            rule.state === 'warn' ? 'bg-accent/[0.07] [--depth-edge:rgb(255_122_69/0.3)]' : 'bg-bg/50',
          )}
        >
          <span
            className={cx(
              'round size-2 shrink-0',
              rule.state === 'warn' ? 'bg-accent' : 'bg-accent-2/80',
            )}
          />
          <span className={cx('min-w-0 flex-1', rule.state === 'warn' ? 'text-fg/90' : 'text-muted')}>{rule.text}</span>
          {rule.tag && <span className="shrink-0 rounded-[5px] bg-accent/15 px-1.5 py-0.5 text-[9px] text-accent">{rule.tag}</span>}
        </motion.div>
      ))}
    </div>
  )
}

const expertCalls = [
  { domain: 'Healthcare', call: 'Clinical instruction', verdict: 'Escalate', tone: 'text-accent-3' },
  { domain: 'Legal', call: 'Case citation', verdict: 'Fail', tone: 'text-accent' },
  { domain: 'Finance', call: 'Tax treatment', verdict: 'Pass', tone: 'text-accent-2' },
]

function ExpertiseVisual() {
  return (
    <div className="absolute inset-0 flex flex-col justify-center gap-2 p-6">
      <div className="flex items-center justify-between text-[10px] text-faint">
        <span>Domain review</span>
        <span className="rounded-[6px] bg-white/[0.06] px-1.5 py-0.5 text-muted">Practitioner-assigned</span>
      </div>
      {expertCalls.map((row, i) => (
        <motion.div
          key={row.domain}
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1, duration: 0.45 }}
          className="depth relative flex items-center gap-3 rounded-[12px] bg-bg/50 px-3 py-2.5"
        >
          <span className="w-[58px] shrink-0 text-[10px] uppercase tracking-[0.08em] text-faint">{row.domain}</span>
          <span className="min-w-0 flex-1 text-[11px] leading-snug text-muted">{row.call}</span>
          <span className={cx('shrink-0 text-[10px] font-medium', row.tone)}>{row.verdict}</span>
        </motion.div>
      ))}
      <p className="mt-1 text-[10px] leading-snug text-faint">
        A practitioner in the task’s field makes the call; a senior lead adjudicates disagreements.
      </p>
    </div>
  )
}

const qualitySignals = [
  { label: 'Calibrated before production', note: 'Every reviewer', tone: 'bg-accent-2/70' },
  { label: 'Disagreements adjudicated', note: 'Reviewed by a lead', tone: 'bg-accent' },
  { label: 'Criteria versioned', note: 'Changed, not patched', tone: 'bg-accent-3/80' },
]

function QualityVisual() {
  return (
    <div className="absolute inset-0 flex flex-col justify-center gap-2 p-6 sm:max-w-[440px]">
      {qualitySignals.map((signal, i) => (
        <motion.div
          key={signal.label}
          initial={{ opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1, duration: 0.45 }}
          className="depth relative flex items-center gap-3 rounded-[12px] bg-bg/50 px-3.5 py-3"
        >
          <span className={cx('round size-2.5 shrink-0', signal.tone)} />
          <span className="text-[12px] font-medium">{signal.label}</span>
          <span className="ml-auto text-right text-[10px] text-faint">{signal.note}</span>
          <ChevronRight className="size-3 shrink-0 text-faint" />
        </motion.div>
      ))}
      <p className="mt-1 text-[10px] leading-snug text-faint">
        A program is only as good as its agreement rate. Calibration and adjudication are built into every cycle.
      </p>
    </div>
  )
}
