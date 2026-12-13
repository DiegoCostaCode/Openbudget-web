import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { LucideAngularModule, ShieldCheck, Lock, LogOut, Clock } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { RequiredInfoModal } from './required-info-modal';
import { Auth } from '../../services/auth';
import { AuthSessionState } from '../../services/auth-session-state';

describe('RequiredInfoModal (legacy/unverified popup gate)', () => {
  let component: RequiredInfoModal;
  let fixture: ComponentFixture<RequiredInfoModal>;
  let authSpy: {
    resendEmailVerification: ReturnType<typeof vi.fn>;
    verifyEmail: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let sessionState: AuthSessionState;

  beforeEach(async () => {
    authSpy = {
      resendEmailVerification: vi.fn(() =>
        of({ message: 'Verification code has been sent to your email.' })
      ),
      verifyEmail: vi.fn(() => of({ message: 'Email verified successfully.' })),
      logout: vi.fn(() => of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [RequiredInfoModal],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ ShieldCheck, Lock, LogOut, Clock })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    sessionState = TestBed.inject(AuthSessionState);
    sessionState.setUser({ name: 'Diego', email: 'diego@openbudget.com', emailVerified: false });
    sessionState.setRequiredInfo({
      completed: false,
      emailVerified: false,
      pendingRequirements: ['EMAIL_VERIFICATION'],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('auto-dispatches resend without body on mount and unlocks immediately after OTP verification', () => {
    vi.useFakeTimers();

    fixture = TestBed.createComponent(RequiredInfoModal);
    component = fixture.componentInstance;
    const verifiedSpy = vi.fn();
    component.verified.subscribe(verifiedSpy);
    fixture.detectChanges();

    expect(authSpy.resendEmailVerification).toHaveBeenCalledWith();
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain('diego@openbudget.com');

    component.onCodeChange('482910');
    component.verify();
    fixture.detectChanges();

    expect(authSpy.verifyEmail).toHaveBeenCalledWith('482910');

    vi.advanceTimersByTime(700);

    expect(sessionState.hasPendingRequirements()).toBe(false);
    expect(sessionState.user()?.emailVerified).toBe(true);
    expect(verifiedSpy).toHaveBeenCalledTimes(1);
  });

  it('treats 429 cooldown on initial mount as non-fatal and displays OTP input with remaining timer', () => {
    authSpy.resendEmailVerification.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '38' }),
            error: { message: 'Please wait 38 seconds.' },
          })
      )
    );

    fixture = TestBed.createComponent(RequiredInfoModal);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Código de 6 dígitos');
    expect(text).toContain('00:38');
  });

  it('shows retry state on 503 during initial dispatch', () => {
    authSpy.resendEmailVerification.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { message: 'Brevo unavailable' },
          })
      )
    );

    fixture = TestBed.createComponent(RequiredInfoModal);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Tentar enviar novamente');
  });

  it('handles 400 invalid code and blocks ESC cancel without closing', () => {
    authSpy.verifyEmail.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { message: 'Invalid or expired verification code' },
          })
      )
    );

    fixture = TestBed.createComponent(RequiredInfoModal);
    component = fixture.componentInstance;
    fixture.detectChanges();

    const cancelEvent = new Event('cancel', { cancelable: true });
    component.onNativeCancel(cancelEvent);
    fixture.detectChanges();

    expect(cancelEvent.defaultPrevented).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'Etapa obrigatória — confirme abaixo ou saia da conta.'
    );

    component.onCodeChange('000000');
    component.verify();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'limite de 5 tentativas'
    );
  });

  it('calls real POST /auth/logout/, clears session and navigates to /login on logout button', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(RequiredInfoModal);
    component = fixture.componentInstance;
    fixture.detectChanges();

    component.logout();

    expect(authSpy.logout).toHaveBeenCalledTimes(1);
    expect(sessionState.user()).toBeNull();
    expect(sessionState.hasPendingRequirements()).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
