import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { problem } from '../content'

export function Problem() {
  return (
    <section id="problem" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow={problem.eyebrow}
          title={problem.title}
          description={problem.description}
          align="left"
        />

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {problem.items.map((item, i) => (
            <Reveal key={item.title} delay={i * 0.08} className="h-full">
              <article className="depth relative flex h-full flex-col rounded-card bg-surface p-7 shadow-glow">
                <span className="text-[12px] font-medium tabular-nums text-accent">0{i + 1}</span>
                <h3 className="mt-4 text-[17px] font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.description}</p>
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-12">
          <p className="max-w-3xl border-l-2 border-accent/50 pl-5 text-[18px] leading-relaxed text-fg/90 sm:text-[20px]">
            {problem.closing}
          </p>
        </Reveal>
      </Container>
    </section>
  )
}
