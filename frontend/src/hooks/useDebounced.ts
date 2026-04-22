import { useEffect, useState } from 'react';

/**
 * Returns `value` debounced by `delayMs`. The returned value only updates
 * after `value` has stayed stable for the debounce window.
 */
export function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => window.clearTimeout(handle);
  }, [value, delayMs]);

  return debounced;
}
