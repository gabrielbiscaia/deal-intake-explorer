import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Combobox, FormField } from '../molecules';
import { toastValidationError } from '@/lib/toast';
import type { LocationsByState, MarketSummaryParams } from '../../types/deals';
import { shouldClearCityOnStateChange } from './cityStateForm.logic';

type Props = {
  onSubmit: (params: MarketSummaryParams) => void;
  locations: LocationsByState;
  disabled?: boolean;
};

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.trunc(n);
}

export function CityStateForm({ onSubmit, locations, disabled = false }: Props) {
  const [state, setState] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [minSqft, setMinSqft] = useState('');
  const [maxSqft, setMaxSqft] = useState('');

  const availableStates = Object.keys(locations);
  const availableCities = state ? locations[state] ?? [] : [];
  const noLocations = availableStates.length === 0;

  // Clear city inside the state-change handler — not a useEffect — so we
  // never render a frame where city is set but doesn't belong to the new
  // state's list.
  const handleStateChange = (next: string | null) => {
    setState(next);
    if (shouldClearCityOnStateChange(next, city, locations)) {
      setCity(null);
    }
  };

  const canSubmit = !!state && !!city && !disabled;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    if (!state || !city) {
      toastValidationError(
        'State and City are required',
        state
          ? 'Pick a city from the selected state.'
          : 'Pick a state first, then its city.',
      );
      return;
    }
    const params: MarketSummaryParams = { city, state };
    const min = parseOptionalInt(minSqft);
    const max = parseOptionalInt(maxSqft);
    if (min !== undefined) params.min_sqft = min;
    if (max !== undefined) params.max_sqft = max;
    onSubmit(params);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <FormField label="State">
          <Combobox
            value={state}
            onValueChange={handleStateChange}
            options={availableStates}
            placeholder={noLocations ? 'No data imported' : 'Select state'}
            searchPlaceholder="Search states…"
            emptyMessage="No states match."
            disabled={disabled || noLocations}
          />
        </FormField>
        <FormField label="City">
          <Combobox
            value={city}
            onValueChange={setCity}
            options={availableCities}
            placeholder={state ? 'Select city' : 'Pick a state first'}
            searchPlaceholder="Search cities…"
            emptyMessage="No cities match."
            disabled={disabled || !state}
          />
        </FormField>
        <FormField label="Sqft min">
          <Input
            type="number"
            min={0}
            step={100}
            value={minSqft}
            onChange={(e) => setMinSqft(e.target.value)}
            placeholder="optional"
          />
        </FormField>
        <FormField label="Sqft max">
          <Input
            type="number"
            min={0}
            step={100}
            value={maxSqft}
            onChange={(e) => setMaxSqft(e.target.value)}
            placeholder="optional"
          />
        </FormField>
      </div>
      <div className="flex items-center justify-end gap-3">
        <Button type="submit" disabled={!canSubmit}>
          Show summary
        </Button>
      </div>
    </form>
  );
}
