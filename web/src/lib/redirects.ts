const INTERNAL_BASE = 'http://echelonify.internal'
const ALLOWED_PREFIXES = ['/portal', '/admin', '/apply', '/signin', '/experts']

/**
 * Returns a safe internal path for post-sign-in navigation, or '' when the value
 * is missing, external, or outside the app's known areas. Parsing against a fixed
 * base normalises the tricks (`//host`, `/\host`, encoded slashes, whitespace)
 * that a prefix check alone misses.
 */
export function safeNextPath(value: string): string {
  const candidate = value.trim()
  if (!candidate || !candidate.startsWith('/')) return ''

  let url: URL
  try {
    url = new URL(candidate, INTERNAL_BASE)
  } catch {
    return ''
  }

  if (url.origin !== INTERNAL_BASE) return ''

  const path = url.pathname
  const allowed = ALLOWED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
  if (!allowed) return ''

  return `${path}${url.search}${url.hash}`
}
