import { memo, type ReactNode } from 'react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { OutlierBadge } from '../atoms';
import type { Deal } from '../../types/deals';
import {
  EMPTY_GLYPH,
  formatCreatedAt,
  formatRent,
  formatSqft,
  formatStartDate,
} from '@/lib/dealsFormat';

type Props = {
  deal: Deal | null;
  onClose: () => void;
};

/**
 * Side drawer that shows every field of a deal. Wraps shadcn Sheet (Radix
 * Dialog) so ESC, backdrop click, focus trap, focus restore, and body-scroll
 * lock come built in — no hand-rolled effects.
 */
function DealDrawerImpl({ deal, onClose }: Props) {
  const open = deal !== null;
  const fullAddress = deal
    ? [deal.street, deal.city, deal.state, deal.zip].filter(Boolean).join(', ')
    : '';

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent side="right" className="w-full sm:max-w-[480px]">
        {deal && (
          <>
            <SheetHeader className="border-b border-border p-5">
              <div className="flex flex-wrap items-center gap-3">
                <SheetTitle className="text-base">
                  {deal.tenant_name}
                </SheetTitle>
                {deal.is_outlier && <OutlierBadge />}
              </div>
              <SheetDescription className="sr-only">
                Deal detail for {deal.tenant_name}
              </SheetDescription>
            </SheetHeader>
            <dl className="grid gap-3 overflow-y-auto px-5 pb-5">
              <Field label="Address">{fullAddress || EMPTY_GLYPH}</Field>
              <Field label="Size">{formatSqft(deal.size_sqft)} sqft</Field>
              <Field label="Rent (PSF)">{formatRent(deal.rent_psf)}</Field>
              <Field label="Lease type">{deal.lease_type}</Field>
              <Field label="Start date">
                {formatStartDate(deal.start_date)}
              </Field>
              <Field label="Term">{deal.term_months} months</Field>
              <Field label="Source">{deal.source || EMPTY_GLYPH}</Field>
              <Field label="Imported">{formatCreatedAt(deal.created_at)}</Field>
            </dl>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

export const DealDrawer = memo(DealDrawerImpl);

type FieldProps = { label: string; children: ReactNode };

function Field({ label, children }: FieldProps) {
  return (
    <div className="grid grid-cols-[7rem_1fr] items-baseline gap-3">
      <dt className="m-0 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="m-0 break-words text-sm text-foreground">{children}</dd>
    </div>
  );
}
