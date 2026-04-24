import { buildQuery, request } from './client';
import { coerceDecimal } from './coerce';
import type {
  Deal,
  DealsListParams,
  DealsPage,
  ImportReport,
  LocationsByState,
} from '../types/deals';

export function importDeals(raw: unknown[]): Promise<ImportReport> {
  return request<ImportReport>('/deals/import', {
    method: 'POST',
    body: JSON.stringify(raw),
  });
}

// Wire shape: identical to Deal except rent_psf arrives as a number or a
// Decimal-as-string (Pydantic v2 default). Kept file-local so no consumer
// outside this module ever sees the raw form.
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

// Backend wraps the dict in { states: {...} } for future-proofing (room for
// other metadata without breaking clients). Unwrap here so callers treat it
// as a plain Record. Defensive `?? {}` keeps consumers honest if the envelope
// ever ships without `states` — downstream Object.keys stays safe.
export async function getLocations(): Promise<LocationsByState> {
  const payload = await request<{ states?: LocationsByState }>(
    '/deals/locations',
  );
  return payload.states ?? {};
}

function coerceItem(raw: RawDeal): Deal {
  // `is_outlier` is required server-side. If it's missing, the contract drifted
  // — dev-warn so the signal isn't swallowed as "no badge" on the frontend.
  if (typeof raw.is_outlier !== 'boolean' && import.meta.env.DEV) {
    console.warn(
      `coerceItem: expected is_outlier boolean, got ${typeof raw.is_outlier}`,
      raw,
    );
  }
  return { ...raw, rent_psf: coerceDecimal(raw.rent_psf) };
}
