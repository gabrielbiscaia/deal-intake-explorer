import { describe, it, expect } from 'vitest'
import {
  formatSqft,
  formatRent,
  formatStartDate,
  formatCreatedAt,
} from './dealsFormat'

describe('formatSqft', () => {
  it('returns em-dash for null', () => {
    expect(formatSqft(null)).toBe('—')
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
  it('returns em-dash for null', () => {
    expect(formatRent(null)).toBe('—')
  })

  it('returns em-dash for Infinity', () => {
    expect(formatRent(Infinity)).toBe('—')
  })

  it('returns em-dash for -Infinity', () => {
    expect(formatRent(-Infinity)).toBe('—')
  })

  it('returns em-dash for NaN', () => {
    expect(formatRent(NaN)).toBe('—')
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
  it('returns em-dash for empty string', () => {
    expect(formatStartDate('')).toBe('—')
  })

  it('returns original string when date is unparseable', () => {
    expect(formatStartDate('not-a-date')).toBe('not-a-date')
  })

  it('delegates to Date.toLocaleDateString() with default options for a valid ISO date', () => {
    // Assert equality against Intl rather than pattern-matching: locale-portable,
    // and catches any regression that adds/removes options.
    const iso = '2024-01-15'
    expect(formatStartDate(iso)).toBe(new Date(iso).toLocaleDateString())
  })

  it('delegates to Date.toLocaleDateString() for full ISO timestamps', () => {
    const iso = '2024-06-01T00:00:00Z'
    expect(formatStartDate(iso)).toBe(new Date(iso).toLocaleDateString())
  })
})

describe('formatCreatedAt', () => {
  it('returns em-dash for empty string', () => {
    expect(formatCreatedAt('')).toBe('—')
  })

  it('returns original string when date is unparseable', () => {
    expect(formatCreatedAt('garbage')).toBe('garbage')
  })

  it('delegates to toLocaleDateString with year:numeric, month:short, day:numeric', () => {
    // Pin the Intl options. Regression that drops month:'short' or switches to
    // 'long'/'numeric' will fail this test regardless of runtime locale.
    const iso = '2024-03-15T10:30:00Z'
    expect(formatCreatedAt(iso)).toBe(
      new Date(iso).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    )
  })
})
