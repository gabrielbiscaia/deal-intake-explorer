import { buildQuery, request } from './client';
import {
  coerceDecimal,
  type Deal,
  type DealsListParams,
  type DealsPage,
  type ImportReport,
} from '../types/deals';

export function importDeals(raw: unknown[]): Promise<ImportReport> {
  return request<ImportReport>('/deals/import', {
    method: 'POST',
    body: JSON.stringify(raw),
  });
}

// Wire shape: identical to Deal except rent_psf arrives as a Decimal-string.
// Keep the type narrow to this module — no consumer should see the raw form.
type RawDeal = Omit<Deal, 'rent_psf'> & { rent_psf: number | string | null };
type RawDealsPage = Omit<DealsPage, 'items'> & { items: RawDeal[] };

export async function listDeals(params: DealsListParams): Promise<DealsPage> {
  const query = buildQuery({
    city: params.city,
    state: params.state,
    min_sqft: params.min_sqft,
    max_sqft: params.max_sqft,
    min_rent_psf: params.min_rent_psf,
    max_rent_psf: params.max_rent_psf,
    lease_type: params.lease_type,
    search: params.search,
    sort: params.sort,
    order: params.order,
    page: params.page,
    page_size: params.page_size,
  });
  const raw = await request<RawDealsPage>(`/deals${query}`);
  return {
    ...raw,
    items: raw.items.map(coerceItem),
  };
}

function coerceItem(raw: RawDeal): Deal {
  return { ...raw, rent_psf: coerceDecimal(raw.rent_psf) };
}
