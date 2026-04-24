/**
 * Wire-shape fixtures: simulate the exact JSON the backend returns, including
 * Pydantic's Decimal-as-string serialization for rent fields.
 *
 * Colocated here so when the wire format changes (e.g. Pydantic v3 flips to
 * `number` by default), a single edit propagates to every API-layer test —
 * mirrors the backend's `tests/seeds.py` pattern.
 */
import type { ImportReport } from '../../types/deals'

export const IMPORT_REPORT_FIXTURE: ImportReport = {
  imported: 14,
  skipped_duplicate: 3,
  invalid: [{ index: 0, tenant: 'Bad Row', errors: ['address_missing'] }],
}

export const RAW_DEALS_PAGE_FIXTURE = {
  items: [
    {
      id: 1,
      tenant_name: 'Acme',
      street: '100 Main St',
      city: 'Miami',
      state: 'FL',
      zip: '33101',
      size_sqft: 10000,
      rent_psf: '34.00', // Decimal-as-string (Pydantic wire shape)
      lease_type: 'NNN',
      start_date: '2024-01-01',
      term_months: 60,
      source: 'test',
      created_at: '2024-01-01T00:00:00Z',
      is_outlier: false,
    },
    {
      id: 2,
      tenant_name: 'Beta Corp',
      street: '200 Ocean Dr',
      city: 'Miami',
      state: 'FL',
      zip: '33139',
      size_sqft: 5000,
      rent_psf: null, // missing rent path
      lease_type: 'GROSS',
      start_date: '2024-03-01',
      term_months: 36,
      source: 'test',
      created_at: '2024-03-01T00:00:00Z',
      is_outlier: false,
    },
  ],
  total: 2,
  page: 1,
  page_size: 25,
}

export const RAW_MARKET_SUMMARY_FIXTURE = {
  deal_count: 5,
  avg_rent_psf: '42.50', // Decimal-as-string
  median_rent_psf: '40.00',
  lease_type_breakdown: { NNN: 3, GROSS: 1, MODIFIED: 1, UNKNOWN: 0 },
}

export const NULL_MARKET_SUMMARY_FIXTURE = {
  deal_count: 0,
  avg_rent_psf: null,
  median_rent_psf: null,
  lease_type_breakdown: { NNN: 0, GROSS: 0, MODIFIED: 0, UNKNOWN: 0 },
}
