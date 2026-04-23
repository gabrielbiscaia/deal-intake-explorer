import { buildQuery, request } from './client';
import { coerceDecimal } from './coerce';
import type { MarketSummary, MarketSummaryParams } from '../types/deals';

type RawMarketSummary = Omit<
  MarketSummary,
  'avg_rent_psf' | 'median_rent_psf'
> & {
  avg_rent_psf: number | string | null;
  median_rent_psf: number | string | null;
};

export async function getMarketSummary(
  params: MarketSummaryParams,
): Promise<MarketSummary> {
  const query = buildQuery({
    city: params.city,
    state: params.state,
    min_sqft: params.min_sqft,
    max_sqft: params.max_sqft,
  });
  const raw = await request<RawMarketSummary>(
    `/analytics/market-summary${query}`,
  );
  return {
    ...raw,
    avg_rent_psf: coerceDecimal(raw.avg_rent_psf),
    median_rent_psf: coerceDecimal(raw.median_rent_psf),
  };
}
