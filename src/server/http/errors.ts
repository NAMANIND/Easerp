/** Every error the API can return has one of these codes. Add new ones here, nowhere else. */
export const ERROR_CODES = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  MFA_REQUIRED: 401,
  MFA_INVALID: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  MODULE_DISABLED: 403,
  ORG_SUSPENDED: 403,
  READ_ONLY_SESSION: 403,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  // domain errors
  OVERPAY: 422,
  FUND_EXHAUSTED: 422,
  DUPLICATE_CHALLAN: 409,
  INVALID_STATE: 422,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.status = ERROR_CODES[code];
  }
}

// Small helpers so services read like sentences:  throw notFound("Organization")
export const notFound = (what: string) => new AppError("NOT_FOUND", `${what} not found`);
export const conflict = (message: string) => new AppError("CONFLICT", message);
export const forbidden = (message = "You do not have permission to do this") =>
  new AppError("FORBIDDEN", message);
export const invalidState = (message: string) => new AppError("INVALID_STATE", message);
