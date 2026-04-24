import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { buildQuery, ApiError, NetworkError, request } from './client'

// ---------------------------------------------------------------------------
// buildQuery
// ---------------------------------------------------------------------------
describe('buildQuery', () => {
  it('returns empty string for empty object', () => {
    expect(buildQuery({})).toBe('')
  })

  it('returns empty string when all values are undefined', () => {
    expect(buildQuery({ a: undefined, b: undefined })).toBe('')
  })

  it('returns empty string when all values are null', () => {
    expect(buildQuery({ a: null })).toBe('')
  })

  it('returns empty string when all values are empty strings', () => {
    expect(buildQuery({ city: '' })).toBe('')
  })

  it('includes a string value', () => {
    expect(buildQuery({ city: 'Miami' })).toBe('?city=Miami')
  })

  it('includes a number value', () => {
    expect(buildQuery({ page: 1 })).toBe('?page=1')
  })

  it('includes zero (falsy number)', () => {
    expect(buildQuery({ min_sqft: 0 })).toBe('?min_sqft=0')
  })

  it('includes false (falsy boolean)', () => {
    expect(buildQuery({ active: false })).toBe('?active=false')
  })

  it('omits undefined values but keeps others', () => {
    expect(buildQuery({ city: 'Miami', state: undefined })).toBe('?city=Miami')
  })

  it('omits null values but keeps others', () => {
    expect(buildQuery({ city: 'Miami', state: null })).toBe('?city=Miami')
  })

  it('URL-encodes spaces (URLSearchParams uses +)', () => {
    const q = buildQuery({ search: 'foo bar' })
    // Accept both `+` (URLSearchParams default) and `%20` (RFC 3986) — no other encoding is valid.
    expect(q === '?search=foo+bar' || q === '?search=foo%20bar').toBe(true)
  })

  it('encodes literal `+` in values as %2B (not raw +)', () => {
    // Regression bait: if a naive refactor used encodeURI instead of
    // URLSearchParams, a literal + would survive unencoded and be
    // misinterpreted as a space on the server.
    const q = buildQuery({ search: 'a+b' })
    expect(q).toBe('?search=a%2Bb')
  })

  it('includes multiple params with leading ?', () => {
    const q = buildQuery({ city: 'Miami', state: 'FL', page: 2 })
    expect(q).toContain('city=Miami')
    expect(q).toContain('state=FL')
    expect(q).toContain('page=2')
    expect(q.startsWith('?')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// ApiError
// ---------------------------------------------------------------------------
describe('ApiError', () => {
  it('is an instance of Error', () => {
    expect(new ApiError(404, 'Not found', null)).toBeInstanceOf(Error)
  })

  it('is an instance of ApiError', () => {
    expect(new ApiError(404, 'Not found', null)).toBeInstanceOf(ApiError)
  })

  it('stores status', () => {
    expect(new ApiError(401, 'Unauthorized', null).status).toBe(401)
  })

  it('stores message', () => {
    expect(new ApiError(404, 'Not found', null).message).toBe('Not found')
  })

  it('stores body', () => {
    const body = { detail: 'Not found' }
    expect(new ApiError(404, 'Not found', body).body).toBe(body)
  })

  it('has name ApiError', () => {
    expect(new ApiError(500, 'Err', null).name).toBe('ApiError')
  })
})

// ---------------------------------------------------------------------------
// NetworkError
// ---------------------------------------------------------------------------
describe('NetworkError', () => {
  it('is an instance of Error', () => {
    expect(new NetworkError('Timeout')).toBeInstanceOf(Error)
  })

  it('stores message', () => {
    expect(new NetworkError('Timeout').message).toBe('Timeout')
  })

  it('stores cause when provided', () => {
    const cause = new TypeError('Failed to fetch')
    expect(new NetworkError('Timeout', cause).cause).toBe(cause)
  })

  it('cause is undefined when not provided', () => {
    expect(new NetworkError('Timeout').cause).toBeUndefined()
  })

  it('has name NetworkError', () => {
    expect(new NetworkError('Timeout').name).toBe('NetworkError')
  })
})

// ---------------------------------------------------------------------------
// request
// ---------------------------------------------------------------------------
describe('request', () => {
  function mockFetch(body: unknown, status = 200) {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(body), { status }),
    )
  }

  // vi.stubGlobal replaces the Node 18+ built-in `fetch` with a vi.fn(). After
  // the stub is in place, `vi.mocked(fetch)` returns the typed mock handle so
  // tests can chain .mockResolvedValueOnce / .mockRejectedValueOnce. Without
  // the stub, `fetch` is the real global and vi.mocked won't work.
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns parsed JSON on 200', async () => {
    mockFetch({ status: 'ok' })
    expect(await request<{ status: string }>('/healthz')).toEqual({ status: 'ok' })
  })

  it('calls fetch with base URL prepended to path', async () => {
    mockFetch({})
    await request('/healthz')
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      expect.stringMatching(/\/healthz$/),
      expect.any(Object),
    )
  })

  it('throws ApiError on 404', async () => {
    mockFetch({ detail: 'Not found' }, 404)
    await expect(request('/missing')).rejects.toBeInstanceOf(ApiError)
  })

  it('throws ApiError with correct status on 401', async () => {
    mockFetch({ detail: 'Unauthorized' }, 401)
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.status === 401,
    )
  })

  it('throws ApiError on 500', async () => {
    mockFetch({ detail: 'Internal' }, 500)
    await expect(request('/deals')).rejects.toBeInstanceOf(ApiError)
  })

  it('extracts detail string from error body as message', async () => {
    mockFetch({ detail: 'Custom message' }, 422)
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.message === 'Custom message',
    )
  })

  it('joins detail array (FastAPI validation errors) into message', async () => {
    mockFetch({ detail: [{ msg: 'field required' }, { msg: 'invalid value' }] }, 422)
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.message === 'field required; invalid value',
    )
  })

  it('JSON-stringifies primitive items in a detail array', async () => {
    // When FastAPI-style validation returns non-object entries in `detail`,
    // extractErrorMessage falls through to JSON.stringify per item.
    mockFetch({ detail: [1, 2, 'raw'] }, 422)
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.message === '1; 2; "raw"',
    )
  })

  it('falls back to statusText for an empty detail array', async () => {
    // Empty `detail: []` is falsy-length → extractErrorMessage returns null →
    // ApiError.message falls back to response.statusText.
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: [] }), {
        status: 418,
        statusText: "I'm a teapot",
      }),
    )
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.message === "I'm a teapot",
    )
  })

  it('falls back to body.message when `detail` is absent', async () => {
    // Non-FastAPI servers sometimes return { message: "..." } instead.
    mockFetch({ message: 'legacy error shape' }, 500)
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.message === 'legacy error shape',
    )
  })

  it('falls back to statusText when body is a bare string (non-object)', async () => {
    // If the backend returns plain text on error, extractErrorMessage has
    // nothing to pull from (body is a string, not an object with .detail or
    // .message), so the message falls back to the HTTP statusText.
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response('something broke', { status: 500, statusText: 'Server Error' }),
    )
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.message === 'Server Error',
    )
  })

  it('throws NetworkError when fetch rejects', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(request('/deals')).rejects.toBeInstanceOf(NetworkError)
  })

  it('throws NetworkError when response body stream errors mid-read', async () => {
    // Simulate a connection reset after headers are flushed but before the body
    // finishes streaming. client.ts wraps response.text() in try/catch and
    // surfaces a NetworkError with "Failed to read response body", preserving
    // the original error as `cause` for debuggability.
    const streamErr = new Error('stream reset')
    const resp = new Response('{}', { status: 200 })
    vi.spyOn(resp, 'text').mockRejectedValueOnce(streamErr)
    vi.mocked(fetch).mockResolvedValueOnce(resp)
    await expect(request('/deals')).rejects.toSatisfy(
      (e: unknown) =>
        e instanceof NetworkError &&
        e.message.includes('Failed to read response body') &&
        e.cause === streamErr,
    )
  })

  it('sends Accept: application/json on every request', async () => {
    mockFetch({})
    await request('/healthz')
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['Accept']).toBe('application/json')
  })

  it('sends Content-Type: application/json when body is present', async () => {
    mockFetch({})
    await request('/deals/import', { method: 'POST', body: JSON.stringify([]) })
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
  })

  it('does NOT send Content-Type when no body', async () => {
    mockFetch({})
    await request('/deals')
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['Content-Type']).toBeUndefined()
  })

  it('returns null for empty response body', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 200 }))
    expect(await request('/healthz')).toBeNull()
  })

  it('returns raw string when response is not valid JSON', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('plain text', { status: 200 }))
    expect(await request<string>('/healthz')).toBe('plain text')
  })

  it('caller-supplied headers override defaults (last-write-wins merge order)', async () => {
    // client.ts spreads `init.headers` LAST in the merge, so a caller can
    // intentionally override Accept. If the spread order ever flips, this
    // test catches it before silent contract drift ships to production.
    mockFetch({})
    await request('/healthz', {
      headers: { Accept: 'text/plain', 'X-Custom': 'yes' },
    })
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['Accept']).toBe('text/plain')
    expect(headers['X-Custom']).toBe('yes')
  })

  it('passes additional caller headers through alongside defaults', async () => {
    // Ensures the merge doesn't clobber non-default headers when the
    // caller supplies extras. Protects the common case of per-call
    // correlation IDs, auth tokens, etc.
    mockFetch({})
    await request('/deals', {
      headers: { 'X-Request-Id': 'abc-123' },
    })
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['Accept']).toBe('application/json') // default preserved
    expect(headers['X-Request-Id']).toBe('abc-123')
  })

  it('silently drops Headers-instance input (documents spread limitation)', async () => {
    // Spreading a Headers instance in an object literal yields {} because
    // Headers has no own enumerable properties. client.ts does
    // `{ ...init?.headers }` — callers MUST use plain objects. This test
    // locks down current behavior so a future caller passing `new Headers()`
    // isn't surprised silently. The day client.ts handles Headers explicitly,
    // this assertion fails on purpose — a signal to update both sites.
    mockFetch({})
    const headerInput = new Headers({ 'X-Custom': 'value' })
    await request('/healthz', { headers: headerInput })
    const [, init] = vi.mocked(fetch).mock.calls[0]
    const headers = (init?.headers ?? {}) as Record<string, string>
    expect(headers['X-Custom']).toBeUndefined()
    expect(headers['Accept']).toBe('application/json') // defaults still set
  })
})
