import { Cta } from '../sections/Cta'
import { Deliverables } from '../sections/Deliverables'
import { Features } from '../sections/Features'
import { Hero } from '../sections/Hero'
import { LogoCloud } from '../sections/LogoCloud'
import { Problem } from '../sections/Problem'
import { Steps } from '../sections/Steps'
import { Trust } from '../sections/Trust'
import { WhatWeDo } from '../sections/WhatWeDo'
import { businessCta, method } from '../content'

export function Home() {
  return (
    <main>
      <Hero />
      <Problem />
      <WhatWeDo />
      <Features />
      <Deliverables />
      <LogoCloud />
      <Steps content={method} />
      <Trust />
      <Cta content={businessCta} />
    </main>
  )
}
