import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { LucideAngularModule, MailCheck, AlertCircle, Info, Clock } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ForgotPassword } from './forgot-password';
import { Auth } from '../../services/auth';
import { PasswordResetState } from '../../services/password-reset-state';

describe('ForgotPassword', () => {
  let component: ForgotPassword;
  let fixture: ComponentFixture<ForgotPassword>;
  let authSpy: { forgotPassword: ReturnType<typeof vi.fn> };
  let router: Router;
  let resetState: PasswordResetState;

  beforeEach(async () => {
    authSpy = {
      forgotPassword: vi.fn(() =>
        of({ message: 'If the email is registered, a verification code has been sent.' })
      ),
    };

    await TestBed.configureTestingModule({
      imports: [ForgotPassword],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ MailCheck, AlertCircle, Info, Clock })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    resetState = TestBed.inject(PasswordResetState);
    resetState.prefillEmailFromLogin('diego@openbudget.com');

    fixture = TestBed.createComponent(ForgotPassword);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('pre-fills email transferred from login screen', () => {
    expect(component.form.value.email).toBe('diego@openbudget.com');
    expect(component.prefilledFromLogin()).toBe(true);
  });

  it('advances to neutral success state and starts 60s cooldown on 200 OK', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.submit();
    fixture.detectChanges();

    expect(authSpy.forgotPassword).toHaveBeenCalledWith('diego@openbudget.com');
    expect(component.view()).toBe('sent-success');
    expect(resetState.getRemainingCooldownSeconds()).toBeGreaterThan(55);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Se o e-mail');
    expect(text).toContain('diego@openbudget.com');

    component.goToVerifyCode();
    expect(navSpy).toHaveBeenCalledWith(['/reset-password/verify']);
  });

  it('shows friendly error view on 503 Service Unavailable and preserves email on retry', () => {
    authSpy.forgotPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 503,
            error: { status: 503, message: 'Email provider unavailable' },
          })
      )
    );

    component.submit();
    fixture.detectChanges();

    expect(component.view()).toBe('sent-error');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('temporariamente indisponível');

    component.retryFromError();
    fixture.detectChanges();
    expect(component.view()).toBe('form');
    expect(component.form.value.email).toBe('diego@openbudget.com');
  });

  it('handles 429 Too Many Requests with Retry-After countdown', () => {
    authSpy.forgotPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '45' }),
            error: {
              status: 429,
              message: 'Please wait 45 seconds before requesting a new reset code.',
            },
          })
      )
    );

    component.submit();
    fixture.detectChanges();

    expect(component.view()).toBe('form');
    expect(component.isCooldownActive()).toBe(true);
    expect(component.cooldownRemainingSeconds()).toBe(45);
    expect(component.formattedCooldown()).toBe('00:45');
  });

  it('handles 400 Bad Request keeping user on email form with error message', () => {
    authSpy.forgotPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { status: 400, message: 'Invalid email' },
          })
      )
    );

    component.submit();
    fixture.detectChanges();

    expect(component.view()).toBe('form');
    expect(component.formErrorMessage()).toContain('e-mail válido');
  });
});
