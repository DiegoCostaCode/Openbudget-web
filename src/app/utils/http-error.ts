import { HttpErrorResponse } from '@angular/common/http';

export interface BackendErrorResponse {
  status?: number;
  error?: string;
  message?: string;
  timestamp?: string;
  path?: string;
}

/**
 * Extracts the server error message from an Angular HttpErrorResponse.
 */
export function getBackendErrorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as BackendErrorResponse | string | null | undefined;
    if (body && typeof body === 'object' && typeof body.message === 'string') {
      return body.message;
    }
    if (typeof body === 'string') {
      return body;
    }
    return err.message ?? '';
  }

  if (err && typeof err === 'object') {
    const maybe = err as { error?: { message?: unknown }; message?: unknown };
    if (maybe.error && typeof maybe.error.message === 'string') {
      return maybe.error.message;
    }
    if (typeof maybe.message === 'string') {
      return maybe.message;
    }
  }

  return '';
}

/**
 * Extracts retry-after seconds from a 429 HttpErrorResponse.
 * Priority:
 *  1) `Retry-After` header (numeric seconds)
 *  2) Seconds mentioned inside `err.error?.message` (e.g. "Try again in 45 seconds.")
 *  3) Provided fallback default
 */
export function extractRetryAfterSeconds(err: unknown, fallbackSeconds = 60): number {
  if (err instanceof HttpErrorResponse || (err && typeof err === 'object' && 'headers' in err)) {
    const headers = (err as HttpErrorResponse).headers;
    const rawHeader = headers?.get?.('Retry-After') ?? headers?.get?.('retry-after');
    if (rawHeader !== null && rawHeader !== undefined && rawHeader.trim() !== '') {
      const parsed = Number(rawHeader);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.ceil(parsed);
      }
    }
  }

  const message = getBackendErrorMessage(err);
  if (message) {
    const match = message.match(/(\d+)\s*(?:seconds?|segundos?|secs?|s\b)/i);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        return Math.ceil(parsed);
      }
    }
  }

  return Math.max(1, Math.ceil(fallbackSeconds));
}

/**
 * Formats seconds as tabular MM:SS (e.g., 60 -> "01:00", 45 -> "00:45").
 */
export function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats seconds into natural Brazilian Portuguese duration (e.g., "14 min 30 s" or "45 segundos").
 */
export function formatWaitDurationHuman(totalSeconds: number): string {
  const safe = Math.max(1, Math.ceil(totalSeconds));
  if (safe < 60) {
    return safe === 1 ? '1 segundo' : `${safe} segundos`;
  }
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  if (seconds === 0) {
    return minutes === 1 ? '1 minuto' : `${minutes} minutos`;
  }
  return `${minutes} min ${seconds} s`;
}

export function isLoginLockoutError(err: unknown): boolean {
  const status = (err as { status?: number } | null | undefined)?.status;
  if (status !== 429) {
    return false;
  }
  const message = getBackendErrorMessage(err);
  return /failed login attempts|locked|bloquead/i.test(message);
}

export function isInvalidOrExpiredResetCodeError(err: unknown): boolean {
  const message = getBackendErrorMessage(err);
  return /invalid or expired reset code/i.test(message);
}

export function isInvalidOrExpiredResetTokenError(err: unknown): boolean {
  const message = getBackendErrorMessage(err);
  return /invalid or expired reset token/i.test(message);
}

export function isPasswordSecurityRequirementsError(err: unknown): boolean {
  const message = getBackendErrorMessage(err);
  return /password does not meet security requirements/i.test(message);
}

export function isInvalidOrExpiredVerificationCodeError(err: unknown): boolean {
  const message = getBackendErrorMessage(err);
  return /invalid or expired verification code/i.test(message);
}

export function isEmailVerificationRequiredError(err: unknown): boolean {
  const status = (err as { status?: number } | null | undefined)?.status;
  if (status !== 403) {
    return false;
  }
  const message = getBackendErrorMessage(err);
  return /email verification is required/i.test(message);
}
