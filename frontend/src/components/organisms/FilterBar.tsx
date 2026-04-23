import { memo, type ChangeEvent } from 'react';
import { Button } from '../atoms';
import { FormField } from '../molecules';
import { LEASE_TYPES, type LeaseType } from '../../types/deals';
import type { Filters } from './dealsExplorer.types';
import styles from './FilterBar.module.css';

type Props = {
  value: Filters;
  onChange: (next: Filters) => void;
  onReset: () => void;
};

const LEASE_OPTIONS: Array<{ value: '' | LeaseType; label: string }> = [
  { value: '', label: 'Any' },
  ...LEASE_TYPES.map((v) => ({ value: v, label: v })),
];

function FilterBarImpl({ value, onChange, onReset }: Props) {
  const set = <K extends keyof Filters>(key: K, next: Filters[K]) => {
    onChange({ ...value, [key]: next });
  };

  const textHandler =
    (key: keyof Filters) => (e: ChangeEvent<HTMLInputElement>) => {
      set(key, e.target.value);
    };

  const leaseHandler = (e: ChangeEvent<HTMLSelectElement>) => {
    set('leaseType', e.target.value as '' | LeaseType);
  };

  return (
    <div className={styles.bar}>
      <div className={styles.grid}>
        <FormField label="Search">
          <input
            className={styles.input}
            type="text"
            placeholder="Tenant or address…"
            value={value.search}
            onChange={textHandler('search')}
          />
        </FormField>
        <FormField label="City">
          <input
            className={styles.input}
            type="text"
            value={value.city}
            onChange={textHandler('city')}
          />
        </FormField>
        <FormField label="State">
          <input
            className={styles.input}
            type="text"
            maxLength={2}
            value={value.state}
            onChange={textHandler('state')}
          />
        </FormField>
        <FormField label="Lease type">
          <select
            className={styles.input}
            value={value.leaseType}
            onChange={leaseHandler}
          >
            {LEASE_OPTIONS.map((opt) => (
              <option key={opt.value || 'any'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Sqft min">
          <input
            className={styles.input}
            type="number"
            min={0}
            step={1}
            value={value.minSqft}
            onChange={textHandler('minSqft')}
          />
        </FormField>
        <FormField label="Sqft max">
          <input
            className={styles.input}
            type="number"
            min={0}
            step={1}
            value={value.maxSqft}
            onChange={textHandler('maxSqft')}
          />
        </FormField>
        <FormField label="Rent min ($/SF)">
          <input
            className={styles.input}
            type="number"
            min={0}
            step={0.01}
            value={value.minRent}
            onChange={textHandler('minRent')}
          />
        </FormField>
        <FormField label="Rent max ($/SF)">
          <input
            className={styles.input}
            type="number"
            min={0}
            step={0.01}
            value={value.maxRent}
            onChange={textHandler('maxRent')}
          />
        </FormField>
      </div>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onReset}>
          Reset
        </Button>
      </div>
    </div>
  );
}

// Memoized: re-renders only when `value`, `onChange`, or `onReset` change by
// reference. Stable callbacks from the parent (via useCallback) make keystrokes
// in unrelated state not re-render the whole filter bar.
export const FilterBar = memo(FilterBarImpl);
