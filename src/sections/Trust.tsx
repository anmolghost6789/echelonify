import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { trust } from '../content'

export function Trust() {
  return (
    <section id="trust" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHeading
              eyebrow={trust.eyebrow}
              title={trust.title}
              description={trust.description}
              align="left"
            />
            <p className="mt-6 max-w-sm text-[13px] leading-relaxed text-faint">{trust.note}</p>
          </div>

          <ul className="flex flex-col">
            {trust.items.map((item, i) => (
              <Reveal key={item.title} delay={i * 0.06}>
                <li className="border-t border-line py-7 first:border-t-0 first:pt-0 last:pb-0">
                  <div className="flex items-baseline gap-4">
                    <span className="text-[12px] font-medium tabular-nums text-accent">0{i + 1}</span>
                    <div>
                      <h3 className="text-[18px] font-semibold tracking-tight">{item.title}</h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.description}</p>
                    </div>
                  </div>
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  )
}
