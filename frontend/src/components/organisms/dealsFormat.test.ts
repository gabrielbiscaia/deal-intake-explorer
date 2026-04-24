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

  it('returns em-dash for undefined (runtime coercion guard)', () => {
    expect(formatSqft(undefined as unknown as null)).toBe('—')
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

  it('returns em-dash for undefined (runtime coercion guard)', () => {
    expect(formatRent(undefined as unknown as null)).toBe('—')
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

  it('returns a non-empty, non-dash string for a valid ISO date', () => {
    const result = formatStartDate('2024-01-15')
    expect(result).toBeTruthy()
    expect(result).not.toBe('—')
  })

  it('handles a full ISO timestamp', () => {
    const result = formatStartDate('2024-06-01T00:00:00Z')
    expect(result).toBeTruthy()
    expect(result).not.toBe('—')
  })
})

describe('formatCreatedAt', () => {
  it('returns em-dash for empty string', () => {
    expect(formatCreatedAt('')).toBe('—')
  })

  it('returns original string when date is unparseable', () => {
    expect(formatCreatedAt('garbage')).toBe('garbage')
  })

  it('returns a string containing the year for a valid ISO timestamp', () => {
    const result = formatCreatedAt('2024-03-15T10:30:00Z')
    expect(result).toBeTruthy()
    expect(result).not.toBe('—')
    expect(result).toMatch(/2024/)
  })

  it('uses abbreviated month format (toLocaleDateString with month:short)', () => {
    const result = formatCreatedAt('2024-03-15T00:00:00Z')
    expect(result).toMatch(/2024/)
    expect(result.length).toBeGreaterThan(5)
  })
})
