import { useCallback, useEffect, useState } from 'react';
import { listDeals } from '../api/deals';
import { Spinner } from '../components/atoms';
import { ErrorBanner } from '../components/molecules';
import {
  DealDrawer,
  DealsTable,
  FilterBar,
  Pagination,
} from '../components/organisms';
import { useDebounced } from '../hooks/useDebounced';
import { useDealsUrlState } from '../hooks/useDealsUrlState';
import type { Deal, DealsPage } from '../types/deals';
import styles from './DealsExplorerPage.module.css';

const DEBOUNCE_MS = 300;

export function DealsExplorerPage() {
  const {
    filters,
    sort,
    pageSize,
    params,
    updateFilters,
    resetFilters,
    toggleSort,
    changePage,
    changePageSize,
  } = useDealsUrlState();

  // Debounce the fetch trigger, not the URL — URL updates feel instant.
  const debouncedParams = useDebounced(params, DEBOUNCE_MS);

  const [data, setData] = useState<DealsPage | null>(null);
  const [error, setError] = useState<unknown | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  // Stable handler refs so the memoized DealsTable/DealDrawer/ErrorBanner
  // don't re-render when unrelated state (loading, filter typing) flips.
  const closeDrawer = useCallback(() => setSelectedDeal(null), []);
  const openDrawer = useCallback((deal: Deal) => setSelectedDeal(deal), []);
  const dismissError = useCallback(() => setError(null), []);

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

      {error !== null && <ErrorBanner error={error} onDismiss={dismissError} />}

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
                onRowClick={openDrawer}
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

      <DealDrawer deal={selectedDeal} onClose={closeDrawer} />
    </section>
  );
}
