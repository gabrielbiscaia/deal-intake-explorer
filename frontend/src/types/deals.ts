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

/**
 * Coerce a Pydantic-Decimal wire value ("34.00" | 34 | null | undefined) to a
 * finite number or null. Exported so the API boundary layer can normalize
 * responses once, keeping `number | null` as the app-facing type.
 *
 * `unknown` on input is deliberate — this is a distrust boundary. Callers pass
 * raw JSON values; validation is this function's responsibility.
 */
export function coerceDecimal(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'number' && typeof raw !== 'string') {
    // Schema drift: backend started returning something unexpected
    // (object, boolean, array). Log in dev so the signal isn't lost.
    if (import.meta.env.DEV) {
      console.warn(
        `coerceDecimal: expected number | string | null | undefined, got ${typeof raw}`,
        raw,
      );
    }
    return null;
  }
  const n = typeof raw === 'string' ? parseFloat(raw) : raw;
  return Number.isFinite(n) ? n : null;
}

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

export type SortField = 'rent_psf' | 'size_sqft' | 'created_at';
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
