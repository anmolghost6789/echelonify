import { Hono, type Env } from 'hono'
import { bodyLimit } from 'hono/body-limit'

export type ApiOptions = {
  onSubscribe?: (email: string) => Promise<{ demo?: boolean }>
}

/** Creates a Hono instance with the shared `/api/*` middleware and routes. */
export function createApiApp<E extends Env = Env>(options: ApiOptions = {}): Hono<E> {
  const app = new Hono<E>()

  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024, onError: (c) => c.json({ error: 'Request is too large.' }, 413) }))

  app.get('/api/health', (c) => c.json({ ok: true }))

  app.post('/api/subscribe', async (c) => {
    const body = await c.req.json<{ email?: unknown }>().catch(() => null)
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({ error: 'Enter a valid email address.' }, 400)
    }
    if (options.onSubscribe) {
      const outcome = await options.onSubscribe(email)
      return c.json({ ok: true, ...outcome })
    }
    return c.json({ ok: true, demo: true })
  })

  app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

  return app
}
