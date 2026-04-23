import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  EMPTY_FILTERS,
  PAGE_SIZES,
  type Filters,
  type PageSize,
  type SortState,
} from '../components/organisms';
import { useDebounced } from './useDebounced';
import {
  LEASE_TYPES,
  type DealsListParams,
  type LeaseType,
  type SortField,
  type SortOrder,
} from '../types/deals';

const FILTER_DEBOUNCE_MS = 300;

/** Named return type for better hover/error messages and easier mocking. */
export interface DealsUrlState {
  filters: Filters;
  sort: SortState;
  page: number;
  pageSize: PageSize;
  /** Fetch-ready params with filter-portion debounced; sort/page/pageSize are immediate. Treated as read-only by consumers. */
  params: Readonly<DealsListParams>;
  updateFilters: (next: Filters) => void;
  resetFilters: () => void;
  toggleSort: (field: SortField) => void;
  changePage: (next: number) => void;
  changePageSize: (next: PageSize) => void;
}

const DEFAULT_SORT: SortState = { field: 'created_at', order: 'desc' };
const DEFAULT_PAGE_SIZE: PageSize = PAGE_SIZES[0];
const SORT_FIELDS: readonly SortField[] = ['rent_psf', 'size_sqft', 'created_at'];
const SORT_ORDERS: readonly SortOrder[] = ['asc', 'desc'];

/**
 * URL is the source of truth for filter, sort, and pagination state on the
 * Deals Explorer. Inputs are controlled by derived values; every mutation flows
 * through `setSearchParams({ replace: true })` so keystrokes don't spam history.
 * Hydration is defensive: unknown enum values, non-numeric coercion, and
 * unknown keys are all dropped silently.
 */
export function useDealsUrlState(): DealsUrlState {
  const [searchParams, setSearchParams] = useSearchParams();

  // Key on the serialized URL so derived memos are identity-stable across
  // unrelated re-renders. `useSearchParams` returns a fresh URLSearchParams
  // ref on every render; without this key, every useMemo below would produce
  // a new object each time, cascading through `params` → debounce timer →
  // fetch effect and making memoized children re-render unnecessarily.
  const searchKey = searchParams.toString();
  /* eslint-disable react-hooks/exhaustive-deps */
  const filters = useMemo(() => readFilters(searchParams), [searchKey]);
  const sort = useMemo(() => readSort(searchParams), [searchKey]);
  const page = useMemo(() => readPage(searchParams), [searchKey]);
  const pageSize = useMemo(() => readPageSize(searchParams), [searchKey]);
  /* eslint-enable react-hooks/exhaustive-deps */

  // Debounce the FILTER portion only. Pagination, sort, and page-size flips
  // must feel instant — debouncing the full params object (the old bug)
  // delayed "Next page" clicks by 300ms.
  const debouncedFilters = useDebounced(filters, FILTER_DEBOUNCE_MS);

  const params = useMemo<DealsListParams>(
    () => buildParams(debouncedFilters, sort, page, pageSize),
    [debouncedFilters, sort, page, pageSize],
  );

  const write = useCallback(
    (next: DealsListParams) => {
      setSearchParams(paramsToURL(next), { replace: true });
    },
    [setSearchParams],
  );

  const updateFilters = useCallback(
    (next: Filters) => {
      write(buildParams(next, sort, 1, pageSize));
    },
    [write, sort, pageSize],
  );

  const resetFilters = useCallback(() => {
    write(buildParams(EMPTY_FILTERS, sort, 1, pageSize));
  }, [write, sort, pageSize]);

  const toggleSort = useCallback(
    (field: SortField) => {
      const nextSort: SortState =
        sort.field === field
          ? { field, order: sort.order === 'asc' ? 'desc' : 'asc' }
          : { field, order: 'desc' };
      write(buildParams(filters, nextSort, 1, pageSize));
    },
    [write, filters, sort, pageSize],
  );

  const changePage = useCallback(
    (next: number) => {
      write(buildParams(filters, sort, next, pageSize));
    },
    [write, filters, sort, pageSize],
  );

  const changePageSize = useCallback(
    (next: PageSize) => {
      write(buildParams(filters, sort, 1, next));
    },
    [write, filters, sort],
  );

  return {
    filters,
    sort,
    page,
    pageSize,
    params,
    updateFilters,
    resetFilters,
    toggleSort,
    changePage,
    changePageSize,
  };
}

// --- Pure helpers ---

function buildParams(
  filters: Filters,
  sort: SortState,
  page: number,
  pageSize: PageSize,
): DealsListParams {
  const out: DealsListParams = {
    sort: sort.field,
    order: sort.order,
    page,
    page_size: pageSize,
  };
  const city = filters.city.trim();
  if (city) out.city = city;
  const state = filters.state.trim();
  if (state) out.state = state;
  const search = filters.search.trim();
  if (search) out.search = search;
  if (filters.leaseType) out.lease_type = filters.leaseType as LeaseType;

  const minSqft = toInt(filters.minSqft);
  if (minSqft !== undefined) out.min_sqft = minSqft;
  const maxSqft = toInt(filters.maxSqft);
  if (maxSqft !== undefined) out.max_sqft = maxSqft;

  const minRent = toFloat(filters.minRent);
  if (minRent !== undefined) out.min_rent_psf = minRent;
  const maxRent = toFloat(filters.maxRent);
  if (maxRent !== undefined) out.max_rent_psf = maxRent;

  return out;
}

function toInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number.parseInt(trimmed, 10);
  return Number.isFinite(n) ? n : undefined;
}

function toFloat(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const n = Number.parseFloat(trimmed);
  return Number.isFinite(n) ? n : undefined;
}

function readFilters(params: URLSearchParams): Filters {
  const lease = params.get('lease_type');
  const leaseType: Filters['leaseType'] =
    lease && (LEASE_TYPES as readonly string[]).includes(lease)
      ? (lease as LeaseType)
      : '';
  return {
    city: params.get('city') ?? '',
    state: params.get('state') ?? '',
    search: params.get('search') ?? '',
    minSqft: sanitizeNumString(params.get('min_sqft')),
    maxSqft: sanitizeNumString(params.get('max_sqft')),
    minRent: sanitizeNumString(params.get('min_rent_psf')),
    maxRent: sanitizeNumString(params.get('max_rent_psf')),
    leaseType,
  };
}

function sanitizeNumString(raw: string | null): string {
  if (!raw) return '';
  const n = Number(raw);
  // Drop non-finite (NaN, Infinity) and negatives. Every filter that binds here
  // is bounded at zero on the backend (`Field(ge=0)`); surfacing a negative in
  // the input would just cause a round-trip 422.
  if (!Number.isFinite(n) || n < 0) return '';
  return String(n);
}

function readSort(params: URLSearchParams): SortState {
  const field = params.get('sort');
  const order = params.get('order');
  return {
    field:
      field && (SORT_FIELDS as readonly string[]).includes(field)
        ? (field as SortField)
        : DEFAULT_SORT.field,
    order:
      order && (SORT_ORDERS as readonly string[]).includes(order)
        ? (order as SortOrder)
        : DEFAULT_SORT.order,
  };
}

function readPage(params: URLSearchParams): number {
  const n = Number.parseInt(params.get('page') ?? '', 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function readPageSize(params: URLSearchParams): PageSize {
  const n = Number.parseInt(params.get('page_size') ?? '', 10);
  if (!Number.isFinite(n)) return DEFAULT_PAGE_SIZE;
  return (PAGE_SIZES as readonly number[]).includes(n)
    ? (n as PageSize)
    : DEFAULT_PAGE_SIZE;
}

/**
 * Serialize an API-params object to URL query string. Defaults are stripped so
 * a clean "no filters" view lands on `/deals` (not `/deals?sort=created_at&order=desc&page=1&page_size=25`).
 */
function paramsToURL(apiParams: DealsListParams): URLSearchParams {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(apiParams)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'sort' && value === DEFAULT_SORT.field) continue;
    if (key === 'order' && value === DEFAULT_SORT.order) continue;
    if (key === 'page' && value === 1) continue;
    if (key === 'page_size' && value === DEFAULT_PAGE_SIZE) continue;
    next.set(key, String(value));
  }
  return next;
}
