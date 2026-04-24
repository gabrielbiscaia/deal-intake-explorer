import { TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

type Props = {
  title?: string;
};

export function OutlierBadge({ title }: Props) {
  return (
    <Badge
      variant="outline"
      title={title}
      className="border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <TriangleAlert aria-hidden="true" />
      Outlier
    </Badge>
  );
}
