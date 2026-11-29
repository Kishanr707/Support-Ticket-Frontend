export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(status: number, message: string, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

interface FastApiValidationItem {
  loc?: Array<string | number>;
  msg?: string;
  type?: string;
}

const RAW_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

let inMemoryToken: string | null = null;
let onUnauthorizedCallback: ((message: string) => void) | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function registerUnauthorizedHandler(
  handler: ((message: string) => void) | null
): void {
  onUnauthorizedCallback = handler;
}

export function isApiBaseConfigured(): boolean {
  return API_BASE_URL.length > 0;
}

function parseErrorDetail(detail: unknown, fallbackStatus: number): string {
  if (typeof detail === 'string' && detail.trim().length > 0) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const val = item as FastApiValidationItem;
          const field =
            Array.isArray(val.loc) && val.loc.length > 0
              ? String(val.loc[val.loc.length - 1])
              : null;
          if (val.msg) {
            return field && field !== 'body' ? `${field}: ${val.msg}` : val.msg;
          }
        }
        return null;
      })
      .filter((m): m is string => Boolean(m));

    if (messages.length > 0) {
      return messages.join(' · ');
    }
  }
  if (fallbackStatus === 403) {
    return "You don't have permission to perform this action.";
  }
  if (fallbackStatus === 404) {
    return 'The requested resource was not found.';
  }
  if (fallbackStatus === 409) {
    return 'Someone else changed this ticket. Reloading the latest version.';
  }
  return `Request failed with status ${fallbackStatus}.`;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: BodyInit | Record<string, unknown> | null;
  headers?: Record<string, string>;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, headers = {}, auth = true, signal } = options;

  const requestHeaders = new Headers(headers);

  if (auth) {
    if (!inMemoryToken) {
      onUnauthorizedCallback?.('Your session expired. Please sign in again.');
      throw new ApiError(401, 'Your session expired. Please sign in again.');
    }
    requestHeaders.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  let preparedBody: BodyInit | undefined;
  if (body instanceof URLSearchParams || typeof body === 'string' || body instanceof FormData) {
    preparedBody = body;
  } else if (body !== undefined && body !== null) {
    if (!requestHeaders.has('Content-Type')) {
      requestHeaders.set('Content-Type', 'application/json');
    }
    preparedBody = JSON.stringify(body);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: preparedBody,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const hint = API_BASE_URL
      ? `Unable to reach the backend at ${API_BASE_URL}.`
      : 'Unable to reach the backend. Check that VITE_API_URL is configured and the server is running.';
    throw new ApiError(0, `${hint} Check your connection and try again.`);
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');

  let parsedPayload: unknown = null;
  if (response.status !== 204) {
    try {
      parsedPayload = isJson ? await response.json() : await response.text();
    } catch {
      parsedPayload = null;
    }
  }

  if (!response.ok) {
    const rawDetail =
      parsedPayload && typeof parsedPayload === 'object' && 'detail' in parsedPayload
        ? (parsedPayload as { detail: unknown }).detail
        : parsedPayload;

    if (response.status === 401 && auth) {
      inMemoryToken = null;
      const msg = 'Your session expired. Please sign in again.';
      onUnauthorizedCallback?.(msg);
      throw new ApiError(401, msg, rawDetail);
    }

    const message = parseErrorDetail(rawDetail, response.status);
    throw new ApiError(response.status, message, rawDetail);
  }

  if (!isJson && typeof parsedPayload === 'string' && parsedPayload.trim().startsWith('<!')) {
    throw new ApiError(
      0,
      'Received HTML instead of JSON from the API. Verify VITE_API_URL points to the FastAPI backend.'
    );
  }

  return parsedPayload as T;
}
