import { useId, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Props = {
  value: string;
  onChange: (value: string) => void;
  parseError: string | null;
  disabled?: boolean;
};

export function JsonInput({ value, onChange, parseError, disabled }: Props) {
  const textareaId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleFileClick() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset the input so selecting the same file twice re-triggers onChange.
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      onChange(text);
    } catch {
      // File-read failure is silent — the textarea simply stays unchanged.
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Label htmlFor={textareaId} className="text-base font-semibold text-foreground">
          Raw deal JSON
        </Label>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            disabled={disabled}
            aria-hidden="true"
            tabIndex={-1}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleFileClick}
            disabled={disabled}
          >
            <Upload aria-hidden="true" />
            Upload .json
          </Button>
        </div>
      </div>
      <Textarea
        id={textareaId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder='Paste a JSON array of deal objects, e.g. [ { "tenant": "Acme", "address": "..." } ]'
        spellCheck={false}
        disabled={disabled}
        aria-invalid={parseError ? true : undefined}
        aria-describedby={parseError ? `${textareaId}-error` : undefined}
        className="min-h-[320px] resize-y font-mono text-sm leading-relaxed"
      />
      {parseError ? (
        <div
          id={`${textareaId}-error`}
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-100"
        >
          {parseError}
        </div>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">
          Expected a JSON array. Fields can be messy — the server normalizes them.
        </p>
      )}
    </div>
  );
}
