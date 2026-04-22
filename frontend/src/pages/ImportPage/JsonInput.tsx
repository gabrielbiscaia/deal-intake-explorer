import { useId, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { Button } from '../../components/Button';
import styles from './JsonInput.module.css';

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
      // If file reading fails the textarea simply doesn't change.
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <label htmlFor={textareaId} className={styles.label}>
          Raw deal JSON
        </label>
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className={styles.fileInput}
            disabled={disabled}
            aria-hidden="true"
            tabIndex={-1}
          />
          <Button
            variant="secondary"
            onClick={handleFileClick}
            disabled={disabled}
          >
            Upload .json
          </Button>
        </div>
      </div>
      <textarea
        id={textareaId}
        className={`${styles.textarea} ${parseError ? styles.textareaInvalid : ''}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder='Paste a JSON array of deal objects, e.g. [ { "tenant": "Acme", "address": "..." } ]'
        spellCheck={false}
        disabled={disabled}
        aria-invalid={parseError ? true : undefined}
        aria-describedby={parseError ? `${textareaId}-error` : undefined}
      />
      {parseError ? (
        <div
          id={`${textareaId}-error`}
          className={styles.parseError}
          role="alert"
        >
          {parseError}
        </div>
      ) : (
        <div className={styles.hint}>
          Expected a JSON array. Fields can be messy — the server normalizes
          them.
        </div>
      )}
    </div>
  );
}
