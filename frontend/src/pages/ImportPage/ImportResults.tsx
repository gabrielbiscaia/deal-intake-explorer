import type { ImportReport } from '../../types/deals';
import styles from './ImportResults.module.css';

type Props = {
  report: ImportReport;
};

export function ImportResults({ report }: Props) {
  const invalidCount = report.invalid.length;
  return (
    <div className={styles.results}>
      <div className={styles.summary}>
        <Stat label="Imported" value={report.imported} tone="imported" />
        <Stat
          label="Skipped duplicates"
          value={report.skipped_duplicate}
          tone="skipped"
        />
        <Stat label="Invalid" value={invalidCount} tone="invalid" />
      </div>

      {invalidCount > 0 && (
        <section className={styles.invalidSection}>
          <h2>Invalid rows</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Tenant</th>
                  <th scope="col">Errors</th>
                </tr>
              </thead>
              <tbody>
                {report.invalid.map((row) => (
                  <tr key={`${row.index}-${row.tenant}`}>
                    <td className={styles.indexCell}>{row.index}</td>
                    <td className={styles.tenantCell}>
                      {row.tenant || <em>(unknown)</em>}
                    </td>
                    <td>
                      <div className={styles.badges}>
                        {row.errors.map((code) => (
                          <span key={code} className={styles.badge}>
                            {code}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

type StatProps = {
  label: string;
  value: number;
  tone: 'imported' | 'skipped' | 'invalid';
};

function Stat({ label, value, tone }: StatProps) {
  const toneClass =
    tone === 'imported'
      ? styles.statImported
      : tone === 'skipped'
        ? styles.statSkipped
        : styles.statInvalid;
  return (
    <div className={`${styles.stat} ${toneClass}`}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
    </div>
  );
}
