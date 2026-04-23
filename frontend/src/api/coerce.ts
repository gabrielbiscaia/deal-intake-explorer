/**
 * Coerce a Pydantic-Decimal wire value ("34.00" | 34 | null | undefined) to a
 * finite number or null. The API boundary layer (api/deals.ts, api/analytics.ts)
 * normalizes responses once so the rest of the app can rely on `number | null`.
 *
 * `unknown` on input is deliberate — this is a distrust boundary. Callers pass
 * raw JSON values; validation is this function's responsibility.
 */
export function coerceDecimal(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'number' && typeof raw !== 'string') {
    // Schema drift: backend started returning something unexpected
    // (object, boolean, array). Log in dev so the signal isn't lost.
    if (import.meta.env.DEV) {
      console.warn(
        `coerceDecimal: expected number | string | null | undefined, got ${typeof raw}`,
        raw,
      );
    }
    return null;
  }
  const n = typeof raw === 'string' ? parseFloat(raw) : raw;
  return Number.isFinite(n) ? n : null;
}
