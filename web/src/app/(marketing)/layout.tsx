import type { ReactNode } from 'react'

import { PublicFooter, PublicHeader } from '@/components/PublicChrome'

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  )
}
