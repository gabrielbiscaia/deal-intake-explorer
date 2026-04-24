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
    vi.advanceTimersByTime(299)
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
    vi.advanceTimersByTime(100)
    rerender({ value: 'c' })
    vi.advanceTimersByTime(100)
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

  it('fires immediately for delayMs=0', () => {
    const { result, rerender } = renderHook(
      ({ value }: { value: string }) => useDebounced(value, 0),
      { initialProps: { value: 'start' } },
    )
    rerender({ value: 'end' })
    act(() => { vi.advanceTimersByTime(0) })
    expect(result.current).toBe('end')
  })
})
