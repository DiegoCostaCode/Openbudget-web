import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { LucideAngularModule, Eye, EyeOff, Check, ShieldCheck, Clock } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ResetPassword } from './reset-password';
import { Auth } from '../../services/auth';
import { PasswordResetState } from '../../services/password-reset-state';

describe('ResetPassword', () => {
  let component: ResetPassword;
  let fixture: ComponentFixture<ResetPassword>;
  let authSpy: { resetPassword: ReturnType<typeof vi.fn> };
  let router: Router;
  let resetState: PasswordResetState;

  beforeEach(async () => {
    authSpy = {
      resetPassword: vi.fn(() => of({ message: 'Password has been reset successfully.' })),
    };

    await TestBed.configureTestingModule({
      imports: [ResetPassword],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ Eye, EyeOff, Check, ShieldCheck, Clock })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    resetState = TestBed.inject(PasswordResetState);
    resetState.setEmail('diego@openbudget.com');
    resetState.setResetToken('tok_valid_abc', 600);

    fixture = TestBed.createComponent(ResetPassword);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('validates password checklist rules and confirmation match in real time', () => {
    component.onPasswordChange('Abc123');
    component.onConfirmChange('Abc123');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('ob-password-checklist')).toBeTruthy();
    expect(component.passwordsMatch()).toBe(true);
    expect(component.showMismatchError()).toBe(false);

    component.onConfirmChange('Different1');
    fixture.detectChanges();
    expect(component.passwordsMatch()).toBe(false);
    expect(component.showMismatchError()).toBe(true);
  });

  it('clears in-memory resetToken and transitions to success view redirecting to /login on 200 OK', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.form.setValue({
      newPassword: 'NewStrongPass123',
      confirmPassword: 'NewStrongPass123',
    });
    component.onPasswordChange('NewStrongPass123');
    component.onConfirmChange('NewStrongPass123');

    component.submit();
    fixture.detectChanges();

    expect(authSpy.resetPassword).toHaveBeenCalledWith('tok_valid_abc', 'NewStrongPass123');
    expect(resetState.resetToken()).toBeNull();
    expect(component.view()).toBe('success');

    component.goToLoginNow();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('displays clear security/password-history error on 400 Password does not meet security requirements', () => {
    authSpy.resetPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              status: 400,
              message: 'Password does not meet security requirements',
            },
          })
      )
    );

    component.form.setValue({
      newPassword: 'OldPassword123',
      confirmPassword: 'OldPassword123',
    });
    component.onPasswordChange('OldPassword123');
    component.onConfirmChange('OldPassword123');

    component.submit();
    fixture.detectChanges();

    expect(component.tokenExpired()).toBe(false);
    expect(component.errorMessage()).toContain('já foi utilizada anteriormente');
  });

  it('clears token and offers restart link on 400 Invalid or expired reset token', () => {
    authSpy.resetPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: {
              status: 400,
              message: 'Invalid or expired reset token',
            },
          })
      )
    );

    component.form.setValue({
      newPassword: 'NewStrongPass123',
      confirmPassword: 'NewStrongPass123',
    });
    component.onPasswordChange('NewStrongPass123');
    component.onConfirmChange('NewStrongPass123');

    component.submit();
    fixture.detectChanges();

    expect(component.tokenExpired()).toBe(true);
    expect(resetState.resetToken()).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent ?? '').toContain(
      'Solicitar novo código'
    );
  });

  it('handles 429 rate limit with Retry-After countdown', () => {
    authSpy.resetPassword.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '75' }),
            error: { status: 429, message: 'Too Many Requests' },
          })
      )
    );

    component.form.setValue({
      newPassword: 'NewStrongPass123',
      confirmPassword: 'NewStrongPass123',
    });
    component.onPasswordChange('NewStrongPass123');
    component.onConfirmChange('NewStrongPass123');

    component.submit();
    fixture.detectChanges();

    expect(component.isRateLimited()).toBe(true);
    expect(component.rateLimitSeconds()).toBe(75);
    expect(component.formattedRateLimit()).toBe('01:15');
  });
});
