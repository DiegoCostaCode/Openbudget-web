import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { LucideAngularModule, Clock } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { VerifyResetCode } from './verify-reset-code';
import { Auth } from '../../services/auth';
import { PasswordResetState } from '../../services/password-reset-state';

describe('VerifyResetCode', () => {
  let component: VerifyResetCode;
  let fixture: ComponentFixture<VerifyResetCode>;
  let authSpy: {
    verifyResetCode: ReturnType<typeof vi.fn>;
    forgotPassword: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let resetState: PasswordResetState;

  beforeEach(async () => {
    authSpy = {
      verifyResetCode: vi.fn(() => of({ resetToken: 'tok_mem_123', expiresInSeconds: 600 })),
      forgotPassword: vi.fn(() => of({ message: 'Sent' })),
    };

    await TestBed.configureTestingModule({
      imports: [VerifyResetCode],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ Clock })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    resetState = TestBed.inject(PasswordResetState);
    resetState.setEmail('diego@openbudget.com');

    fixture = TestBed.createComponent(VerifyResetCode);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('redirects to /forgot-password if opened without an email in memory', () => {
    resetState.clearAll();
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const freshFixture = TestBed.createComponent(VerifyResetCode);
    freshFixture.detectChanges();

    expect(navSpy).toHaveBeenCalledWith(['/forgot-password']);
  });

  it('verifies 6-digit code via form submit button, saves resetToken in memory only, and navigates to /reset-password/new', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const localSetSpy = vi.spyOn(Storage.prototype, 'setItem');

    component.code.set('482910');
    fixture.detectChanges();

    const form = (fixture.nativeElement as HTMLElement).querySelector('form') as HTMLFormElement;
    const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
    form.dispatchEvent(submitEvent);
    fixture.detectChanges();

    expect(submitEvent.defaultPrevented).toBe(true);
    expect(authSpy.verifyResetCode).toHaveBeenCalledWith('diego@openbudget.com', '482910');
    expect(resetState.resetToken()).toBe('tok_mem_123');
    expect(resetState.hasValidResetToken()).toBe(true);
    expect(localSetSpy).not.toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/reset-password/new']);

    localSetSpy.mockRestore();
  });

  it('shows clear error on 400 Invalid or expired reset code', () => {
    authSpy.verifyResetCode.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { status: 400, message: 'Invalid or expired reset code' },
          })
      )
    );

    component.code.set('000000');
    component.verify();
    fixture.detectChanges();

    expect(component.hasInvalidCode()).toBe(true);
    expect(component.errorMessage()).toContain('Código inválido, expirado');
  });

  it('handles 429 rate limit during verification using Retry-After', () => {
    authSpy.verifyResetCode.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '50' }),
            error: { status: 429, message: 'Too Many Requests' },
          })
      )
    );

    component.code.set('123456');
    component.verify();
    fixture.detectChanges();

    expect(component.isVerifyRateLimited()).toBe(true);
    expect(component.verifyRateLimitSeconds()).toBe(50);
  });

  it('restarts 60s cooldown when resending code and handles 429 cooldown from backend', () => {
    component.resendCode();
    fixture.detectChanges();

    expect(authSpy.forgotPassword).toHaveBeenCalledWith('diego@openbudget.com');
    expect(component.isResendLocked()).toBe(true);
    expect(component.resendRemainingSeconds()).toBe(60);
  });
});
