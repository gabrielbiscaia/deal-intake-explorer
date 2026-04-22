import { useMemo, useState } from 'react';
import { importDeals } from '../api/deals';
import type { ImportReport } from '../types/deals';
import { Button } from '../components/Button';
import { Spinner } from '../components/Spinner';
import { ErrorBanner } from '../components/ErrorBanner';
import { JsonInput } from './ImportPage/JsonInput';
import { ImportResults } from './ImportPage/ImportResults';
import styles from './ImportPage/ImportPage.module.css';

type ParseState =
  | { kind: 'empty' }
  | { kind: 'valid'; value: unknown[] }
  | { kind: 'invalid'; message: string };

function parseRaw(raw: string): ParseState {
  const trimmed = raw.trim();
  if (trimmed === '') return { kind: 'empty' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON';
    return { kind: 'invalid', message: `Invalid JSON: ${message}` };
  }
  if (!Array.isArray(parsed)) {
    return {
      kind: 'invalid',
      message: 'Expected a JSON array of deal objects.',
    };
  }
  return { kind: 'valid', value: parsed };
}

export function ImportPage() {
  const [raw, setRaw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<unknown>(null);

  const parseState = useMemo(() => parseRaw(raw), [raw]);

  // Only surface a parse error once the user has typed something.
  const parseErrorMessage =
    parseState.kind === 'invalid' ? parseState.message : null;

  const canSubmit = parseState.kind === 'valid' && !submitting;

  async function handleSubmit() {
    if (parseState.kind !== 'valid') return;
    setSubmitting(true);
    setError(null);
    setReport(null);
    try {
      const result = await importDeals(parseState.value);
      setReport(result);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setRaw('');
    setReport(null);
    setError(null);
  }

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <h1>Import deals</h1>
        <p>
          Paste a raw JSON array of deal objects or upload a <code>.json</code>{' '}
          file. The server normalizes fields and returns a per-row report.
        </p>
      </header>

      {error != null && (
        <ErrorBanner error={error} onDismiss={() => setError(null)} />
      )}

      {report ? (
        <>
          <ImportResults report={report} />
          <div>
            <Button variant="primary" onClick={handleReset}>
              Import more
            </Button>
          </div>
        </>
      ) : (
        <div className={styles.card}>
          <JsonInput
            value={raw}
            onChange={(next) => setRaw(next)}
            parseError={parseErrorMessage}
            disabled={submitting}
          />
          <div className={styles.actions}>
            <div className={styles.actionsLeft}>
              <Button
                variant="primary"
                onClick={handleSubmit}
                disabled={!canSubmit}
              >
                Import deals
              </Button>
              {raw !== '' && (
                <Button
                  variant="ghost"
                  onClick={handleReset}
                  disabled={submitting}
                >
                  Clear
                </Button>
              )}
            </div>
            <div className={styles.actionsRight}>
              {submitting && <Spinner label="Importing…" />}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
