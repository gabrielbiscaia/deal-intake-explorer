import { useCallback, useEffect, useRef, useState } from 'react';
import { Inbox } from 'lucide-react';
import { getMarketSummary } from '../api/analytics';
import { getLocations } from '../api/deals';
import { Spinner } from '../components/atoms';
import { ErrorBanner, StatCard } from '../components/molecules';
import {
  CityStateForm,
  LeaseTypeBreakdown,
} from '../components/organisms';
import { EMPTY_GLYPH, formatRent } from '../components/organisms/dealsFormat';
import { Button } from '@/components/ui/button';
import {
  LEASE_TYPES,
  type LeaseType,
  type LocationsByState,
  type MarketSummary,
  type MarketSummaryParams,
} from '../types/deals';

type Status = 'idle' | 'loading' | 'success' | 'error';
type LocationsStatus = 'loading' | 'ready' | 'error';

const countFormatter = new Intl.NumberFormat('en-US');

function formatCount(n: number): string {
  return countFormatter.format(n);
}

const LEASE_LABELS: Record<LeaseType, string> = {
  GROSS: 'Gross',
  MODIFIED: 'Modified',
  NNN: 'NNN',
  UNKNOWN: 'Unknown',
};

// Alphabetical iteration order so ties resolve to the first alphabetical key
// — matches the spec's tie-break rule. Derived from LEASE_TYPES so adding a
// new lease type flows through without a second literal list to update.
const ALPHABETICAL_KEYS: readonly LeaseType[] = [...LEASE_TYPES].sort();

function dominantLeaseType(
  breakdown: MarketSummary['lease_type_breakdown'],
): { key: LeaseType; count: number } | null {
  let best: { key: LeaseType; count: number } | null = null;
  for (const key of ALPHABETICAL_KEYS) {
    const count = breakdown[key];
    if (count <= 0) continue;
    if (best === null || count > best.count) {
      best = { key, count };
    }
  }
  return best;
}

export function MarketSummaryPage() {
  const [status, setStatus] = useState<Status>('idle');
  const [data, setData] = useState<MarketSummary | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [submittedParams, setSubmittedParams] =
    useState<MarketSummaryParams | null>(null);
  const requestIdRef = useRef(0);

  const [locations, setLocations] = useState<LocationsByState>({});
  const [locationsStatus, setLocationsStatus] =
    useState<LocationsStatus>('loading');
  const [locationsError, setLocationsError] = useState<unknown>(null);

  // Fetch the cascading state→city options. Re-used by mount, window focus,
  // and the Retry button in the error state.
  const loadLocations = useCallback(async () => {
    setLocationsStatus('loading');
    setLocationsError(null);
    try {
      const result = await getLocations();
      setLocations(result);
      setLocationsStatus('ready');
    } catch (err) {
      setLocationsError(err);
      setLocationsStatus('error');
    }
  }, []);

  /* The set-state-in-effect rule flags legitimate "fetch on mount + refetch
   * on focus" — both are external-event-driven state updates, which is the
   * pattern React itself documents. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    void loadLocations();
    // Refetch on window focus so a user who imports deals in another tab
    // sees the new options when they come back without a hard reload.
    const onFocus = () => void loadLocations();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadLocations]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleSubmit = async (params: MarketSummaryParams) => {
    const id = ++requestIdRef.current;
    setSubmittedParams(params);
    setStatus('loading');
    setError(null);
    try {
      const result = await getMarketSummary(params);
      if (requestIdRef.current !== id) return;
      setData(result);
      setStatus('success');
    } catch (err) {
      if (requestIdRef.current !== id) return;
      setError(err);
      setData(null);
      setStatus('error');
    }
  };

  const showResults = status === 'success' && data && submittedParams;

  return (
    <section className="flex max-w-[960px] flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="m-0">Market summary</h1>
        <p className="m-0">Select a city and state to see aggregate stats.</p>
      </header>

      {status === 'error' && (
        <ErrorBanner error={error} onDismiss={() => setStatus('idle')} />
      )}

      {locationsStatus === 'loading' && (
        <div className="py-4">
          <Spinner label="Loading locations…" />
        </div>
      )}

      {locationsStatus === 'error' && (
        <div className="flex flex-col gap-3">
          <ErrorBanner error={locationsError} />
          <div>
            <Button variant="outline" onClick={() => void loadLocations()}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {locationsStatus === 'ready' && (
        <CityStateForm
          onSubmit={handleSubmit}
          locations={locations}
          disabled={status === 'loading'}
        />
      )}

      {status === 'loading' && (
        <div className="py-4">
          <Spinner label="Fetching market data…" />
        </div>
      )}

      {showResults && <Results data={data} params={submittedParams} />}
    </section>
  );
}

type ResultsProps = {
  data: MarketSummary;
  params: MarketSummaryParams;
};

function Results({ data, params }: ResultsProps) {
  const { city, state } = params;

  if (data.deal_count === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-6 py-10 text-center">
        <Inbox aria-hidden="true" className="size-10 text-muted-foreground" />
        <strong className="mt-1 block text-base text-foreground">
          No deals found for {city}, {state}
        </strong>
        <span className="text-sm text-muted-foreground">
          Try a different city/state or widen the sqft range.
        </span>
      </div>
    );
  }

  const dominant = dominantLeaseType(data.lease_type_breakdown);
  const dominantValue = dominant ? LEASE_LABELS[dominant.key] : EMPTY_GLYPH;
  const dominantHint = dominant
    ? `${formatCount(dominant.count)} deal${dominant.count === 1 ? '' : 's'}`
    : undefined;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="m-0 text-lg font-semibold text-foreground">
        Market in {city}, {state}
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <StatCard label="Deal count" value={formatCount(data.deal_count)} />
        <StatCard
          label="Avg rent"
          value={formatRent(data.avg_rent_psf)}
          hint="per square foot"
        />
        <StatCard
          label="Median rent"
          value={formatRent(data.median_rent_psf)}
          hint="per square foot"
        />
        <StatCard
          label="Dominant lease type"
          value={dominantValue}
          hint={dominantHint}
        />
      </div>
      <LeaseTypeBreakdown breakdown={data.lease_type_breakdown} />
    </div>
  );
}
