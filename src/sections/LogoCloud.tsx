import { Code2, Gamepad2, Landmark, LifeBuoy, Plane, Scale, ShoppingBag, Stethoscope, type LucideIcon } from 'lucide-react'

import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { domains, expertise } from '../content'

const icons: Record<string, LucideIcon> = {
  shopping: ShoppingBag,
  travel: Plane,
  code: Code2,
  bank: Landmark,
  support: LifeBuoy,
  health: Stethoscope,
  legal: Scale,
  game: Gamepad2,
}

export function LogoCloud() {
  const doubled = [...domains, ...domains]
  return (
    <section id="domains" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow={expertise.eyebrow}
          title={expertise.title}
          description={expertise.description}
        />
        <Reveal>
          <p className="mt-12 text-center text-[13px] text-faint">{expertise.note}</p>
        </Reveal>
        <div className="section-mask relative mt-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
          <ul className="flex w-max animate-marquee items-center gap-12 pr-12 hover:[animation-play-state:paused]">
            {doubled.map((domain, i) => {
              const Icon = icons[domain.icon]
              return (
                <li key={`${domain.name}-${i}`} className="flex items-center gap-2.5 text-[16px] font-medium tracking-tight text-fg/45">
                  {Icon ? <Icon className="size-4.5" strokeWidth={1.6} /> : null}
                  {domain.name}
                </li>
              )
            })}
          </ul>
        </div>
      </Container>
    </section>
  )
}
