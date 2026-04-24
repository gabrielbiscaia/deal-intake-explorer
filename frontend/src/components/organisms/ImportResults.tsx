import { StatCard } from '../molecules';
import type { ImportReport } from '../../types/deals';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type Props = {
  report: ImportReport;
};

export function ImportResults({ report }: Props) {
  const invalidCount = report.invalid.length;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <StatCard label="Imported" value={report.imported} tone="success" />
        <StatCard
          label="Skipped duplicates"
          value={report.skipped_duplicate}
          tone="warning"
        />
        <StatCard label="Invalid" value={invalidCount} tone="danger" />
      </div>

      {invalidCount > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="m-0">Invalid rows</h2>
          <div className="overflow-hidden rounded-md border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-200 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-800">
                  <TableHead className="h-9 w-[1%] whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    #
                  </TableHead>
                  <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Tenant
                  </TableHead>
                  <TableHead className="h-9 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Errors
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.invalid.map((row) => (
                  <TableRow key={`${row.index}-${row.tenant}`}>
                    <TableCell className="align-top font-mono text-muted-foreground tabular-nums">
                      {row.index}
                    </TableCell>
                    <TableCell className="align-top font-medium text-foreground">
                      {row.tenant || <em className="text-muted-foreground">(unknown)</em>}
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-wrap gap-1">
                        {row.errors.map((code) => (
                          <span
                            key={code}
                            className="inline-block rounded-sm border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-xs text-red-900 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-100"
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}
    </div>
  );
}
