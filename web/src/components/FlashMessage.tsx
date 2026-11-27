'use client'

import { useSearchParams } from 'next/navigation'

export function FlashMessage() {
  const params = useSearchParams()
  const error = params.get('error')
  const saved = params.get('saved')

  if (!error && !saved) return null

  return (
    <p
      role={error ? 'alert' : 'status'}
      className={
        error
          ? 'mb-6 rounded-control border border-accent-3/25 bg-accent-3/10 px-4 py-3 text-[13px] text-red-200'
          : 'mb-6 rounded-control border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-200'
      }
    >
      {error ?? saved}
    </p>
  )
}
