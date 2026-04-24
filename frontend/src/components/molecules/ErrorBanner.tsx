import { CircleAlert, X } from 'lucide-react';
import { ApiError, NetworkError } from '@/api/client';
import { cn } from '@/lib/utils';

type Props = {
  error: unknown;
  onDismiss?: () => void;
  className?: string;
};

export function ErrorBanner({ error, onDismiss, className }: Props) {
  const { title, detail } = describeError(error);
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-md border px-4 py-3',
        'border-red-200 bg-red-50 text-red-900',
        'dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-100',
        className,
      )}
    >
      <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <strong className="block font-semibold">{title}</strong>
        {detail && <p className="mt-1 mb-0 text-sm break-words text-current">{detail}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="shrink-0 cursor-pointer rounded-sm p-0.5 text-current opacity-70 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          <X aria-hidden="true" className="size-4" />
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
