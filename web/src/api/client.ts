export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** A failed API call: HTTP status, the server's error code (body `{ error }`) and Retry-After in seconds. */
export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfter: number;
  constructor(status: number, code?: string, retryAfter = 0) {
    super(code ? `HTTP ${status} ${code}` : `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/** No request waits forever: a hung server ends as a network error (the start-up Retry screen, a save retry). */
export const REQUEST_TIMEOUT_MS = 30000;
export const timeoutSignal = (ms = REQUEST_TIMEOUT_MS) => AbortSignal.timeout(ms);

let onUnauthorized: () => void = () => {};
/** What happens when the session is gone (any 401): set by the app to show the sign-in screen. */
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn;
}

/** Throws ApiError for a non-2xx reply. Network failures reject with the fetch error itself. */
export async function toError(r: Response): Promise<ApiError> {
  let code: string | undefined;
  try {
    const j = await r.json();
    if (j && typeof j.error === 'string') code = j.error;
  } catch {
    /* no JSON body */
  }
  return new ApiError(r.status, code, Number(r.headers.get('retry-after')) || 0);
}

/** JSON API call. A string body is sent as-is (already JSON); anything else is serialised. */
export async function api<T>(method: Method, url: string, body?: unknown, opts: { keepalive?: boolean; timeoutMs?: number } = {}): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : {},
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    keepalive: !!opts.keepalive,
    signal: timeoutSignal(opts.timeoutMs),
  });
  if (r.status === 401) {
    onUnauthorized();
    throw await toError(r);
  }
  if (!r.ok) throw await toError(r);
  return (await r.json()) as T;
}
