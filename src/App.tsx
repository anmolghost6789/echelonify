import { useEffect } from 'react'

import { ExpertsPage } from './pages/ExpertsPage'
import { Home } from './pages/Home'
import { Footer } from './sections/Footer'
import { Nav } from './sections/Nav'

const pages = {
  home: {
    title: 'Echelonify — Expert-led AI evaluation for AI agents',
    description:
      'Echelonify is an expert-led AI evaluation services company, helping AI labs and enterprises assess agent performance through structured evaluations, rubric engineering and domain expert review.',
  },
  experts: {
    title: 'Evaluators — Echelonify',
    description:
      'Get paid to grade the work of AI agents. Join the Echelonify expert network: evaluate agent transcripts, test evaluation criteria and rewrite what fails, with hourly pay and weekly payouts.',
  },
}

function currentPage() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path === '/experts' ? 'experts' : 'home'
}

export function App() {
  const page = currentPage()

  useEffect(() => {
    const meta = pages[page]
    document.title = meta.title
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', meta.description)
  }, [page])

  return (
    <>
      <Nav page={page} />
      {page === 'experts' ? <ExpertsPage /> : <Home />}
      <Footer />
    </>
  )
}
