import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { LucideAngularModule, Clock } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { VerifyEmail } from './verify-email';
import { Auth } from '../../services/auth';
import { AuthSessionState } from '../../services/auth-session-state';

describe('VerifyEmail (post-signup OTP)', () => {
  let component: VerifyEmail;
  let fixture: ComponentFixture<VerifyEmail>;
  let authSpy: {
    verifyEmail: ReturnType<typeof vi.fn>;
    resendEmailVerification: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let sessionState: AuthSessionState;

  beforeEach(async () => {
    authSpy = {
      verifyEmail: vi.fn(() => of({ message: 'Email verified successfully.' })),
      resendEmailVerification: vi.fn(() =>
        of({ message: 'If the email is registered and unverified, a verification code has been sent.' })
      ),
    };

    await TestBed.configureTestingModule({
      imports: [VerifyEmail],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ Clock })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    sessionState = TestBed.inject(AuthSessionState);
    sessionState.startPostSignupVerification('novo@openbudget.com', 60);

    fixture = TestBed.createComponent(VerifyEmail);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows registered email with active 60s cooldown and verifies OTP to navigate to /login with banner', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(component.email()).toBe('novo@openbudget.com');
    expect(component.isResendLocked()).toBe(true);

    component.onCodeChange('482910');
    component.verify();

    expect(authSpy.verifyEmail).toHaveBeenCalledWith('482910', 'novo@openbudget.com');
    expect(navSpy).toHaveBeenCalledWith(['/login']);

    const banner = sessionState.consumeVerifiedLoginBanner();
    expect(banner.showBanner).toBe(true);
    expect(banner.email).toBe('novo@openbudget.com');
  });

  it('redirects to /login if accessed without pending signup email', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    sessionState.clearSignupVerification();

    const emptyFixture = TestBed.createComponent(VerifyEmail);
    emptyFixture.detectChanges();

    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('handles 400 invalid/expired verification code error', () => {
    authSpy.verifyEmail.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'Invalid or expired verification code' },
          })
      )
    );

    component.onCodeChange('000000');
    component.verify();
    fixture.detectChanges();

    expect(component.hasInvalidCode()).toBe(true);
    expect(component.errorMessage()).toContain('limite de 5 tentativas');
  });

  it('handles 429 rate limit on verify with Retry-After header', () => {
    authSpy.verifyEmail.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '45' }),
            error: { message: 'Too many requests' },
          })
      )
    );

    component.onCodeChange('482910');
    component.verify();
    fixture.detectChanges();

    expect(component.isVerifyRateLimited()).toBe(true);
    expect(component.verifyRateLimitSeconds()).toBe(45);
  });

  it('handles 503 on resend with friendly error message', () => {
    authSpy.resendEmailVerification.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { message: 'Mail provider unavailable' },
          })
      )
    );

    component.resendRemainingSeconds.set(0);
    component.resendCode();
    fixture.detectChanges();

    expect(authSpy.resendEmailVerification).toHaveBeenCalledWith('novo@openbudget.com');
    expect(component.errorMessage()).toContain('temporariamente indisponível');
  });
});
