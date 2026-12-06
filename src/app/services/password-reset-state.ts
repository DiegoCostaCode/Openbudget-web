import { Injectable, signal } from '@angular/core';

export const DEFAULT_RESEND_COOLDOWN_SECONDS = 60;

/**
 * In-memory state for the 3-step password recovery flow.
 * Security rule (Handoff 2.2): `resetToken` MUST remain strictly in memory
 * and NEVER be persisted to localStorage or sessionStorage.
 */
@Injectable({
  providedIn: 'root',
})
export class PasswordResetState {
  readonly email = signal<string>('');
  readonly emailPrefilledFromLogin = signal<boolean>(false);

  private readonly _resetToken = signal<string | null>(null);
  private readonly _tokenExpiresAt = signal<number | null>(null);
  private readonly _resendAvailableAt = signal<number | null>(null);

  readonly resetToken = this._resetToken.asReadonly();
  readonly tokenExpiresAt = this._tokenExpiresAt.asReadonly();
  readonly resendAvailableAt = this._resendAvailableAt.asReadonly();

  prefillEmailFromLogin(rawEmail: string): void {
    const trimmed = rawEmail.trim();
    if (trimmed) {
      this.email.set(trimmed);
      this.emailPrefilledFromLogin.set(true);
    } else {
      this.emailPrefilledFromLogin.set(false);
    }
  }

  setEmail(rawEmail: string): void {
    this.email.set(rawEmail.trim());
    this.emailPrefilledFromLogin.set(false);
  }

  startResendCooldown(seconds = DEFAULT_RESEND_COOLDOWN_SECONDS): void {
    const safeSeconds = Math.max(1, Math.ceil(seconds));
    this._resendAvailableAt.set(Date.now() + safeSeconds * 1000);
  }

  getRemainingCooldownSeconds(now = Date.now()): number {
    const availableAt = this._resendAvailableAt();
    if (availableAt === null) {
      return 0;
    }
    const diffMs = availableAt - now;
    return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
  }

  setResetToken(token: string, expiresInSeconds?: number | null): void {
    const parsed = Number(expiresInSeconds);
    const safeExpiry = Number.isFinite(parsed) && parsed > 0 ? Math.ceil(parsed) : 600;
    this._resetToken.set(token);
    this._tokenExpiresAt.set(Date.now() + safeExpiry * 1000);
  }

  hasValidResetToken(now = Date.now()): boolean {
    const token = this._resetToken();
    const expiresAt = this._tokenExpiresAt();
    if (!token || !expiresAt) {
      return false;
    }
    return now < expiresAt;
  }

  clearResetToken(): void {
    this._resetToken.set(null);
    this._tokenExpiresAt.set(null);
  }

  clearAll(): void {
    this.email.set('');
    this.emailPrefilledFromLogin.set(false);
    this.clearResetToken();
    this._resendAvailableAt.set(null);
  }
}
