import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '../molecules';
import { toastValidationError } from '@/lib/toast';
import type { MarketSummaryParams } from '../../types/deals';

type Props = {
  onSubmit: (params: MarketSummaryParams) => void;
  disabled?: boolean;
};

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.trunc(n);
}

export function CityStateForm({ onSubmit, disabled = false }: Props) {
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [minSqft, setMinSqft] = useState('');
  const [maxSqft, setMaxSqft] = useState('');

  const cityTrimmed = city.trim();
  const stateTrimmed = state.trim();
  const canSubmit = cityTrimmed !== '' && stateTrimmed !== '' && !disabled;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;
    if (cityTrimmed === '' || stateTrimmed === '') {
      // Form was submitted (e.g. Enter key) with required fields blank — the
      // button was disabled but Enter bypasses it. Surface feedback.
      toastValidationError(
        'City and State are required',
        'Fill in both fields to run a market summary.',
      );
      return;
    }
    const params: MarketSummaryParams = {
      city: cityTrimmed,
      state: stateTrimmed,
    };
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
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-4">
        <FormField label="City">
          <Input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Miami"
            autoComplete="off"
            required
          />
        </FormField>
        <FormField label="State">
          <Input
            type="text"
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="FL"
            autoComplete="off"
            maxLength={32}
            required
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
