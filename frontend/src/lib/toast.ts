import { toast } from 'sonner'
import { ApiError, NetworkError } from '@/api/client'

/**
 * Toast for client-side validation failures — "the user tried to do something
 * the form/UI doesn't allow." Surfaces as a transient red toast and never
 * persists in page state.
 */
export function toastValidationError(message: string, description?: string) {
  toast.error(message, { description })
}

/**
 * Toast for unexpected runtime/network failures. Use this when an action
 * (submit, fetch on user click) fails and the page-level ErrorBanner is not
 * the right surface — e.g. one-off background sync, or a complementary
 * notification alongside a banner.
 */
export function toastNetworkError(error: unknown) {
  const { title, detail } = describeApiError(error)
  toast.error(title, { description: detail })
}

function describeApiError(error: unknown): { title: string; detail?: string } {
  if (error instanceof ApiError) {
    return {
      title: `Request failed (${error.status})`,
      detail: error.message,
    }
  }
  if (error instanceof NetworkError) {
    return { title: 'Network error', detail: error.message }
  }
  if (error instanceof Error) {
    return { title: 'Something went wrong', detail: error.message }
  }
  return { title: 'Something went wrong', detail: String(error) }
}
