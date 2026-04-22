import { useEffect, useMemo, useState } from 'react';
import { listDeals } from '../api/deals';
import { ErrorBanner } from '../components/ErrorBanner';
import { Spinner } from '../components/Spinner';
import type {
  DealsListParams,
  DealsPage,
  LeaseType,
  SortField,
} from '../types/deals';
import { DealsTable } from './DealsExplorerPage/DealsTable';
import { FilterBar } from './DealsExplorerPage/FilterBar';
import { Pagination } from './DealsExplorerPage/Pagination';
import { useDebounced } from './DealsExplorerPage/useDebounced';
import {
  EMPTY_FILTERS,
  type Filters,
  type PageSize,
  type SortState,
} from './DealsExplorerPage/types';
import styles from './DealsExplorerPage.module.css';

const DEBOUNCE_MS = 300;
const DEFAULT_SORT: SortState = { field: 'created_at', order: 'desc' };

export function DealsExplorerPage() {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortState>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(25);

  const [data, setData] = useState<DealsPage | null>(null);
  const [error, setError] = useState<unknown | null>(null);
  const [loading, setLoading] = useState(false);

  const debouncedFilters = useDebounced(filters, DEBOUNCE_MS);

  const params = useMemo<DealsListParams>(
    () => buildParams(debouncedFilters, sort, page, pageSize),
    [debouncedFilters, sort, page, pageSize],
  );

  useEffect(() => {
    let isStale = false;
    const run = async () => {
      setLoading(true);
      try {
        const result = await listDeals(params);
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
  }, [params]);

  const updateFilters = (next: Filters) => {
    setFilters(next);
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const toggleSort = (field: SortField) => {
    setSort((prev) =>
      prev.field === field
        ? { field, order: prev.order === 'asc' ? 'desc' : 'asc' }
        : { field, order: 'desc' },
    );
    setPage(1);
  };

  const changePageSize = (next: PageSize) => {
    setPageSize(next);
    setPage(1);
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
              />
              <Pagination
                page={data.page}
                pageSize={pageSize}
                total={data.total}
                onPageChange={setPage}
                onPageSizeChange={changePageSize}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}

function buildParams(
  filters: Filters,
  sort: SortState,
  page: number,
  pageSize: PageSize,
): DealsListParams {
  const params: DealsListParams = {
    sort: sort.field,
    order: sort.order,
    page,
    page_size: pageSize,
  };
  const city = filters.city.trim();
  if (city) params.city = city;
  const state = filters.state.trim();
  if (state) params.state = state;
  const search = filters.search.trim();
  if (search) params.search = search;
  if (filters.leaseType) params.lease_type = filters.leaseType as LeaseType;

  const minSqft = toInt(filters.minSqft);
  if (minSqft !== undefined) params.min_sqft = minSqft;
  const maxSqft = toInt(filters.maxSqft);
  if (maxSqft !== undefined) params.max_sqft = maxSqft;

  const minRent = toFloat(filters.minRent);
  if (minRent !== undefined) params.min_rent_psf = minRent;
  const maxRent = toFloat(filters.maxRent);
  if (maxRent !== undefined) params.max_rent_psf = maxRent;

  return params;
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
