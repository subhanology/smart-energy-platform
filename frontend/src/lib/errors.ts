/**
 * Error abstraction. Nothing that reaches the UI is ever a raw server string, a stack trace,
 * an HTTP status text or an exception message: everything is funnelled through ApiError, whose
 * `message` is guaranteed to be safe to display.
 */

export type FieldErrors = Record<string, string>;

export interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  fieldErrors?: FieldErrors;
  requestId?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: FieldErrors;
  readonly requestId?: string;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.fieldErrors = init.fieldErrors ?? {};
    this.requestId = init.requestId;
  }
}

export const MESSAGES = {
  network: 'We could not reach the server. Check your internet connection and try again.',
  server: 'Something went wrong on our side. Please try again in a moment.',
  unauthenticated: 'Your session has expired. Please sign in again.',
  forbidden: 'You do not have permission to do that.',
  notFound: 'We could not find what you were looking for.',
  tooMany: 'Too many attempts. Please wait a moment and try again.',
  badRequest: 'That request could not be processed. Please check your input and try again.',
  unknown: 'Something unexpected happened. Please try again.',
} as const;

function fallbackFor(status: number): { code: string; message: string } {
  if (status >= 500) return { code: 'INTERNAL_ERROR', message: MESSAGES.server };
  switch (status) {
    case 401: return { code: 'UNAUTHENTICATED', message: MESSAGES.unauthenticated };
    case 403: return { code: 'FORBIDDEN', message: MESSAGES.forbidden };
    case 404: return { code: 'NOT_FOUND', message: MESSAGES.notFound };
    case 429: return { code: 'RATE_LIMITED', message: MESSAGES.tooMany };
    default: return { code: 'BAD_REQUEST', message: MESSAGES.badRequest };
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/**
 * Builds an ApiError from an HTTP failure. The backend's error envelope carries a user-safe
 * `message` for 4xx responses, so we use it; for 5xx, or anything that is not that envelope
 * (HTML error pages, proxies, unexpected JSON) we ignore the body entirely and use fixed copy.
 */
export function apiErrorFromResponse(status: number, body: unknown): ApiError {
  const fallback = fallbackFor(status);
  const requestId = isRecord(body) && typeof body.requestId === 'string' ? body.requestId : undefined;
  if (status >= 500 || !isRecord(body) || typeof body.message !== 'string' || typeof body.code !== 'string') {
    return new ApiError({ status, ...fallback, requestId });
  }

  const fieldErrors: FieldErrors = {};
  if (Array.isArray(body.details)) {
    for (const d of body.details) {
      if (isRecord(d) && typeof d.field === 'string' && typeof d.message === 'string' && !(d.field in fieldErrors)) {
        fieldErrors[d.field] = d.message.slice(0, 300);
      }
    }
  }
  return new ApiError({ status, code: body.code, message: body.message.slice(0, 300), fieldErrors, requestId });
}

export function networkError(): ApiError {
  return new ApiError({ status: 0, code: 'NETWORK_ERROR', message: MESSAGES.network });
}

/** Coerces anything thrown into an ApiError, so UI code never has to guess. */
export function asApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  return new ApiError({ status: 0, code: 'UNKNOWN', message: MESSAGES.unknown });
}

/** The only function UI code should use to turn a failure into text. */
export function getErrorMessage(err: unknown): string {
  return asApiError(err).message;
}
