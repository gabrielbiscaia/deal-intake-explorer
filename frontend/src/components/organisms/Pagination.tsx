import { memo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FormField } from '../molecules';
import { PAGE_SIZES, type PageSize } from '@/types/dealsExplorer';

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

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3">
      <div className="text-sm text-muted-foreground">
        {total === 0 ? (
          <>No results</>
        ) : (
          <>
            Showing{' '}
            <strong className="text-foreground">{from.toLocaleString()}</strong>
            –
            <strong className="text-foreground">{to.toLocaleString()}</strong>{' '}
            of{' '}
            <strong className="text-foreground">
              {total.toLocaleString()}
            </strong>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <FormField label="Per page" orientation="horizontal">
          <Select
            value={String(pageSize)}
            onValueChange={(next) => onPageSizeChange(Number(next) as PageSize)}
          >
            <SelectTrigger size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <div className="inline-flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft aria-hidden="true" />
            Prev
          </Button>
          <span className="text-sm text-muted-foreground">
            Page{' '}
            <strong className="text-foreground tabular-nums">
              {safePage}
            </strong>{' '}
            of{' '}
            <strong className="text-foreground tabular-nums">
              {totalPages}
            </strong>
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
          >
            Next
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Pagination = memo(PaginationImpl);
