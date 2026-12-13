import { Injectable, computed, signal } from '@angular/core';
import { RequiredInfoResponse, UserProfile } from './auth';

export const DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS = 60;

/**
 * In-memory reactive session & onboarding/verification state.
 * Holds the authenticated user's profile, pending required-info checks (Handoff 2.3),
 * and transient post-signup verification state — strictly in memory.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthSessionState {
  private readonly _user = signal<UserProfile | null>(null);
  private readonly _requiredInfo = signal<RequiredInfoResponse | null>(null);
  private readonly _hardGateTriggeredFrom403 = signal<boolean>(false);

  // Fluxo pós-cadastro (deslogado -> /verify-email -> /login)
  private readonly _pendingSignupEmail = signal<string>('');
  private readonly _signupResendAvailableAt = signal<number | null>(null);

  // Banner pós-verificação na tela de login
  private readonly _verifiedLoginBanner = signal<boolean>(false);
  private readonly _verifiedLoginEmail = signal<string>('');

  readonly user = this._user.asReadonly();
  readonly requiredInfo = this._requiredInfo.asReadonly();
  readonly hardGateTriggeredFrom403 = this._hardGateTriggeredFrom403.asReadonly();
  readonly pendingSignupEmail = this._pendingSignupEmail.asReadonly();

  readonly hasPendingRequirements = computed(() => {
    const info = this._requiredInfo();
    return info !== null && !info.completed;
  });

  readonly needsEmailVerification = computed(() => {
    const info = this._requiredInfo();
    return (
      info !== null &&
      !info.completed &&
      info.pendingRequirements.includes('EMAIL_VERIFICATION')
    );
  });

  readonly pendingRequirementsCount = computed(() => {
    const info = this._requiredInfo();
    return info?.pendingRequirements.length ?? 0;
  });

  setUser(profile: UserProfile | null): void {
    this._user.set(profile);
  }

  setRequiredInfo(info: RequiredInfoResponse | null): void {
    this._requiredInfo.set(info);
    if (info?.completed) {
      this._hardGateTriggeredFrom403.set(false);
    }
  }

  markEmailVerified(): void {
    const currentUser = this._user();
    if (currentUser) {
      this._user.set({ ...currentUser, emailVerified: true });
    }

    const currentInfo = this._requiredInfo();
    const remaining = (currentInfo?.pendingRequirements ?? []).filter(
      (req) => req !== 'EMAIL_VERIFICATION'
    );

    this._requiredInfo.set({
      completed: remaining.length === 0,
      emailVerified: true,
      pendingRequirements: remaining,
    });
    this._hardGateTriggeredFrom403.set(false);
  }

  flagEmailVerificationRequiredFrom403(): void {
    const currentUser = this._user();
    if (currentUser && currentUser.emailVerified !== false) {
      this._user.set({ ...currentUser, emailVerified: false });
    }

    const existing = this._requiredInfo()?.pendingRequirements ?? [];
    const merged = existing.includes('EMAIL_VERIFICATION')
      ? existing
      : ['EMAIL_VERIFICATION', ...existing];

    this._requiredInfo.set({
      completed: false,
      emailVerified: false,
      pendingRequirements: merged,
    });
    this._hardGateTriggeredFrom403.set(true);
  }

  startPostSignupVerification(
    email: string,
    cooldownSeconds = DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS
  ): void {
    this._pendingSignupEmail.set(email.trim());
    this.startSignupResendCooldown(cooldownSeconds);
  }

  startSignupResendCooldown(seconds = DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS): void {
    const safeSeconds = Math.max(1, Math.ceil(seconds));
    this._signupResendAvailableAt.set(Date.now() + safeSeconds * 1000);
  }

  getRemainingSignupCooldownSeconds(now = Date.now()): number {
    const availableAt = this._signupResendAvailableAt();
    if (availableAt === null) {
      return 0;
    }
    const diffMs = availableAt - now;
    return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
  }

  markSignupVerifiedAndPrepareLogin(email: string): void {
    const trimmed = email.trim();
    this._pendingSignupEmail.set('');
    this._signupResendAvailableAt.set(null);
    this._verifiedLoginBanner.set(true);
    this._verifiedLoginEmail.set(trimmed);
  }

  consumeVerifiedLoginBanner(): { showBanner: boolean; email: string } {
    const showBanner = this._verifiedLoginBanner();
    const email = this._verifiedLoginEmail();
    this._verifiedLoginBanner.set(false);
    this._verifiedLoginEmail.set('');
    return { showBanner, email };
  }

  clearSignupVerification(): void {
    this._pendingSignupEmail.set('');
    this._signupResendAvailableAt.set(null);
  }

  clearSession(): void {
    this._user.set(null);
    this._requiredInfo.set(null);
    this._hardGateTriggeredFrom403.set(false);
  }
}
