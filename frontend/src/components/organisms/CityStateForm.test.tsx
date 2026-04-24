import { describe, expect, it } from 'vitest';
import { shouldClearCityOnStateChange } from './cityStateForm.logic';
import type { LocationsByState } from '../../types/deals';

const LOCATIONS: LocationsByState = {
  CA: ['Oakland', 'San Francisco'],
  FL: ['Miami'],
  TX: ['Austin'],
};

describe('shouldClearCityOnStateChange', () => {
  it('clears when the state is cleared to null', () => {
    expect(shouldClearCityOnStateChange(null, 'Oakland', LOCATIONS)).toBe(true);
  });

  it('does not clear when there was no city to begin with', () => {
    expect(shouldClearCityOnStateChange('CA', null, LOCATIONS)).toBe(false);
  });

  it('does not clear when the new state contains the current city', () => {
    expect(shouldClearCityOnStateChange('CA', 'Oakland', LOCATIONS)).toBe(false);
  });

  it('clears when the new state does not contain the current city', () => {
    expect(shouldClearCityOnStateChange('FL', 'Oakland', LOCATIONS)).toBe(true);
  });

  it('clears when the new state has no cities at all', () => {
    expect(shouldClearCityOnStateChange('NY', 'Oakland', LOCATIONS)).toBe(true);
  });
});
