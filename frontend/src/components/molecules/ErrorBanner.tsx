import { ApiError, NetworkError } from '../../api/client';
import styles from './ErrorBanner.module.css';

type Props = {
  error: unknown;
  onDismiss?: () => void;
};

export function ErrorBanner({ error, onDismiss }: Props) {
  const { title, detail } = describeError(error);
  return (
    <div className={styles.banner} role="alert">
      <div className={styles.body}>
        <strong className={styles.title}>{title}</strong>
        {detail && <p className={styles.detail}>{detail}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          className={styles.dismiss}
          onClick={onDismiss}
          aria-label="Dismiss error"
        >
          ×
        </button>
      )}
    </div>
  );
}

function describeError(error: unknown): { title: string; detail?: string } {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        title: 'Unauthorized (401)',
        detail: 'API key missing or invalid — set VITE_API_KEY in frontend env.',
      };
    }
    return { title: `Request failed (${error.status})`, detail: error.message };
  }
  if (error instanceof NetworkError) {
    return { title: 'Network error', detail: error.message };
  }
  if (error instanceof Error) {
    return { title: 'Something went wrong', detail: error.message };
  }
  return { title: 'Something went wrong', detail: String(error) };
}
