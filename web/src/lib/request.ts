import { headers } from 'next/headers'

/** Best-effort client address for rate limiting; falls back to a single local bucket. */
export async function clientKey(): Promise<string> {
  const store = await headers()
  const forwarded = store.get('x-forwarded-for')
  const address = forwarded?.split(',')[0]?.trim() || store.get('x-real-ip')
  return address || 'local'
}
