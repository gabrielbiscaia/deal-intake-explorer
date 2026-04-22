export type LeaseType = 'NNN' | 'GROSS' | 'MODIFIED' | 'UNKNOWN';

export type Deal = {
  id: number;
  tenant_name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  size_sqft: number | null;
  rent_psf: number | null;
  lease_type: LeaseType;
  start_date: string;
  term_months: number;
  source: string;
  created_at: string;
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
  avg_rent_psf: number | null;
  median_rent_psf: number | null;
  lease_type_breakdown: {
    NNN: number;
    GROSS: number;
    MODIFIED: number;
    UNKNOWN: number;
  };
};
