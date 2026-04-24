// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useDebounced } from '@/hooks/useDebounced'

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
    // fires. React's strict-mode commit phase can still flush inside act(),
    // so consistent wrapping keeps the test stable under future RTL upgrades.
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

  it('reschedules the timer when only delayMs changes (value stable)', () => {
    // This test verifies delayMs is in the useEffect dep array. Naive setups
    // change BOTH value and delayMs on the rerender, which is a false
    // negative: the effect would re-run because of value alone, so the
    // closure captures the new delayMs regardless of whether delayMs is
    // listed as a dep.
    //
    // Correct setup: let an initial value stabilize, ARM a pending timer by
    // changing the value, then shrink delayMs WITHOUT touching value. If
    // delayMs is in the deps, the effect re-runs, cancels the pending
    // 500ms timer, and schedules a 50ms one. If delayMs is missing from
    // the deps, the 500ms timer still ticks and the shorter window is
    // silently ignored.
    const { result, rerender } = renderHook(
      ({ value, delayMs }: { value: string; delayMs: number }) =>
        useDebounced(value, delayMs),
      { initialProps: { value: 'initial', delayMs: 500 } },
    )
    // Flush the mount timer so debounced state equals 'initial'.
    act(() => { vi.advanceTimersByTime(500) })
    expect(result.current).toBe('initial')

    // Arm a new 500ms timer by changing the value.
    rerender({ value: 'changed', delayMs: 500 })
    act(() => { vi.advanceTimersByTime(100) })
    expect(result.current).toBe('initial') // 400ms still pending

    // Shrink delayMs WITHOUT changing value — same value, different delay.
    rerender({ value: 'changed', delayMs: 50 })
    act(() => { vi.advanceTimersByTime(50) })
    // Passes iff delayMs is in the useEffect dep array.
    expect(result.current).toBe('changed')
  })

  it('clears the pending timer on unmount (no stale setDebounced)', () => {
    // useEffect returns `() => clearTimeout(handle)`. If that cleanup
    // regresses, a pending timer fires after unmount and tries to call
    // setDebounced on a stale component. React 19 silently ignores, but
    // the cleanup is production-critical for older React and for test
    // hygiene — missing cleanups leak work into unrelated tests.
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender, unmount } = renderHook(
      ({ value }: { value: string }) => useDebounced(value, 300),
      { initialProps: { value: 'a' } },
    )
    rerender({ value: 'b' })
    unmount()
    // Advance past the delay. If clearTimeout was skipped, the setTimeout
    // callback would fire here and invoke setDebounced on the unmounted
    // hook. A healthy cleanup → no callback → no console.error.
    act(() => { vi.advanceTimersByTime(500) })
    expect(errSpy).not.toHaveBeenCalled()
    errSpy.mockRestore()
  })
})
