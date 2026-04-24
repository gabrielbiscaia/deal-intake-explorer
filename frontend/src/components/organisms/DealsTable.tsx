import { memo, useCallback, type MouseEvent } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { OutlierBadge } from '../atoms';
import { SORT_FIELDS, type Deal, type SortField } from '../../types/deals';
import { cn } from '@/lib/utils';
import {
  formatCreatedAt,
  formatRent,
  formatSqft,
  formatStartDate,
} from '@/lib/dealsFormat';
import type { SortState } from '@/types/dealsExplorer';

type Props = {
  deals: Deal[];
  sort: SortState;
  onSortChange: (field: SortField) => void;
  onRowClick?: (deal: Deal) => void;
};

type SortableColumn = {
  key: SortField;
  label: string;
  numeric?: boolean;
};

// Column metadata keyed by SortField so TypeScript rejects drift: a new value
// in SORT_FIELDS forces an entry here, and a removed value removes it.
// Iteration order of COLUMNS (below) comes from SORT_FIELDS — single source
// of truth for both "what's sortable" and "what columns render in what order".
const COLUMN_META: Record<SortField, { label: string; numeric?: boolean }> = {
  tenant_name: { label: 'Tenant' },
  street: { label: 'Address' },
  city: { label: 'City' },
  state: { label: 'State' },
  size_sqft: { label: 'Size (sqft)', numeric: true },
  rent_psf: { label: 'Rent ($/SF)', numeric: true },
  lease_type: { label: 'Lease type' },
  start_date: { label: 'Start date' },
  source: { label: 'Source' },
  created_at: { label: 'Created' },
};

const COLUMNS: SortableColumn[] = SORT_FIELDS.map((key) => ({
  key,
  ...COLUMN_META[key],
}));

const HEAD_CLS =
  'h-10 text-xs font-semibold uppercase tracking-wider text-muted-foreground';

function DealsTableImpl({ deals, sort, onSortChange, onRowClick }: Props) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-neutral-200 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-800">
            {COLUMNS.map((column) => (
              <SortHeader
                key={column.key}
                column={column}
                sort={sort}
                onSortChange={onSortChange}
              />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {deals.map((d) => (
            <DealRow key={d.id} deal={d} onClick={onRowClick} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export const DealsTable = memo(DealsTableImpl);

type RowProps = {
  deal: Deal;
  onClick?: (deal: Deal) => void;
};

function DealRowImpl({ deal, onClick }: RowProps) {
  const handleRowClick = useCallback(() => {
    onClick?.(deal);
  }, [onClick, deal]);

  // Button's onClick runs handler + stops the event so the row's onClick
  // doesn't fire a second time (benign no-op, but cleaner).
  const handleButtonClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      if (!onClick) return;
      e.stopPropagation();
      onClick(deal);
    },
    [onClick, deal],
  );

  // A11y: `<tr>` stays a plain row (screen readers announce it as a table
  // row, not a button). The tenant name in the first cell is the real
  // interactive control — a button that AT reads naturally. Whole-row click
  // is kept as a mouse affordance only.
  const clickable = !!onClick;
  return (
    <TableRow
      className={cn(
        'odd:bg-neutral-100 dark:odd:bg-neutral-900/40',
        clickable && 'cursor-pointer',
      )}
      onClick={clickable ? handleRowClick : undefined}
    >
      <TableCell>
        <span className="inline-flex items-center gap-2">
          {clickable ? (
            <button
              type="button"
              onClick={handleButtonClick}
              aria-label={`Open details for ${deal.tenant_name}`}
              className="cursor-pointer bg-transparent p-0 text-left font-medium text-foreground hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {deal.tenant_name}
            </button>
          ) : (
            <span className="font-medium text-foreground">{deal.tenant_name}</span>
          )}
          {deal.is_outlier && (
            <OutlierBadge title="Rent is >2 standard deviations from the city/state average" />
          )}
        </span>
      </TableCell>
      <TableCell>{deal.street}</TableCell>
      <TableCell>{deal.city}</TableCell>
      <TableCell>{deal.state}</TableCell>
      <TableCell className="text-right tabular-nums">
        {formatSqft(deal.size_sqft)}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatRent(deal.rent_psf)}
      </TableCell>
      <TableCell>{deal.lease_type}</TableCell>
      <TableCell>{formatStartDate(deal.start_date)}</TableCell>
      <TableCell>{deal.source}</TableCell>
      <TableCell>{formatCreatedAt(deal.created_at)}</TableCell>
    </TableRow>
  );
}

const DealRow = memo(DealRowImpl);

type SortHeaderProps = {
  column: SortableColumn;
  sort: SortState;
  onSortChange: (field: SortField) => void;
};

function SortHeader({ column, sort, onSortChange }: SortHeaderProps) {
  const active = sort.field === column.key;
  const ariaSort: 'ascending' | 'descending' | 'none' = active
    ? sort.order === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';
  const Icon = active ? (sort.order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <TableHead
      aria-sort={ariaSort}
      className={cn(HEAD_CLS, column.numeric && 'text-right')}
    >
      <button
        type="button"
        onClick={() => onSortChange(column.key)}
        className={cn(
          'inline-flex cursor-pointer items-center gap-1 bg-transparent p-0 text-xs font-semibold uppercase tracking-wider transition-colors',
          column.numeric && 'w-full justify-end',
          active
            ? 'text-foreground'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        <span>{column.label}</span>
        <Icon aria-hidden="true" className="size-3.5" />
      </button>
    </TableHead>
  );
}
