import { memo, useCallback, type KeyboardEvent } from 'react';
import { OutlierBadge } from '../atoms';
import type { Deal, SortField } from '../../types/deals';
import {
  formatCreatedAt,
  formatRent,
  formatSqft,
  formatStartDate,
} from './dealsFormat';
import type { SortState } from './dealsExplorer.types';
import styles from './DealsTable.module.css';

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

const SORTABLE: Record<SortField, SortableColumn> = {
  size_sqft: { key: 'size_sqft', label: 'Size (sqft)', numeric: true },
  rent_psf: { key: 'rent_psf', label: 'Rent ($/SF)', numeric: true },
  created_at: { key: 'created_at', label: 'Created' },
};

function DealsTableImpl({ deals, sort, onSortChange, onRowClick }: Props) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Tenant</th>
            <th scope="col">Address</th>
            <th scope="col">City</th>
            <th scope="col">State</th>
            <SortHeader
              column={SORTABLE.size_sqft}
              sort={sort}
              onSortChange={onSortChange}
            />
            <SortHeader
              column={SORTABLE.rent_psf}
              sort={sort}
              onSortChange={onSortChange}
            />
            <th scope="col">Lease type</th>
            <th scope="col">Start date</th>
            <th scope="col">Source</th>
            <SortHeader
              column={SORTABLE.created_at}
              sort={sort}
              onSortChange={onSortChange}
            />
          </tr>
        </thead>
        <tbody>
          {deals.map((d) => (
            <DealRow key={d.id} deal={d} onClick={onRowClick} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Memoized: re-renders only when props change by reference. Stable handlers
// from the parent (useCallback) make keystrokes elsewhere not churn the table.
export const DealsTable = memo(DealsTableImpl);

type RowProps = {
  deal: Deal;
  onClick?: (deal: Deal) => void;
};

function DealRowImpl({ deal, onClick }: RowProps) {
  const handleClick = useCallback(() => {
    onClick?.(deal);
  }, [onClick, deal]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTableRowElement>) => {
      if (!onClick) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick(deal);
      }
    },
    [onClick, deal],
  );

  const clickable = !!onClick;
  return (
    <tr
      className={clickable ? styles.clickableRow : undefined}
      tabIndex={clickable ? 0 : undefined}
      role={clickable ? 'button' : undefined}
      aria-label={clickable ? `Open details for ${deal.tenant_name}` : undefined}
      onClick={clickable ? handleClick : undefined}
      onKeyDown={clickable ? handleKeyDown : undefined}
    >
      <td>
        <span className={styles.tenantCell}>
          {deal.tenant_name}
          {deal.is_outlier && (
            <OutlierBadge title="Rent is >2 standard deviations from the city/state average" />
          )}
        </span>
      </td>
      <td>{deal.street}</td>
      <td>{deal.city}</td>
      <td>{deal.state}</td>
      <td className={styles.numeric}>{formatSqft(deal.size_sqft)}</td>
      <td className={styles.numeric}>{formatRent(deal.rent_psf)}</td>
      <td>{deal.lease_type}</td>
      <td>{formatStartDate(deal.start_date)}</td>
      <td>{deal.source}</td>
      <td>{formatCreatedAt(deal.created_at)}</td>
    </tr>
  );
}

// Row-level memo: a row only re-renders when its own `deal` identity changes or
// the `onClick` reference changes. Cheap per-row handlers stay stable across
// unrelated parent re-renders.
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
  const glyph = active ? (sort.order === 'asc' ? '↑' : '↓') : '';

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={column.numeric ? styles.numericHeader : undefined}
    >
      <button
        type="button"
        className={`${styles.sortBtn} ${active ? styles.sortActive : ''}`}
        onClick={() => onSortChange(column.key)}
      >
        <span>{column.label}</span>
        <span className={styles.glyph} aria-hidden="true">
          {glyph}
        </span>
      </button>
    </th>
  );
}
