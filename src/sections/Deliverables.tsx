import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { deliverables } from '../content'

export function Deliverables() {
  return (
    <section id="deliverables" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow={deliverables.eyebrow}
          title={deliverables.title}
          description={deliverables.description}
        />
        <div className="mt-14 grid gap-4 md:grid-cols-2">
          {deliverables.items.map((item, i) => (
            <Reveal key={item.title} delay={(i % 2) * 0.08}>
              <article className="depth group relative flex h-full flex-col rounded-card bg-surface p-7 shadow-glow transition-colors duration-300 hover:[--depth-edge:rgb(255_236_224/0.22)] sm:p-8">
                <span className="font-mono text-[12px] tabular-nums text-accent">{item.n}.</span>
                <h3 className="mt-4 text-[18px] font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}
