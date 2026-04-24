// Single source of truth for lease types. The `as const` tuple doubles as a
// runtime enumerator and a type generator — add a value here and every consumer
// (dropdowns, filters, breakdown iteration, URL validation) sees it.
export const LEASE_TYPES = ['NNN', 'GROSS', 'MODIFIED', 'UNKNOWN'] as const;

export type LeaseType = typeof LEASE_TYPES[number];

export type Deal = {
  id: number;
  tenant_name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  size_sqft: number | null;
  // App-facing numeric. The backend wires Decimal as a JSON string ("34.00"),
  // which `api/deals.ts` coerces at the boundary — consumers here get safe
  // arithmetic and don't have to remember to parse.
  rent_psf: number | null;
  lease_type: LeaseType;
  start_date: string;
  term_months: number;
  source: string;
  created_at: string;
  is_outlier: boolean;
};


export type RowError = {
  index: number;
  tenant: string;
  errors: string[];
};

export type ImportReport = {
  imported: number;
  skipped_duplicate: number;
  invalid: RowError[];
};

export const SORT_FIELDS = [
  'tenant_name',
  'street',
  'city',
  'state',
  'size_sqft',
  'rent_psf',
  'lease_type',
  'start_date',
  'source',
  'created_at',
] as const;

export type SortField = (typeof SORT_FIELDS)[number];
export type SortOrder = 'asc' | 'desc';

export type DealsListParams = {
  city?: string;
  state?: string;
  min_sqft?: number;
  max_sqft?: number;
  min_rent_psf?: number;
  max_rent_psf?: number;
  lease_type?: LeaseType;
  search?: string;
  sort?: SortField;
  order?: SortOrder;
  page?: number;
  page_size?: number;
};

export type DealsPage = {
  items: Deal[];
  total: number;
  page: number;
  page_size: number;
};

export type MarketSummaryParams = {
  city: string;
  state: string;
  min_sqft?: number;
  max_sqft?: number;
};

/**
 * State -> list of cities that currently have deals. Keys are the state codes
 * as stored in Postgres (2-char uppercase); cities are stored verbatim (case
 * preserved). Used by the Market Summary form to cascade: pick state, then a
 * city that actually exists there.
 */
export type LocationsByState = Record<string, string[]>;

export type MarketSummary = {
  deal_count: number;
  // Coerced from Decimal-string by `api/analytics.ts`.
  avg_rent_psf: number | null;
  median_rent_psf: number | null;
  lease_type_breakdown: {
    NNN: number;
    GROSS: number;
    MODIFIED: number;
    UNKNOWN: number;
  };
};
