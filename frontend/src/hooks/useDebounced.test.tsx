// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useDebounced } from './useDebounced'

describe('useDebounced', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('returns the initial value immediately without waiting', () => {
    const { result } = renderHook(() => useDebounced('initial', 300))
    expect(result.current).toBe('initial')
  })

  it('still returns the old value before the delay elapses', () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebounced(value, 300),
      { initialProps: { value: 'first' } },
    )
    rerender({ value: 'second' })
    // Wrap every advance in act() for consistency, even when no state update
    // fires. If someone later bumps this to 300, the test flips behavior but
    // the act() contract is already in place.
    act(() => { vi.advanceTimersByTime(299) })
    expect(result.current).toBe('first')
  })

  it('returns the new value after the full delay elapses', () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebounced(value, 300),
      { initialProps: { value: 'first' } },
    )
    rerender({ value: 'second' })
    act(() => { vi.advanceTimersByTime(300) })
    expect(result.current).toBe('second')
  })

  it('resets the timer on rapid updates — only the last value applies', () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebounced(value, 300),
      { initialProps: { value: 'a' } },
    )
    rerender({ value: 'b' })
    act(() => { vi.advanceTimersByTime(100) })
    rerender({ value: 'c' })
    act(() => { vi.advanceTimersByTime(100) })
    rerender({ value: 'd' })
    // No timer has fully elapsed yet
    expect(result.current).toBe('a')

    act(() => { vi.advanceTimersByTime(300) })
    expect(result.current).toBe('d')
  })

  it('works with number values', () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: number }) => useDebounced(value, 200),
      { initialProps: { value: 0 } },
    )
    rerender({ value: 42 })
    act(() => { vi.advanceTimersByTime(200) })
    expect(result.current).toBe(42)
  })

  it('applies new value after setTimeout(0) flushes when delayMs=0', () => {
    // "Immediate" is a misnomer: setTimeout(fn, 0) still queues a macrotask.
    // Before the tick, result.current is still the initial value; after
    // advancing by 0 + flushing React, it updates.
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebounced(value, 0),
      { initialProps: { value: 'start' } },
    )
    rerender({ value: 'end' })
    expect(result.current).toBe('start')          // synchronous — not yet flushed
    act(() => { vi.advanceTimersByTime(0) })
    expect(result.current).toBe('end')
  })

  it('reschedules the timer when only delayMs changes (not value)', () => {
    // useEffect depends on [value, delayMs]. Regression dropping delayMs from
    // the dep array would mean the timer never resets on delay changes.
    const { result, rerender } = renderHook(
      ({ value, delayMs }: { value: string; delayMs: number }) =>
        useDebounced(value, delayMs),
      { initialProps: { value: 'first', delayMs: 500 } },
    )
    rerender({ value: 'second', delayMs: 500 })
    // Advance 400ms of the 500ms window, then shorten the delay to 100ms.
    act(() => { vi.advanceTimersByTime(400) })
    expect(result.current).toBe('first')

    rerender({ value: 'second', delayMs: 100 })
    // The new 100ms timer starts fresh from this point. Advance 100ms:
    act(() => { vi.advanceTimersByTime(100) })
    expect(result.current).toBe('second')
  })
})
