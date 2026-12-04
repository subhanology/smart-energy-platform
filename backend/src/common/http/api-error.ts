/** Stable, machine-readable error codes. The frontend maps these to user-facing copy. */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export interface FieldIssue {
  field: string;
  message: string;
}

/** Shape of every error response the API returns. */
export interface ApiErrorBody {
  statusCode: number;
  code: ErrorCode;
  /** Always safe to show to an end user. For 5xx it is a fixed generic sentence. */
  message: string;
  details?: FieldIssue[];
  requestId?: string;
  timestamp: string;
}

export const GENERIC_SERVER_MESSAGE = 'Something went wrong on our side. Please try again in a moment.';

export function codeForStatus(status: number): ErrorCode {
  switch (status) {
    case 400: return 'BAD_REQUEST';
    case 401: return 'UNAUTHENTICATED';
    case 403: return 'FORBIDDEN';
    case 404: return 'NOT_FOUND';
    case 409: return 'CONFLICT';
    case 413: return 'PAYLOAD_TOO_LARGE';
    case 429: return 'RATE_LIMITED';
    default: return status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST';
  }
}
