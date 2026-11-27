import { Container } from '../components/Container'
import { Reveal } from '../components/Reveal'
import { SectionHeading } from '../components/SectionHeading'
import { evaluatorWork } from '../content'

export function Work() {
  return (
    <section id="work" className="scroll-mt-24 border-t border-line py-24 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow={evaluatorWork.eyebrow}
          title={evaluatorWork.title}
          description={evaluatorWork.description}
        />

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {evaluatorWork.items.map((item, i) => (
            <Reveal key={item.title} delay={i * 0.08} className="h-full">
              <article className="depth relative flex h-full flex-col rounded-card bg-surface p-7 shadow-glow">
                <span className="grid size-9 place-items-center rounded-[11px] bg-white/[0.05] text-accent">
                  <span className="text-[12px] font-semibold tabular-nums">0{i + 1}</span>
                </span>
                <h3 className="mt-5 text-[17px] font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  )
}
