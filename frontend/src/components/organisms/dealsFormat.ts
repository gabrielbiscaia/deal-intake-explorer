const sqftFormatter = new Intl.NumberFormat('en-US');

export function formatSqft(value: number | null): string {
  if (value === null || value === undefined) return '—';
  return sqftFormatter.format(value);
}

export function formatRent(value: number | string | null): string {
  if (value === null || value === undefined) return '—';
  // Backend serializes Decimal → JSON string (e.g. "34.00") to preserve money
  // precision. Coerce here so every caller can pass the raw API value.
  const n = typeof value === 'string' ? parseFloat(value) : value;
  if (!Number.isFinite(n)) return '—';
  return `$${n.toFixed(2)}`;
}

export function formatStartDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString();
}

export function formatCreatedAt(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
