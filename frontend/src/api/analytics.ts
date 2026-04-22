import { buildQuery, request } from './client';
import type { MarketSummary, MarketSummaryParams } from '../types/deals';

export function getMarketSummary(
  params: MarketSummaryParams,
): Promise<MarketSummary> {
  const query = buildQuery({
    city: params.city,
    state: params.state,
    min_sqft: params.min_sqft,
    max_sqft: params.max_sqft,
  });
  return request<MarketSummary>(`/analytics/market-summary${query}`);
}
