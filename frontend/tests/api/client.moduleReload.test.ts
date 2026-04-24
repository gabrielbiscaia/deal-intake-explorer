/**
 * Isolated tests for module-level constants in client.ts (`baseUrl`, `apiKey`).
 *
 * These constants are read from `import.meta.env` at module load, so the
 * only way to verify different env configurations is to reset the module
 * graph and re-import with new stubs. Keeping these tests in a dedicated
 * file removes the describe-ordering hazard that would otherwise exist in
 * client.test.ts (a `vi.resetModules()` call there would invalidate the
 * file's static import of `request`).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

describe('request — X-API-Key header', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.mocked(fetch).mockResolvedValueOnce(new Response('{}', { status: 200 }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('sends X-API-Key when VITE_API_KEY is set at module load', async () => {
    vi.stubEnv('VITE_API_KEY', 'top-secret')
    vi.resetModules()
    const { request } = await import('@/api/client')
    await request('/deals')
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['X-API-Key']).toBe('top-secret')
  })

  it('does NOT send X-API-Key when VITE_API_KEY is empty or unset', async () => {
    vi.stubEnv('VITE_API_KEY', '')
    vi.resetModules()
    const { request } = await import('@/api/client')
    await request('/deals')
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['X-API-Key']).toBeUndefined()
  })
})

describe('request — VITE_API_BASE_URL trailing slash normalization', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.mocked(fetch).mockResolvedValueOnce(new Response('{}', { status: 200 }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('strips a trailing slash from VITE_API_BASE_URL (no doubled slash in the URL)', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.com/')
    vi.resetModules()
    const { request } = await import('@/api/client')
    await request('/deals')
    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('http://api.example.com/deals')
  })

  it('preserves a URL with no trailing slash as-is', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.com')
    vi.resetModules()
    const { request } = await import('@/api/client')
    await request('/deals')
    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('http://api.example.com/deals')
  })

  it('empty VITE_API_BASE_URL yields an empty baseUrl (documents ?? semantics)', async () => {
    // client.ts uses `?? 'http://localhost:8000'` which only triggers on null/
    // undefined. An explicit empty string passes through and produces an
    // empty baseUrl — consistent with Vite's own VITE_ empty-string semantics.
    // The fallback applies when the env var is genuinely absent at build time.
    vi.stubEnv('VITE_API_BASE_URL', '')
    vi.resetModules()
    const { request } = await import('@/api/client')
    await request('/deals')
    const [url] = vi.mocked(fetch).mock.calls[0]
    expect(url).toBe('/deals')
  })
})
