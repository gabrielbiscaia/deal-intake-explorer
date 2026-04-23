const sqftFormatter = new Intl.NumberFormat('en-US');

export function formatSqft(value: number | null): string {
  if (value === null || value === undefined) return '—';
  return sqftFormatter.format(value);
}

export function formatRent(value: number | null): string {
  if (value === null || value === undefined) return '—';
  if (!Number.isFinite(value)) return '—';
  return `$${value.toFixed(2)}`;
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
