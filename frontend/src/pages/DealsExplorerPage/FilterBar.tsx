import type { ChangeEvent } from 'react';
import { Button } from '../../components/Button';
import type { LeaseType } from '../../types/deals';
import type { Filters } from './types';
import styles from './FilterBar.module.css';

type Props = {
  value: Filters;
  onChange: (next: Filters) => void;
  onReset: () => void;
};

const LEASE_OPTIONS: Array<{ value: '' | LeaseType; label: string }> = [
  { value: '', label: 'Any' },
  { value: 'NNN', label: 'NNN' },
  { value: 'GROSS', label: 'GROSS' },
  { value: 'MODIFIED', label: 'MODIFIED' },
  { value: 'UNKNOWN', label: 'UNKNOWN' },
];

export function FilterBar({ value, onChange, onReset }: Props) {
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
        <label className={styles.field}>
          <span className={styles.label}>Search</span>
          <input
            className={styles.input}
            type="text"
            placeholder="Tenant or address…"
            value={value.search}
            onChange={textHandler('search')}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>City</span>
          <input
            className={styles.input}
            type="text"
            value={value.city}
            onChange={textHandler('city')}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>State</span>
          <input
            className={styles.input}
            type="text"
            maxLength={2}
            value={value.state}
            onChange={textHandler('state')}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Lease type</span>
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
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Sqft min</span>
          <input
            className={styles.input}
            type="number"
            min={0}
            step={1}
            value={value.minSqft}
            onChange={textHandler('minSqft')}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Sqft max</span>
          <input
            className={styles.input}
            type="number"
            min={0}
            step={1}
            value={value.maxSqft}
            onChange={textHandler('maxSqft')}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Rent min ($/SF)</span>
          <input
            className={styles.input}
            type="number"
            min={0}
            step={0.01}
            value={value.minRent}
            onChange={textHandler('minRent')}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Rent max ($/SF)</span>
          <input
            className={styles.input}
            type="number"
            min={0}
            step={0.01}
            value={value.maxRent}
            onChange={textHandler('maxRent')}
          />
        </label>
      </div>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onReset}>
          Reset
        </Button>
      </div>
    </div>
  );
}
