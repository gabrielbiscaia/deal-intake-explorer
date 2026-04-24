import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ImportReport } from '../types/deals'

vi.mock('./client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./client')>()
  return { ...actual, request: vi.fn() }
})

import { importDeals, listDeals } from './deals'
import { request } from './client'

const mockRequest = vi.mocked(request)

const IMPORT_REPORT: ImportReport = {
  imported: 14,
  skipped_duplicate: 3,
  invalid: [{ index: 0, tenant: 'Bad Row', errors: ['address_missing'] }],
}

// Simulates the raw wire shape: rent_psf arrives as Pydantic Decimal-string
const RAW_PAGE = {
  items: [
    {
      id: 1, tenant_name: 'Acme', street: '100 Main St', city: 'Miami',
      state: 'FL', zip: '33101', size_sqft: 10000,
      rent_psf: '34.00',   // Decimal-as-string from Pydantic
      lease_type: 'NNN', start_date: '2024-01-01', term_months: 60,
      source: 'test', created_at: '2024-01-01T00:00:00Z', is_outlier: false,
    },
    {
      id: 2, tenant_name: 'Beta Corp', street: '200 Ocean Dr', city: 'Miami',
      state: 'FL', zip: '33139', size_sqft: 5000,
      rent_psf: null,      // missing rent
      lease_type: 'GROSS', start_date: '2024-03-01', term_months: 36,
      source: 'test', created_at: '2024-03-01T00:00:00Z', is_outlier: false,
    },
  ],
  total: 2, page: 1, page_size: 25,
}

describe('importDeals', () => {
  beforeEach(() => { mockRequest.mockReset() })

  it('calls POST /deals/import with the raw array as JSON body', async () => {
    mockRequest.mockResolvedValueOnce(IMPORT_REPORT)
    const raw = [{ tenant: 'Acme', address: '...' }]
    await importDeals(raw)
    expect(mockRequest).toHaveBeenCalledWith('/deals/import', {
      method: 'POST',
      body: JSON.stringify(raw),
    })
  })

  it('returns the ImportReport from the server', async () => {
    mockRequest.mockResolvedValueOnce(IMPORT_REPORT)
    expect(await importDeals([])).toEqual(IMPORT_REPORT)
  })

  it('propagates ApiError from request', async () => {
    const { ApiError } = await import('./client')
    mockRequest.mockRejectedValueOnce(new ApiError(401, 'Unauthorized', null))
    await expect(importDeals([])).rejects.toBeInstanceOf(ApiError)
  })
})

describe('listDeals', () => {
  beforeEach(() => { mockRequest.mockReset() })

  it('calls GET /deals with no query string when params are empty', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_PAGE, items: [] })
    await listDeals({})
    expect(mockRequest).toHaveBeenCalledWith('/deals')
  })

  it('builds correct query string for city + state', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_PAGE, items: [] })
    await listDeals({ city: 'Miami', state: 'FL' })
    expect(mockRequest).toHaveBeenCalledWith('/deals?city=Miami&state=FL')
  })

  it('includes all provided optional params in query string', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_PAGE, items: [] })
    await listDeals({ city: 'Miami', state: 'FL', page: 2, page_size: 50, sort: 'rent_psf', order: 'asc' })
    const url = mockRequest.mock.calls[0][0] as string
    expect(url).toContain('city=Miami')
    expect(url).toContain('page=2')
    expect(url).toContain('page_size=50')
    expect(url).toContain('sort=rent_psf')
    expect(url).toContain('order=asc')
  })

  it('omits undefined params from query string', async () => {
    mockRequest.mockResolvedValueOnce({ ...RAW_PAGE, items: [] })
    await listDeals({ city: 'Miami', state: undefined })
    const url = mockRequest.mock.calls[0][0] as string
    expect(url).toContain('city=Miami')
    expect(url).not.toContain('state=')
  })

  it('coerces Decimal-string rent_psf to number', async () => {
    mockRequest.mockResolvedValueOnce(RAW_PAGE)
    const result = await listDeals({})
    expect(result.items[0].rent_psf).toBe(34)
    expect(typeof result.items[0].rent_psf).toBe('number')
  })

  it('preserves null rent_psf', async () => {
    mockRequest.mockResolvedValueOnce(RAW_PAGE)
    const result = await listDeals({})
    expect(result.items[1].rent_psf).toBeNull()
  })

  it('passes non-rent fields through unchanged', async () => {
    mockRequest.mockResolvedValueOnce(RAW_PAGE)
    const { items } = await listDeals({})
    expect(items[0].id).toBe(1)
    expect(items[0].tenant_name).toBe('Acme')
    expect(items[0].is_outlier).toBe(false)
  })

  it('returns pagination metadata unchanged', async () => {
    mockRequest.mockResolvedValueOnce(RAW_PAGE)
    const result = await listDeals({})
    expect(result.total).toBe(2)
    expect(result.page).toBe(1)
    expect(result.page_size).toBe(25)
  })

  it('propagates ApiError from request', async () => {
    const { ApiError } = await import('./client')
    mockRequest.mockRejectedValueOnce(new ApiError(500, 'Server error', null))
    await expect(listDeals({})).rejects.toBeInstanceOf(ApiError)
  })
})
