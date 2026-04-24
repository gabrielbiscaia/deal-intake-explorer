import type { LocationsByState } from '../../types/deals';

/**
 * True when the selected city should be cleared as a result of a state
 * change. Pure function so the invariant is trivially testable without
 * rendering the form or its Combobox descendants.
 *
 * Rules:
 *   - Clearing the state (nextState = null) always clears city.
 *   - A nullish current city has nothing to clear.
 *   - Otherwise clear iff the city isn't in the new state's catalogue.
 */
export function shouldClearCityOnStateChange(
  nextState: string | null,
  currentCity: string | null,
  locations: LocationsByState,
): boolean {
  if (nextState === null) return true;
  if (currentCity === null) return false;
  return !(locations[nextState] ?? []).includes(currentCity);
}
