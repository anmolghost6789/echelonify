import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'

import { Aurora } from '../components/Aurora'
import { Button } from '../components/Button'
import { Container } from '../components/Container'
import { expertsHero } from '../content'

const ease = [0.22, 1, 0.36, 1] as const

export function PageHero() {
  return (
    <section className="relative overflow-hidden pt-36 pb-16 sm:pt-44 sm:pb-20">
      <Aurora />
      <div aria-hidden className="grid-lines absolute inset-x-0 top-0 h-[620px]" />
      <div aria-hidden className="noise pointer-events-none absolute inset-0" />

      <Container className="relative">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            className="text-[12px] font-medium uppercase tracking-[0.18em] text-accent"
          >
            {expertsHero.eyebrow}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease }}
            className="mt-5 text-balance text-[40px] font-semibold leading-[1.03] tracking-[-0.035em] sm:text-[58px] md:text-[66px]"
          >
            {expertsHero.title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease }}
            className="mt-6 max-w-2xl text-pretty text-[17px] leading-relaxed text-muted sm:text-[19px]"
          >
            {expertsHero.description}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease }}
            className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
          >
            <Button size="lg" href={expertsHero.primary.href} className="w-full sm:w-auto">
              {expertsHero.primary.label}
              <ArrowRight />
            </Button>
            <Button
              size="lg"
              variant="secondary"
              href={expertsHero.secondary.href}
              className="w-full sm:w-auto"
            >
              {expertsHero.secondary.label}
            </Button>
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="mt-4 text-[13px] text-faint"
          >
            {expertsHero.footnote}
          </motion.p>
        </div>
      </Container>
    </section>
  )
}
