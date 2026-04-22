import { useState, type FormEvent } from 'react';
import { Button } from '../atoms';
import { FormField } from '../molecules';
import type { MarketSummaryParams } from '../../types/deals';
import styles from './CityStateForm.module.css';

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
    if (!canSubmit) return;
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
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.grid}>
        <FormField label="City">
          <input
            className={styles.input}
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Miami"
            autoComplete="off"
            required
          />
        </FormField>
        <FormField label="State">
          <input
            className={styles.input}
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
          <input
            className={styles.input}
            type="number"
            min={0}
            step={100}
            value={minSqft}
            onChange={(e) => setMinSqft(e.target.value)}
            placeholder="optional"
          />
        </FormField>
        <FormField label="Sqft max">
          <input
            className={styles.input}
            type="number"
            min={0}
            step={100}
            value={maxSqft}
            onChange={(e) => setMaxSqft(e.target.value)}
            placeholder="optional"
          />
        </FormField>
      </div>
      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={!canSubmit}>
          Show summary
        </Button>
      </div>
    </form>
  );
}
