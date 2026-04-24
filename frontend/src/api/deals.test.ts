import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  IMPORT_REPORT_FIXTURE,
  RAW_DEALS_PAGE_FIXTURE,
  RAW_DEALS_PAGE_ALL_DECIMAL_FIXTURE,
} from './__fixtures__/wireShapes'

// vi.mock is hoisted above all imports — the factory must therefore be inline,
// not imported from a helper. The pattern is duplicated across deals.test.ts
// and analytics.test.ts because vitest's hoisting model forbids factoring it
// out into a shared helper file.
vi.mock('./client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./client')>()
  return { ...actual, request: vi.fn() }
})

import { importDeals, listDeals } from './deals'
import { request, ApiError } from './client'

const mockRequest = vi.mocked(request)

describe('importDeals', () => {
  beforeEach(() => {
    mockRequest.mockReset()
  })

  it('calls POST /deals/import with the raw array as JSON body', async () => {
    mockRequest.mockResolvedValueOnce(IMPORT_REPORT_FIXTURE)
    const raw = [{ tenant: 'Acme', address: '...' }]
    await importDeals(raw)
    expect(mockRequest).toHaveBeenCalledWith('/deals/import', {
      method: 'POST',
      body: JSON.stringify(raw),
    })
  })

  it('returns the ImportReport from the server', async () => {
    mockRequest.mockResolvedValueOnce(IMPORT_REPORT_FIXTURE)
    expect(await importDeals([])).toEqual(IMPORT_REPORT_FIXTURE)
  })

  it('propagates ApiError from request', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(401, 'Unauthorized', null))
    await expect(importDeals([])).rejects.toBeInstanceOf(ApiError)
  })
})

describe('listDeals', () => {
  beforeEach(() => {
    mockRequest.mockReset()
  })

  it('calls GET /deals with no query string when params are empty', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_DEALS_PAGE_FIXTURE, items: [] })
    await listDeals({})
    expect(mockRequest).toHaveBeenCalledWith('/deals')
  })

  it('builds correct query string for city + state', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_DEALS_PAGE_FIXTURE, items: [] })
    await listDeals({ city: 'Miami', state: 'FL' })
    expect(mockRequest).toHaveBeenCalledWith('/deals?city=Miami&state=FL')
  })

  it('includes all provided optional params in query string', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_DEALS_PAGE_FIXTURE, items: [] })
    await listDeals({
      city: 'Miami',
      state: 'FL',
      page: 2,
      page_size: 50,
      sort: 'rent_psf',
      order: 'asc',
    })
    const url = mockRequest.mock.calls[0][0] as string
    expect(url).toContain('city=Miami')
    expect(url).toContain('page=2')
    expect(url).toContain('page_size=50')
    expect(url).toContain('sort=rent_psf')
    expect(url).toContain('order=asc')
  })

  it('omits undefined params from query string', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_DEALS_PAGE_FIXTURE, items: [] })
    await listDeals({ city: 'Miami', state: undefined })
    const url = mockRequest.mock.calls[0][0] as string
    expect(url).toContain('city=Miami')
    expect(url).not.toContain('state=')
  })

  it('coerces Decimal-string rent_psf to number', async () => {
    mockRequest.mockResolvedValueOnce(RAW_DEALS_PAGE_FIXTURE)
    const result = await listDeals({})
    expect(result.items[0].rent_psf).toBe(34)
    expect(typeof result.items[0].rent_psf).toBe('number')
  })

  it('preserves null rent_psf', async () => {
    mockRequest.mockResolvedValueOnce(RAW_DEALS_PAGE_FIXTURE)
    const result = await listDeals({})
    expect(result.items[1].rent_psf).toBeNull()
  })

  it('passes non-rent fields through unchanged', async () => {
    mockRequest.mockResolvedValueOnce(RAW_DEALS_PAGE_FIXTURE)
    const { items } = await listDeals({})
    expect(items[0].id).toBe(1)
    expect(items[0].tenant_name).toBe('Acme')
    expect(items[0].is_outlier).toBe(false)
  })

  it('returns pagination metadata unchanged', async () => {
    mockRequest.mockResolvedValueOnce(RAW_DEALS_PAGE_FIXTURE)
    const result = await listDeals({})
    expect(result.total).toBe(2)
    expect(result.page).toBe(1)
    expect(result.page_size).toBe(25)
  })

  it('propagates ApiError from request', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(500, 'Server error', null))
    await expect(listDeals({})).rejects.toBeInstanceOf(ApiError)
  })

  it('coerces rent_psf on EVERY item in the page, not just the first', async () => {
    // Regression guard: if raw.items.map(coerceItem) were ever replaced with
    // slice(0,1).map(...) or a per-index branch, the default RAW_DEALS_PAGE
    // fixture (items[0] Decimal + items[1] null) would still pass the old
    // single-item assertion. This fixture seeds Decimal strings on BOTH
    // items so any skipped-item regression fails loudly.
    mockRequest.mockResolvedValueOnce(RAW_DEALS_PAGE_ALL_DECIMAL_FIXTURE)
    const result = await listDeals({})
    expect(result.items).toHaveLength(2)
    for (const item of result.items) {
      expect(typeof item.rent_psf).toBe('number')
      expect(Number.isFinite(item.rent_psf)).toBe(true)
    }
    expect(result.items[0].rent_psf).toBe(52.75)
    expect(result.items[1].rent_psf).toBe(38.25)
  })
})

describe('listDeals — coerceItem schema-drift warning', () => {
  // coerceItem dev-warns when is_outlier is missing/non-boolean so the signal
  // isn't swallowed silently. This only fires under import.meta.env.DEV —
  // in vitest, DEV is true by default.
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    mockRequest.mockReset()
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    warnSpy.mockRestore()
  })

  it('warns when is_outlier is missing from the server payload', async () => {
    const driftedItem = {
      ...RAW_DEALS_PAGE_FIXTURE.items[0],
      is_outlier: undefined,
    }
    mockRequest.mockResolvedValueOnce({
      ...RAW_DEALS_PAGE_FIXTURE,
      items: [driftedItem],
    })
    await listDeals({})
    expect(warnSpy).toHaveBeenCalled()
    const msg = warnSpy.mock.calls[0]?.[0] as string
    expect(msg).toContain('is_outlier')
  })

  it('does NOT warn when is_outlier is a valid boolean', async () => {
    mockRequest.mockResolvedValueOnce(RAW_DEALS_PAGE_FIXTURE)
    await listDeals({})
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
