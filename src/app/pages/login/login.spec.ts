import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders, provideHttpClient } from '@angular/common/http';
import { LucideAngularModule, Eye, EyeOff, AlertTriangle } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { Login } from './login';
import { Auth } from '../../services/auth';
import { PasswordResetState } from '../../services/password-reset-state';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let authSpy: { login: ReturnType<typeof vi.fn> };
  let router: Router;
  let resetState: PasswordResetState;

  beforeEach(async () => {
    authSpy = { login: vi.fn(() => of({})) };

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ Eye, EyeOff, AlertTriangle })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    resetState = TestBed.inject(PasswordResetState);
    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create and toggle password visibility via eye button', () => {
    expect(component).toBeTruthy();

    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('#login-password') as HTMLInputElement;
    const toggleBtn = host.querySelector('button[aria-label="Mostrar senha"]') as HTMLButtonElement;

    expect(input.type).toBe('password');
    expect(toggleBtn).toBeTruthy();

    toggleBtn.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(toggleBtn.getAttribute('aria-label')).toBe('Ocultar senha');
    expect(toggleBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('transfers typed email to PasswordResetState when clicking Esqueci minha senha', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    component.form.patchValue({ email: 'diego@openbudget.com' });

    component.goToForgotPassword();

    expect(resetState.email()).toBe('diego@openbudget.com');
    expect(resetState.emailPrefilledFromLogin()).toBe(true);
    expect(navSpy).toHaveBeenCalledWith(['/forgot-password']);
  });

  it('handles 429 account lockout with Retry-After header and shows reset shortcut', () => {
    authSpy.login.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '120' }),
            error: {
              status: 429,
              error: 'Too Many Requests',
              message: 'Too many failed login attempts. Try again in 120 seconds.',
            },
          })
      )
    );

    component.form.setValue({ email: 'diego@openbudget.com', password: 'WrongPassword1' });
    component.login();
    fixture.detectChanges();

    expect(component.isRateLimited()).toBe(true);
    expect(component.rateLimitKind()).toBe('lockout');
    expect(component.retryRemainingSeconds()).toBe(120);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Conta temporariamente bloqueada');
    expect(text).toContain('02:00');
    expect(text).toContain('Redefinir senha agora');
  });

  it('falls back to parsing seconds from 429 error message when Retry-After header is absent', () => {
    authSpy.login.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            error: {
              status: 429,
              message: 'Too many requests. Please wait 35 seconds.',
            },
          })
      )
    );

    component.form.setValue({ email: 'diego@openbudget.com', password: 'WrongPassword1' });
    component.login();
    fixture.detectChanges();

    expect(component.rateLimitKind()).toBe('rate-limit');
    expect(component.retryRemainingSeconds()).toBe(35);
    expect(component.formattedRetryCountdown()).toBe('00:35');
  });
});
