import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import {
  extractRetryAfterSeconds,
  formatCountdownMmSs,
  formatWaitDurationHuman,
  isInvalidOrExpiredResetCodeError,
  isInvalidOrExpiredResetTokenError,
  isLoginLockoutError,
  isPasswordSecurityRequirementsError,
} from './http-error';

describe('http-error utilities', () => {
  it('prefers Retry-After header over error message and fallback', () => {
    const err = new HttpErrorResponse({
      status: 429,
      headers: new HttpHeaders({ 'Retry-After': '42' }),
      error: { message: 'Try again in 90 seconds.' },
    });

    expect(extractRetryAfterSeconds(err, 60)).toBe(42);
  });

  it('falls back to parsing seconds from err.error.message when Retry-After header is absent', () => {
    const err = new HttpErrorResponse({
      status: 429,
      error: { message: 'Please wait 45 seconds before requesting a new reset code.' },
    });

    expect(extractRetryAfterSeconds(err, 60)).toBe(45);
  });

  it('uses fallback default when neither Retry-After header nor message contains seconds', () => {
    const err = new HttpErrorResponse({
      status: 429,
      error: { message: 'Too Many Requests' },
    });

    expect(extractRetryAfterSeconds(err, 60)).toBe(60);
  });

  it('formats countdowns in MM:SS and human durations in pt-BR', () => {
    expect(formatCountdownMmSs(60)).toBe('01:00');
    expect(formatCountdownMmSs(5)).toBe('00:05');
    expect(formatCountdownMmSs(899)).toBe('14:59');

    expect(formatWaitDurationHuman(1)).toBe('1 segundo');
    expect(formatWaitDurationHuman(45)).toBe('45 segundos');
    expect(formatWaitDurationHuman(60)).toBe('1 minuto');
    expect(formatWaitDurationHuman(120)).toBe('2 minutos');
    expect(formatWaitDurationHuman(95)).toBe('1 min 35 s');
  });

  it('detects backend security and reset error categories accurately', () => {
    const lockoutErr = new HttpErrorResponse({
      status: 429,
      error: { message: 'Too many failed login attempts. Try again in 900 seconds.' },
    });
    const genericRateLimitErr = new HttpErrorResponse({
      status: 429,
      error: { message: 'Too many requests. Try again in 30 seconds.' },
    });
    const invalidCodeErr = new HttpErrorResponse({
      status: 400,
      error: { message: 'Invalid or expired reset code' },
    });
    const invalidTokenErr = new HttpErrorResponse({
      status: 400,
      error: { message: 'Invalid or expired reset token' },
    });
    const reusedPasswordErr = new HttpErrorResponse({
      status: 400,
      error: { message: 'Password does not meet security requirements' },
    });

    expect(isLoginLockoutError(lockoutErr)).toBe(true);
    expect(isLoginLockoutError(genericRateLimitErr)).toBe(false);
    expect(isInvalidOrExpiredResetCodeError(invalidCodeErr)).toBe(true);
    expect(isInvalidOrExpiredResetTokenError(invalidTokenErr)).toBe(true);
    expect(isPasswordSecurityRequirementsError(reusedPasswordErr)).toBe(true);
  });
});
