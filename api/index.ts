import { createApiApp } from '../src/api'

const app = createApiApp()

export default {
  fetch: (request: Request) => app.fetch(request),
}
