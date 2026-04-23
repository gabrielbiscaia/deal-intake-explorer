import type { KeyboardEvent } from 'react';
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

export function DealsTable({ deals, sort, onSortChange, onRowClick }: Props) {
  const handleRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, deal: Deal) => {
    if (!onRowClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onRowClick(deal);
    }
  };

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
            <tr
              key={d.id}
              className={onRowClick ? styles.clickableRow : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              role={onRowClick ? 'button' : undefined}
              aria-label={onRowClick ? `Open details for ${d.tenant_name}` : undefined}
              onClick={onRowClick ? () => onRowClick(d) : undefined}
              onKeyDown={onRowClick ? (e) => handleRowKeyDown(e, d) : undefined}
            >
              <td>
                <span className={styles.tenantCell}>
                  {d.tenant_name}
                  {d.is_outlier && (
                    <span
                      className={styles.outlierBadge}
                      title="Rent is >2 standard deviations from the city/state average"
                    >
                      Outlier
                    </span>
                  )}
                </span>
              </td>
              <td>{d.street}</td>
              <td>{d.city}</td>
              <td>{d.state}</td>
              <td className={styles.numeric}>{formatSqft(d.size_sqft)}</td>
              <td className={styles.numeric}>{formatRent(d.rent_psf)}</td>
              <td>{d.lease_type}</td>
              <td>{formatStartDate(d.start_date)}</td>
              <td>{d.source}</td>
              <td>{formatCreatedAt(d.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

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
