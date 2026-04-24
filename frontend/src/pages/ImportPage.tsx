import { useMemo, useState } from 'react';
import { importDeals } from '../api/deals';
import type { ImportReport } from '../types/deals';
import { Button } from '@/components/ui/button';
import { Spinner } from '../components/atoms';
import { ErrorBanner } from '../components/molecules';
import { ImportResults, JsonInput } from '../components/organisms';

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
    <section className="flex max-w-[960px] flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="m-0">Import deals</h1>
        <p className="m-0">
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
            <Button onClick={handleReset}>Import more</Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-card p-6">
          <JsonInput
            value={raw}
            onChange={(next) => setRaw(next)}
            parseError={parseErrorMessage}
            disabled={submitting}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleSubmit} disabled={!canSubmit}>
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
            <div className="flex items-center gap-3">
              {submitting && <Spinner label="Importing…" />}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
