import { useCallback, useEffect, useState } from 'react';
import { FileSearch } from 'lucide-react';
import { listDeals } from '../api/deals';
import { Spinner } from '../components/atoms';
import { ErrorBanner } from '../components/molecules';
import {
  DealDrawer,
  DealsTable,
  FilterBar,
  Pagination,
} from '../components/organisms';
import { useDealsUrlState } from '../hooks/useDealsUrlState';
import type { Deal, DealsPage } from '../types/deals';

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

  const [data, setData] = useState<DealsPage | null>(null);
  const [error, setError] = useState<unknown | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  // Stable handler refs — memoized children rerender only on prop-identity
  // change, so handlers must not churn with unrelated parent state.
  const closeDrawer = useCallback(() => setSelectedDeal(null), []);
  const openDrawer = useCallback((deal: Deal) => setSelectedDeal(deal), []);
  const dismissError = useCallback(() => setError(null), []);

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

  const initialLoading = loading && data === null && error === null;
  const showEmpty = !loading && data !== null && data.items.length === 0;
  const showTable = data !== null && data.items.length > 0;

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="m-0">Deals</h1>
        <p className="m-0">Browse, filter, and sort imported deals.</p>
      </header>

      <FilterBar
        value={filters}
        onChange={updateFilters}
        onReset={resetFilters}
      />

      {error !== null && <ErrorBanner error={error} onDismiss={dismissError} />}

      {initialLoading && (
        <div className="flex justify-center py-12">
          <Spinner label="Loading deals…" />
        </div>
      )}

      {(showTable || showEmpty) && (
        <div
          className="relative flex flex-col gap-3"
          aria-live="polite"
          aria-busy={loading}
        >
          {loading && data !== null && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-0.5 left-0 right-0 h-0.5 rounded-sm bg-[linear-gradient(90deg,transparent,var(--primary),transparent)] bg-[length:200%_100%] animate-shimmer"
            />
          )}
          {showEmpty && (
            <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border bg-card px-6 py-12 text-center">
              <FileSearch
                aria-hidden="true"
                className="size-10 text-muted-foreground"
              />
              <h2 className="m-0">No deals match these filters</h2>
              <p className="m-0 text-sm text-muted-foreground">
                Try clearing filters or broadening the search.
              </p>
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
