// Single source of truth for the "no value" glyph. Exported so tests and any
// other consumers can reference it without hardcoding the literal.
export const EMPTY_GLYPH = '—';

const sqftFormatter = new Intl.NumberFormat('en-US');

export function formatSqft(value: number | null): string {
  if (value === null || value === undefined) return EMPTY_GLYPH;
  return sqftFormatter.format(value);
}

export function formatRent(value: number | null): string {
  if (value === null || value === undefined) return EMPTY_GLYPH;
  // Defensive: `coerceDecimal` at the API boundary should have filtered
  // non-finite values already, but `formatRent` is also called on locally-
  // derived arithmetic in future callers — keep the guard.
  if (!Number.isFinite(value)) return EMPTY_GLYPH;
  return `$${value.toFixed(2)}`;
}

export function formatStartDate(iso: string): string {
  if (!iso) return EMPTY_GLYPH;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString();
}

export function formatCreatedAt(iso: string): string {
  if (!iso) return EMPTY_GLYPH;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
