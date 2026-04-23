const baseUrl = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'
).replace(/\/$/, '');

const apiKey = import.meta.env.VITE_API_KEY ?? '';

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export class NetworkError extends Error {
  override cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'NetworkError';
    this.cause = cause;
  }
}

export type QueryValue = string | number | boolean | undefined | null;

export function buildQuery(params: Record<string, QueryValue>): string {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== '',
  );
  if (entries.length === 0) return '';
  const search = new URLSearchParams();
  for (const [k, v] of entries) {
    search.append(k, String(v));
  }
  return `?${search.toString()}`;
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(apiKey ? { 'X-API-Key': apiKey } : {}),
        ...init?.headers,
      },
    });
  } catch (err) {
    throw new NetworkError(
      `Unable to reach the API at ${baseUrl}${path}. Is the backend running?`,
      err,
    );
  }

  let text: string;
  try {
    text = await response.text();
  } catch (err) {
    // Body stream errors mid-read (connection reset, encoding failure) —
    // surface as a NetworkError so the UI banner can say something useful.
    throw new NetworkError(
      `Failed to read response body from ${baseUrl}${path}.`,
      err,
    );
  }
  const body: unknown = text ? safeJson(text) : null;

  if (!response.ok) {
    const message = extractErrorMessage(body) ?? response.statusText;
    throw new ApiError(response.status, message, body);
  }

  return body as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function extractErrorMessage(body: unknown): string | null {
  if (body && typeof body === 'object') {
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((d) =>
          typeof d === 'object' && d && 'msg' in d
            ? String((d as { msg: unknown }).msg)
            : JSON.stringify(d),
        )
        .join('; ');
    }
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return null;
}
