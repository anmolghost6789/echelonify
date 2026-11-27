import Link from 'next/link'
import type { ReactNode } from 'react'

import { cx } from '../lib/cx'

export function Logo({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-tight text-fg">
      <span
        aria-hidden
        className="depth grid size-8 shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-surface-2 to-raised"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="#ffb547" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 16 12 6l6 10" />
          <circle cx="12" cy="18.5" r="1.2" fill="#ffb547" stroke="none" />
        </svg>
      </span>
      Echelonify
    </Link>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-fg text-bg shadow-[inset_0_1px_0_rgb(255_255_255/0.6)] hover:bg-white disabled:opacity-50',
  secondary:
    'depth bg-white/[0.04] text-fg hover:bg-white/[0.08] [--depth-edge:rgb(255_236_224/0.2)] disabled:opacity-50',
  ghost: 'text-muted hover:bg-white/[0.06] hover:text-fg disabled:opacity-50',
  danger: 'bg-accent-3/10 text-red-300 ring-1 ring-inset ring-accent-3/25 hover:bg-accent-3/15',
}

export function buttonClass(variant: ButtonVariant = 'primary', className = ''): string {
  return cx(
    'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-control px-5 text-[14px] font-medium transition-colors disabled:pointer-events-none',
    buttonVariants[variant],
    className,
  )
}


export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('depth rounded-card border border-line bg-surface/70 p-6', className)}>{children}</div>
  )
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-accent">{children}</p>
  )
}

const badgeStyles: Record<string, string> = {
  active: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
  approved: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
  pending: 'bg-amber-400/10 text-amber-300 ring-amber-400/20',
  submitted: 'bg-sky-400/10 text-sky-300 ring-sky-400/20',
  changes_requested: 'bg-amber-400/10 text-amber-300 ring-amber-400/20',
  assigned: 'bg-accent/10 text-accent ring-accent/25',
  unassigned: 'bg-white/[0.04] text-muted ring-line',
  suspended: 'bg-accent-3/10 text-red-300 ring-accent-3/25',
  rejected: 'bg-white/[0.04] text-muted ring-line-strong',
  archived: 'bg-white/[0.04] text-muted ring-line',
}

export function Badge({ value, label }: { value: string; label?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium capitalize ring-1 ring-inset',
        badgeStyles[value] ?? badgeStyles.unassigned,
      )}
    >
      {label ?? value.replaceAll('_', ' ')}
    </span>
  )
}

export function Stat({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <Card className="p-5">
      <p className="text-[12px] uppercase tracking-[0.14em] text-faint">{label}</p>
      <p className="mt-2 text-[28px] font-semibold tracking-tight">{value}</p>
      {note ? <p className="mt-1 text-[13px] text-muted">{note}</p> : null}
    </Card>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-card border border-dashed border-line px-5 py-8 text-center text-[14px] text-muted">{children}</p>
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-fg">{label}</span>
      {children}
      {hint ? <span className="text-[12px] text-faint">{hint}</span> : null}
    </label>
  )
}

export const inputClass =
  'h-11 w-full rounded-control border border-line bg-white/[0.03] px-3.5 text-[14px] text-fg placeholder:text-faint focus:border-accent/50 focus:outline-none'
export const textareaClass =
  'min-h-28 w-full rounded-control border border-line bg-white/[0.03] px-3.5 py-3 text-[14px] leading-relaxed text-fg placeholder:text-faint focus:border-accent/50 focus:outline-none'
