import { describe, expect, it, vi } from 'vitest';
import { coerceDecimal } from '@/api/coerce';

describe('coerceDecimal', () => {
  it('passes through finite numbers unchanged', () => {
    expect(coerceDecimal(34)).toBe(34);
    expect(coerceDecimal(34.5)).toBe(34.5);
    expect(coerceDecimal(0)).toBe(0);
    expect(coerceDecimal(-12)).toBe(-12);
  });

  it('parses Pydantic Decimal-as-string values', () => {
    expect(coerceDecimal('34.00')).toBe(34);
    expect(coerceDecimal('34.50')).toBe(34.5);
    expect(coerceDecimal('0.00')).toBe(0);
    expect(coerceDecimal('-12.00')).toBe(-12);
  });

  it('returns null for null and undefined', () => {
    expect(coerceDecimal(null)).toBeNull();
    expect(coerceDecimal(undefined)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(coerceDecimal('')).toBeNull();
  });

  it('returns null for unparseable strings', () => {
    expect(coerceDecimal('garbage')).toBeNull();
    expect(coerceDecimal('abc123')).toBeNull();
  });

  it('returns null for NaN and Infinity', () => {
    expect(coerceDecimal(Number.NaN)).toBeNull();
    expect(coerceDecimal(Number.POSITIVE_INFINITY)).toBeNull();
    expect(coerceDecimal(Number.NEGATIVE_INFINITY)).toBeNull();
  });

  it('returns null for unexpected shapes (object, array, boolean)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      expect(coerceDecimal({})).toBeNull();
      expect(coerceDecimal([])).toBeNull();
      expect(coerceDecimal(true)).toBeNull();
      expect(coerceDecimal({ $decimal: '34.00' })).toBeNull();
    } finally {
      warn.mockRestore();
    }
  });

  it('warns in dev for unexpected shapes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      coerceDecimal({ $decimal: '34.00' });
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});
