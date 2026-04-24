import { memo, useRef, type ChangeEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FormField } from '../molecules';
import { LEASE_TYPES, type LeaseType } from '../../types/deals';
import { toastValidationError } from '@/lib/toast';
import type { Filters } from '@/types/dealsExplorer';

type Props = {
  value: Filters;
  onChange: (next: Filters) => void;
  onReset: () => void;
};

// Sentinel value for the "Any" option — shadcn Select disallows empty string
// item values, but our Filters type uses '' for "no lease filter".
const ANY = '__any__';

function FilterBarImpl({ value, onChange, onReset }: Props) {
  // Remember the last invalid range we toasted about so we don't spam the
  // user on every blur of the same broken pair.
  const toastedRef = useRef<string>('');

  const set = <K extends keyof Filters>(key: K, next: Filters[K]) => {
    onChange({ ...value, [key]: next });
  };

  const textHandler =
    (key: keyof Filters) => (e: ChangeEvent<HTMLInputElement>) => {
      set(key, e.target.value);
    };

  const rangeBlurHandler =
    (
      minKey: 'minSqft' | 'minRent',
      maxKey: 'maxSqft' | 'maxRent',
      rangeLabel: string,
    ) =>
    () => {
      const minStr = value[minKey];
      const maxStr = value[maxKey];
      if (minStr === '' || maxStr === '') {
        toastedRef.current = '';
        return;
      }
      const min = Number(minStr);
      const max = Number(maxStr);
      if (!Number.isFinite(min) || !Number.isFinite(max)) return;
      if (min <= max) {
        toastedRef.current = '';
        return;
      }
      const fingerprint = `${minKey}:${minStr}|${maxKey}:${maxStr}`;
      if (toastedRef.current === fingerprint) return;
      toastedRef.current = fingerprint;
      toastValidationError(
        `${rangeLabel} min is greater than max`,
        'The current filter will match nothing. Swap the values or clear one.',
      );
    };

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
        <FormField label="Search">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="text"
              placeholder="Tenant or address…"
              value={value.search}
              onChange={textHandler('search')}
              className="pl-9"
            />
          </div>
        </FormField>
        <FormField label="City">
          <Input
            type="text"
            value={value.city}
            onChange={textHandler('city')}
          />
        </FormField>
        <FormField label="State">
          <Input
            type="text"
            maxLength={2}
            value={value.state}
            onChange={textHandler('state')}
          />
        </FormField>
        <FormField label="Lease type">
          <Select
            value={value.leaseType === '' ? ANY : value.leaseType}
            onValueChange={(next) => {
              set('leaseType', next === ANY ? '' : (next as LeaseType));
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any</SelectItem>
              {LEASE_TYPES.map((lt) => (
                <SelectItem key={lt} value={lt}>
                  {lt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Sqft min">
          <Input
            type="number"
            min={0}
            step={1}
            value={value.minSqft}
            onChange={textHandler('minSqft')}
            onBlur={rangeBlurHandler('minSqft', 'maxSqft', 'Sqft')}
          />
        </FormField>
        <FormField label="Sqft max">
          <Input
            type="number"
            min={0}
            step={1}
            value={value.maxSqft}
            onChange={textHandler('maxSqft')}
            onBlur={rangeBlurHandler('minSqft', 'maxSqft', 'Sqft')}
          />
        </FormField>
        <FormField label="Rent min ($/SF)">
          <Input
            type="number"
            min={0}
            step={0.01}
            value={value.minRent}
            onChange={textHandler('minRent')}
            onBlur={rangeBlurHandler('minRent', 'maxRent', 'Rent')}
          />
        </FormField>
        <FormField label="Rent max ($/SF)">
          <Input
            type="number"
            min={0}
            step={0.01}
            value={value.maxRent}
            onChange={textHandler('maxRent')}
            onBlur={rangeBlurHandler('minRent', 'maxRent', 'Rent')}
          />
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={onReset}>
          <RotateCcw aria-hidden="true" />
          Reset
        </Button>
      </div>
    </div>
  );
}

export const FilterBar = memo(FilterBarImpl);
