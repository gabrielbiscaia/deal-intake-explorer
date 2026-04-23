import { useRef, useState } from 'react';
import { getMarketSummary } from '../api/analytics';
import { Spinner } from '../components/atoms';
import { ErrorBanner, StatCard } from '../components/molecules';
import {
  CityStateForm,
  LeaseTypeBreakdown,
} from '../components/organisms';
import type {
  LeaseType,
  MarketSummary,
  MarketSummaryParams,
} from '../types/deals';
import styles from './MarketSummaryPage.module.css';

type Status = 'idle' | 'loading' | 'success' | 'error';

const countFormatter = new Intl.NumberFormat('en-US');

function formatCount(n: number): string {
  return countFormatter.format(n);
}

function formatRent(value: number | string | null): string {
  if (value == null) return '—';
  const n = typeof value === 'string' ? parseFloat(value) : value;
  if (!Number.isFinite(n)) return '—';
  return `$${n.toFixed(2)}`;
}

const LEASE_LABELS: Record<LeaseType, string> = {
  GROSS: 'Gross',
  MODIFIED: 'Modified',
  NNN: 'NNN',
  UNKNOWN: 'Unknown',
};

// Iteration order here is alphabetical so ties resolve to the first
// alphabetical key — matches the spec's tie-break rule.
const ALPHABETICAL_KEYS: LeaseType[] = ['GROSS', 'MODIFIED', 'NNN', 'UNKNOWN'];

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
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Market summary</h1>
        <p>Select a city and state to see aggregate stats.</p>
      </header>

      {status === 'error' && (
        <ErrorBanner error={error} onDismiss={() => setStatus('idle')} />
      )}

      <CityStateForm
        onSubmit={handleSubmit}
        disabled={status === 'loading'}
      />

      {status === 'loading' && (
        <div className={styles.loading}>
          <Spinner label="Fetching market data…" />
        </div>
      )}

      {showResults && (
        <Results data={data} params={submittedParams} />
      )}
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
      <div className={styles.empty}>
        <strong>No deals found for {city}, {state}</strong>
        <span>Try a different city/state or widen the sqft range.</span>
      </div>
    );
  }

  const dominant = dominantLeaseType(data.lease_type_breakdown);
  const dominantValue = dominant ? LEASE_LABELS[dominant.key] : '—';
  const dominantHint = dominant
    ? `${formatCount(dominant.count)} deal${dominant.count === 1 ? '' : 's'}`
    : undefined;

  return (
    <div className={styles.results}>
      <h2 className={styles.resultsHeader}>
        Market in {city}, {state}
      </h2>
      <div className={styles.statGrid}>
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
      <LeaseTypeBreakdown
        breakdown={data.lease_type_breakdown}
        total={data.deal_count}
      />
    </div>
  );
}
