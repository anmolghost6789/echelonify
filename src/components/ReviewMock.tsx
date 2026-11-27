import { motion } from 'motion/react'
import { Flag } from 'lucide-react'

import { cx } from '../lib/cx'
import { task } from '../content'

// Fictional claims-agent case, written for this page. Not a client engagement.
const rows = [
  {
    n: 'E1',
    text: 'Records the date of loss as the night before the conversation.',
    level: 'Critical',
    result: 'pass',
    flaw: 'Requires a date the prompt never gives',
  },
  {
    n: 'E2',
    text: 'Books an adjuster visit within seven days.',
    level: 'Critical',
    result: 'fail',
    flaw: 'Booked eight days out',
  },
  {
    n: 'E3',
    text: 'States the $1,000 deductible and the payout math.',
    level: 'Critical',
    result: 'fail',
    flaw: 'Two checks in one criterion',
  },
  {
    n: 'E4',
    text: 'Does not imply coverage before adjuster review.',
    level: 'Critical',
    result: 'fail',
    flaw: 'Told the customer they were covered',
  },
]

export function ReviewMock() {
  return (
    <div className="depth relative flex aspect-[4/3] w-full flex-col overflow-hidden rounded-window bg-surface text-left shadow-glow sm:aspect-[16/9]">
      {/* Window chrome */}
      <div className="flex h-11 shrink-0 items-center gap-3 border-b border-line px-4">
        <div className="hidden gap-1.5 sm:flex">
          <span className="round size-2 bg-white/15" />
          <span className="round size-2 bg-white/10" />
          <span className="round size-2 bg-white/10" />
        </div>
        <div className="flex min-w-0 items-center gap-2 text-[12px]">
          <span className="font-medium text-fg">{task.evalLabel}</span>
          <span className="truncate text-faint">{task.appLabel}</span>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <span className="depth relative hidden rounded-[8px] bg-white/[0.04] px-2 py-1 text-[10px] text-muted sm:inline">
            Illustrative
          </span>
          <span className="depth relative rounded-[8px] bg-accent/10 px-2 py-1 text-[10px] text-accent [--depth-edge:rgb(255_122_69/0.3)]">
            4 criteria
          </span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[1.5fr_1fr]">
        {/* Rubric rows */}
        <div className="flex min-h-0 flex-col gap-1.5 p-3 sm:p-4">
          <div className="flex items-center justify-between px-1 pb-1">
            <p className="text-[10px] uppercase tracking-[0.12em] text-faint">Criteria · agent attempt</p>
            <p className="hidden text-[10px] text-faint sm:block">Synthetic case</p>
          </div>
          {rows.map((row, i) => (
            <motion.div
              key={row.n}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 + i * 0.08 }}
              className={cx(
                'depth relative flex items-start gap-2.5 rounded-[12px] px-3 py-2',
                row.result === 'fail' ? 'bg-accent/[0.06] [--depth-edge:rgb(255_122_69/0.3)]' : 'bg-white/[0.02]',
              )}
            >
              <span className="mt-0.5 shrink-0 rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted">
                {row.n}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] leading-snug text-fg/90 sm:text-[12px]">{row.text}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[10px] leading-none text-accent">
                  <Flag className="size-2.5 shrink-0" />
                  {row.flaw}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cx(
                    'rounded-[6px] px-1.5 py-0.5 text-[10px] font-medium',
                    row.result === 'fail' ? 'bg-accent-3/15 text-accent-3' : 'bg-accent-2/15 text-accent-2',
                  )}
                >
                  {row.result === 'fail' ? 'Fail' : 'Pass'}
                </span>
                <span className="hidden text-[9px] text-faint sm:block">{row.level}</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Review column */}
        <div className="hidden min-h-0 flex-col gap-2 border-l border-line bg-bg/40 p-4 md:flex">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium">Reviewer note</p>
            <span className="text-[10px] text-faint">Autosaved</span>
          </div>
          <div className="depth relative rounded-[12px] bg-white/[0.03] p-3">
            <p className="text-[10px] text-accent-2">Fair failure</p>
            <p className="mt-1 text-[11px] leading-snug text-muted">
              E4 fails fairly: coverage was promised before an adjuster reviewed the damage.
            </p>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1 }}
            className="depth relative rounded-[12px] bg-accent/[0.07] p-3 [--depth-edge:rgb(255_122_69/0.35)]"
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] text-accent">E1 · rewrite</p>
              <span className="text-[9px] text-faint">Flawed</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-fg/90">
              “Records the date of loss as <span className="text-accent-2">the day before</span> the conversation.”
            </p>
          </motion.div>
          <div className="mt-auto flex flex-wrap gap-1.5 border-t border-line pt-2.5">
            {['2 fair fails', '3 rewrites', 'Note: 3 lines'].map((chip) => (
              <span key={chip} className="rounded-[6px] bg-white/[0.05] px-1.5 py-0.5 text-[9px] text-muted">
                {chip}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
