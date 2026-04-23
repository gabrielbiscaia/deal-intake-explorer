import { memo, useCallback, type MouseEvent } from 'react';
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
    <tr
      className={clickable ? styles.clickableRow : undefined}
      onClick={clickable ? handleRowClick : undefined}
    >
      <td>
        <span className={styles.tenantCell}>
          {clickable ? (
            <button
              type="button"
              className={styles.tenantTrigger}
              onClick={handleButtonClick}
              aria-label={`Open details for ${deal.tenant_name}`}
            >
              {deal.tenant_name}
            </button>
          ) : (
            deal.tenant_name
          )}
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
