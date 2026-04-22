import { buildQuery, request } from './client';
import type {
  DealsListParams,
  DealsPage,
  ImportReport,
} from '../types/deals';

export function importDeals(raw: unknown[]): Promise<ImportReport> {
  return request<ImportReport>('/deals/import', {
    method: 'POST',
    body: JSON.stringify(raw),
  });
}

export function listDeals(params: DealsListParams): Promise<DealsPage> {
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
  return request<DealsPage>(`/deals${query}`);
}
