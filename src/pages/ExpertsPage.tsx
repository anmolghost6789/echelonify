import { Cta } from '../sections/Cta'
import { Faq } from '../sections/Faq'
import { PageHero } from '../sections/PageHero'
import { Pay } from '../sections/Pay'
import { Showcase } from '../sections/Showcase'
import { Steps } from '../sections/Steps'
import { Work } from '../sections/Work'
import { applyCta, evaluatorSteps } from '../content'

export function ExpertsPage() {
  return (
    <main>
      <PageHero />
      <Work />
      <Steps content={evaluatorSteps} />
      <Showcase />
      <Pay />
      <Faq />
      <Cta content={applyCta} />
    </main>
  )
}
