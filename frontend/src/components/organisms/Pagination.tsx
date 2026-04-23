import { memo, type ChangeEvent } from 'react';
import { Button } from '../atoms';
import { FormField } from '../molecules';
import { PAGE_SIZES, type PageSize } from './dealsExplorer.types';
import styles from './Pagination.module.css';

type Props = {
  page: number;
  pageSize: PageSize;
  total: number;
  onPageChange: (next: number) => void;
  onPageSizeChange: (next: PageSize) => void;
};

function PaginationImpl({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);

  const sizeHandler = (e: ChangeEvent<HTMLSelectElement>) => {
    onPageSizeChange(Number(e.target.value) as PageSize);
  };

  return (
    <div className={styles.bar}>
      <div className={styles.range}>
        {total === 0 ? (
          <>No results</>
        ) : (
          <>
            Showing <strong>{from.toLocaleString()}</strong>–
            <strong>{to.toLocaleString()}</strong> of{' '}
            <strong>{total.toLocaleString()}</strong>
          </>
        )}
      </div>
      <div className={styles.controls}>
        <FormField label="Per page" orientation="horizontal">
          <select
            className={styles.select}
            value={pageSize}
            onChange={sizeHandler}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </FormField>
        <div className={styles.pager}>
          <Button
            variant="secondary"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
          >
            Prev
          </Button>
          <span className={styles.pageText}>
            Page <strong>{safePage}</strong> of{' '}
            <strong>{totalPages}</strong>
          </span>
          <Button
            variant="secondary"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Pagination = memo(PaginationImpl);
