import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  RAW_MARKET_SUMMARY_FIXTURE,
  NULL_MARKET_SUMMARY_FIXTURE,
} from '../__fixtures__/wireShapes'
import type { MarketSummary } from '@/types/deals'

// vi.mock is hoisted above all imports — the factory must therefore be inline,
// not imported from a helper. The pattern is duplicated across deals.test.ts
// and analytics.test.ts because vitest's hoisting model forbids factoring it
// out into a shared helper file.
vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/client')>()
  return { ...actual, request: vi.fn() }
})

import { getMarketSummary } from '@/api/analytics'
import { request, ApiError } from '@/api/client'

const mockRequest = vi.mocked(request)

describe('getMarketSummary', () => {
  beforeEach(() => {
    mockRequest.mockReset()
  })

  it('calls GET /analytics/market-summary with city and state', async () => {
    mockRequest.mockResolvedValueOnce(RAW_MARKET_SUMMARY_FIXTURE)
    await getMarketSummary({ city: 'Miami', state: 'FL' })
    expect(mockRequest).toHaveBeenCalledWith(
      '/analytics/market-summary?city=Miami&state=FL',
    )
  })

  it('includes optional sqft params when provided', async () => {
    mockRequest.mockResolvedValueOnce(RAW_MARKET_SUMMARY_FIXTURE)
    await getMarketSummary({
      city: 'Miami',
      state: 'FL',
      min_sqft: 1000,
      max_sqft: 50000,
    })
    const url = mockRequest.mock.calls[0][0] as string
    expect(url).toContain('min_sqft=1000')
    expect(url).toContain('max_sqft=50000')
  })

  it('omits undefined sqft params', async () => {
    mockRequest.mockResolvedValueOnce(RAW_MARKET_SUMMARY_FIXTURE)
    await getMarketSummary({ city: 'Miami', state: 'FL', min_sqft: undefined })
    expect(mockRequest.mock.calls[0][0] as string).not.toContain('min_sqft')
  })

  it('coerces avg_rent_psf Decimal-string to number', async () => {
    mockRequest.mockResolvedValueOnce(RAW_MARKET_SUMMARY_FIXTURE)
    const result = await getMarketSummary({ city: 'Miami', state: 'FL' })
    expect(result.avg_rent_psf).toBe(42.5)
    expect(typeof result.avg_rent_psf).toBe('number')
  })

  it('coerces median_rent_psf Decimal-string to number', async () => {
    mockRequest.mockResolvedValueOnce(RAW_MARKET_SUMMARY_FIXTURE)
    const result = await getMarketSummary({ city: 'Miami', state: 'FL' })
    expect(result.median_rent_psf).toBe(40)
    expect(typeof result.median_rent_psf).toBe('number')
  })

  it('preserves null avg_rent_psf', async () => {
    mockRequest.mockResolvedValueOnce(NULL_MARKET_SUMMARY_FIXTURE)
    const result = await getMarketSummary({ city: 'Empty', state: 'XX' })
    expect(result.avg_rent_psf).toBeNull()
  })

  it('preserves null median_rent_psf', async () => {
    mockRequest.mockResolvedValueOnce(NULL_MARKET_SUMMARY_FIXTURE)
    const result = await getMarketSummary({ city: 'Empty', state: 'XX' })
    expect(result.median_rent_psf).toBeNull()
  })

  it('passes deal_count and lease_type_breakdown through unchanged', async () => {
    mockRequest.mockResolvedValueOnce(RAW_MARKET_SUMMARY_FIXTURE)
    const result: MarketSummary = await getMarketSummary({
      city: 'Miami',
      state: 'FL',
    })
    expect(result.deal_count).toBe(5)
    expect(result.lease_type_breakdown).toEqual({
      NNN: 3,
      GROSS: 1,
      MODIFIED: 1,
      UNKNOWN: 0,
    })
  })

  it('propagates ApiError from request', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(422, 'Validation error', null))
    await expect(
      getMarketSummary({ city: 'Miami', state: 'FL' }),
    ).rejects.toBeInstanceOf(ApiError)
  })
})
