import { createApiApp } from '../api'

// The Worker in front of the static site. Add API routes here; everything
// else falls through to the built assets (single-page-application mode).
type Env = {
  ASSETS: Fetcher
}

const app = createApiApp<{ Bindings: Env }>()

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
