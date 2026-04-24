import { describe, it, expect, vi } from 'vitest'
import {
  EMPTY_GLYPH,
  formatSqft,
  formatRent,
  formatStartDate,
  formatCreatedAt,
} from './dealsFormat'

describe('formatSqft', () => {
  it('returns the empty glyph for null', () => {
    expect(formatSqft(null)).toBe(EMPTY_GLYPH)
  })

  it('formats 10000 with thousands separator', () => {
    expect(formatSqft(10000)).toBe('10,000')
  })

  it('formats 500 without separator', () => {
    expect(formatSqft(500)).toBe('500')
  })

  it('formats zero', () => {
    expect(formatSqft(0)).toBe('0')
  })

  it('formats 1000000 as 1,000,000', () => {
    expect(formatSqft(1_000_000)).toBe('1,000,000')
  })
})

describe('formatRent', () => {
  it('returns the empty glyph for null', () => {
    expect(formatRent(null)).toBe(EMPTY_GLYPH)
  })

  it('returns the empty glyph for Infinity', () => {
    expect(formatRent(Infinity)).toBe(EMPTY_GLYPH)
  })

  it('returns the empty glyph for -Infinity', () => {
    expect(formatRent(-Infinity)).toBe(EMPTY_GLYPH)
  })

  it('returns the empty glyph for NaN', () => {
    expect(formatRent(NaN)).toBe(EMPTY_GLYPH)
  })

  it('formats integer as $N.00', () => {
    expect(formatRent(34)).toBe('$34.00')
  })

  it('formats decimal with 2dp', () => {
    expect(formatRent(42.5)).toBe('$42.50')
  })

  it('formats zero as $0.00', () => {
    expect(formatRent(0)).toBe('$0.00')
  })
})

describe('formatStartDate', () => {
  it('returns the empty glyph for empty string', () => {
    expect(formatStartDate('')).toBe(EMPTY_GLYPH)
  })

  it('returns original string when date is unparseable', () => {
    expect(formatStartDate('not-a-date')).toBe('not-a-date')
  })

  it('output contains the year from a valid ISO date', () => {
    // Year is the only locale+timezone-portable invariant. The day digit shifts
    // in timezones west of UTC when the input has no time component (parses as
    // UTC midnight, shifts back in local time). We pin the contract separately
    // via toLocaleDateString spy; this is the output-non-empty sanity check.
    const result = formatStartDate('2024-01-15')
    expect(result).toContain('2024')
    expect(result).not.toBe(EMPTY_GLYPH)
  })

  it('calls Date.toLocaleDateString() with no options (default format)', () => {
    // Contract assertion: proves formatStartDate uses the *default* locale format.
    // Catches regressions that silently add options (e.g. month:'short').
    const spy = vi.spyOn(Date.prototype, 'toLocaleDateString')
    formatStartDate('2024-01-15')
    expect(spy).toHaveBeenCalledWith()
    spy.mockRestore()
  })
})

describe('formatCreatedAt', () => {
  it('returns the empty glyph for empty string', () => {
    expect(formatCreatedAt('')).toBe(EMPTY_GLYPH)
  })

  it('returns original string when date is unparseable', () => {
    expect(formatCreatedAt('garbage')).toBe('garbage')
  })

  it('output contains the year for a valid ISO timestamp', () => {
    // Year is timezone-portable; day can shift at UTC boundaries across CI zones.
    const result = formatCreatedAt('2024-03-15T10:30:00Z')
    expect(result).toContain('2024')
    expect(result).not.toBe(EMPTY_GLYPH)
  })

  it('calls toLocaleDateString with {year:numeric, month:short, day:numeric}', () => {
    // Contract assertion: proves the specific Intl options are preserved.
    // Catches regressions that drop month:'short' or swap to 'long'/'numeric'.
    const spy = vi.spyOn(Date.prototype, 'toLocaleDateString')
    formatCreatedAt('2024-03-15T10:30:00Z')
    expect(spy).toHaveBeenCalledWith(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
    spy.mockRestore()
  })
})
