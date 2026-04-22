import type { LeaseType, SortField, SortOrder } from '../../types/deals';

export type Filters = {
  city: string;
  state: string;
  minSqft: string;
  maxSqft: string;
  minRent: string;
  maxRent: string;
  leaseType: '' | LeaseType;
  search: string;
};

export const EMPTY_FILTERS: Filters = {
  city: '',
  state: '',
  minSqft: '',
  maxSqft: '',
  minRent: '',
  maxRent: '',
  leaseType: '',
  search: '',
};

export type SortState = { field: SortField; order: SortOrder };

export type PageSize = 25 | 50 | 100;
export const PAGE_SIZES: PageSize[] = [25, 50, 100];
