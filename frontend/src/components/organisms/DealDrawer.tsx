import { memo, useEffect, type ReactNode } from 'react';
import { OutlierBadge } from '../atoms';
import type { Deal } from '../../types/deals';
import {
  formatCreatedAt,
  formatRent,
  formatSqft,
  formatStartDate,
} from './dealsFormat';
import styles from './DealDrawer.module.css';

type Props = {
  deal: Deal | null;
  onClose: () => void;
};

/**
 * Side drawer that shows every field of a deal.
 *
 * A11y: role=dialog + aria-modal, autoFocus on close, ESC closes, backdrop
 * closes, focus returns to the originating element on unmount. No explicit
 * focus trap — ESC and backdrop cover the common close paths; a hand-rolled
 * trap adds bug surface without adding value at this scope.
 */
function DealDrawerImpl({ deal, onClose }: Props) {
  useEffect(() => {
    if (!deal) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      // Restore focus to whatever was focused when the drawer opened
      // (typically the clicked table row).
      previouslyFocused?.focus?.();
    };
  }, [deal, onClose]);

  if (!deal) return null;

  const fullAddress = [deal.street, deal.city, deal.state, deal.zip]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      className={styles.backdrop}
      onClick={onClose}
      aria-hidden="true"
    >
      <aside
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="deal-drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            <h2 id="deal-drawer-title" className={styles.title}>
              {deal.tenant_name}
            </h2>
            {deal.is_outlier && <OutlierBadge />}
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            autoFocus
            aria-label="Close deal detail"
          >
            ×
          </button>
        </header>

        <dl className={styles.list}>
          <Field label="Address">{fullAddress || '—'}</Field>
          <Field label="Size">{formatSqft(deal.size_sqft)} sqft</Field>
          <Field label="Rent (PSF)">{formatRent(deal.rent_psf)}</Field>
          <Field label="Lease type">{deal.lease_type}</Field>
          <Field label="Start date">{formatStartDate(deal.start_date)}</Field>
          <Field label="Term">{deal.term_months} months</Field>
          <Field label="Source">{deal.source || '—'}</Field>
          <Field label="Imported">{formatCreatedAt(deal.created_at)}</Field>
        </dl>
      </aside>
    </div>
  );
}

// Memoized: re-renders only when `deal` or `onClose` change. Keeps the drawer
// static while the parent re-renders from unrelated state (loading, debounced
// fetch, filter typing).
export const DealDrawer = memo(DealDrawerImpl);

type FieldProps = { label: string; children: ReactNode };

function Field({ label, children }: FieldProps) {
  return (
    <div className={styles.row}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}
