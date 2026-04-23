import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listDeals } from '../api/deals';
import { Spinner } from '../components/atoms';
import { ErrorBanner } from '../components/molecules';
import {
  DealDrawer,
  DealsTable,
  EMPTY_FILTERS,
  FilterBar,
  PAGE_SIZES,
  Pagination,
  type Filters,
  type PageSize,
  type SortState,
} from '../components/organisms';
import { useDebounced } from '../hooks/useDebounced';
import type {
  Deal,
  DealsListParams,
  DealsPage,
  LeaseType,
  SortField,
  SortOrder,
} from '../types/deals';
import styles from './DealsExplorerPage.module.css';

const DEBOUNCE_MS = 300;
const DEFAULT_SORT: SortState = { field: 'created_at', order: 'desc' };
const DEFAULT_PAGE_SIZE: PageSize = 25;
const LEASE_TYPES: readonly LeaseType[] = ['NNN', 'GROSS', 'MODIFIED', 'UNKNOWN'];
const SORT_FIELDS: readonly SortField[] = ['rent_psf', 'size_sqft', 'created_at'];
const SORT_ORDERS: readonly SortOrder[] = ['asc', 'desc'];

/**
 * URL is the source of truth for filter/sort/page state. Inputs are controlled
 * by URL-derived values; onChange handlers write back via `setSearchParams`
 * with `replace: true` so typing doesn't spam history. The fetch is debounced
 * separately so rapid typing doesn't hammer the API.
 */
export function DealsExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const sort = useMemo(() => readSort(searchParams), [searchParams]);
  const page = useMemo(() => readPage(searchParams), [searchParams]);
  const pageSize = useMemo(() => readPageSize(searchParams), [searchParams]);

  const params = useMemo<DealsListParams>(
    () => buildParams(filters, sort, page, pageSize),
    [filters, sort, page, pageSize],
  );

  // Debounce the fetch trigger, not the URL — URL updates should feel instant.
  const debouncedParams = useDebounced(params, DEBOUNCE_MS);

  const [data, setData] = useState<DealsPage | null>(null);
  const [error, setError] = useState<unknown | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);

  useEffect(() => {
    let isStale = false;
    const run = async () => {
      setLoading(true);
      try {
        const result = await listDeals(debouncedParams);
        if (isStale) return;
        setData(result);
        setError(null);
      } catch (err: unknown) {
        if (isStale) return;
        setError(err);
      } finally {
        if (!isStale) setLoading(false);
      }
    };
    void run();
    return () => {
      isStale = true;
    };
  }, [debouncedParams]);

  const updateFilters = (next: Filters) => {
    const nextParams = paramsToURL(buildParams(next, sort, 1, pageSize));
    setSearchParams(nextParams, { replace: true });
  };

  const resetFilters = () => {
    const nextParams = paramsToURL(buildParams(EMPTY_FILTERS, sort, 1, pageSize));
    setSearchParams(nextParams, { replace: true });
  };

  const toggleSort = (field: SortField) => {
    const nextSort: SortState =
      sort.field === field
        ? { field, order: sort.order === 'asc' ? 'desc' : 'asc' }
        : { field, order: 'desc' };
    const nextParams = paramsToURL(buildParams(filters, nextSort, 1, pageSize));
    setSearchParams(nextParams, { replace: true });
  };

  const changePage = (next: number) => {
    const nextParams = paramsToURL(buildParams(filters, sort, next, pageSize));
    setSearchParams(nextParams, { replace: true });
  };

  const changePageSize = (next: PageSize) => {
    const nextParams = paramsToURL(buildParams(filters, sort, 1, next));
    setSearchParams(nextParams, { replace: true });
  };

  const initialLoading = loading && data === null && error === null;
  const showEmpty = !loading && data !== null && data.items.length === 0;
  const showTable = data !== null && data.items.length > 0;

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Deals</h1>
        <p>Browse, filter, and sort imported deals.</p>
      </header>

      <FilterBar
        value={filters}
        onChange={updateFilters}
        onReset={resetFilters}
      />

      {error !== null && (
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
      )}

      {initialLoading && (
        <div className={styles.center}>
          <Spinner label="Loading deals…" />
        </div>
      )}

      {(showTable || showEmpty) && (
        <div
          className={styles.results}
          aria-live="polite"
          aria-busy={loading}
        >
          {loading && data !== null && <div className={styles.loadingBar} />}
          {showEmpty && (
            <div className={styles.empty}>
              <h2>No deals match these filters</h2>
              <p>Try clearing filters or broadening the search.</p>
            </div>
          )}
          {showTable && data !== null && (
            <>
              <DealsTable
                deals={data.items}
                sort={sort}
                onSortChange={toggleSort}
                onRowClick={setSelectedDeal}
              />
              <Pagination
                page={data.page}
                pageSize={pageSize}
                total={data.total}
                onPageChange={changePage}
                onPageSizeChange={changePageSize}
              />
            </>
          )}
        </div>
      )}

      <DealDrawer deal={selectedDeal} onClose={() => setSelectedDeal(null)} />
    </section>
  );
}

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

// --- URL hydration / serialization ---
//
// Readers validate defensively: unknown enum values drop, non-numeric coerce,
// unknown keys are ignored. Writer omits defaults so an unfiltered view has a
// clean `/deals` URL.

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
  return Number.isFinite(n) ? String(n) : '';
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
