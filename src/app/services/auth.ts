import { HttpContext, HttpContextToken } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Api } from './api';
import { map, catchError } from 'rxjs/operators';
import { of, Observable } from 'rxjs';

export const SKIP_AUTH_REFRESH = new HttpContextToken<boolean>(() => false);
export const RETRIED_AFTER_REFRESH = new HttpContextToken<boolean>(() => false);

export interface UserProfile {
  name: string;
  email: string;
  savingsTargetPercentage?: number | null;
  emailVerified: boolean;
}

export type RequiredAccountInfo = 'EMAIL_VERIFICATION' | (string & {});

export interface RequiredInfoResponse {
  completed: boolean;
  emailVerified: boolean;
  pendingRequirements: RequiredAccountInfo[];
}

export interface EmailVerificationResponse {
  message: string;
}

export interface ForgotPasswordResponse {
  message: string;
}

export interface VerifyResetCodeResponse {
  resetToken: string;
  expiresInSeconds: number;
}

export interface ResetPasswordResponse {
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class Auth {
  constructor(private api: Api) {}

  login(email: string, password: string, rememberMe = false) {
    return this.api.post(
      {
        email,
        password,
        rememberMe,
      },
      'auth/',
      { context: new HttpContext().set(SKIP_AUTH_REFRESH, true) }
    );
  }

  register(dto: { name: string; email: string; password: string }): Observable<UserProfile> {
    return this.api.post<UserProfile>(dto, 'users/', {
      context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
    });
  }

  refreshSession(): Observable<void> {
    return this.api.post<void>(null, 'auth/refresh/', {
      context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
    });
  }

  logout(): Observable<void> {
    return this.api.post<void>(null, 'auth/logout/', {
      context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
    });
  }

  getRequiredInfo(): Observable<RequiredInfoResponse> {
    return this.api.get<RequiredInfoResponse>('auth/required-info/');
  }

  resendEmailVerification(email?: string): Observable<EmailVerificationResponse> {
    const trimmed = email?.trim();
    const payload = trimmed ? { email: trimmed } : {};
    const options = trimmed
      ? { context: new HttpContext().set(SKIP_AUTH_REFRESH, true) }
      : undefined;
    return this.api.post<EmailVerificationResponse>(
      payload,
      'auth/email-verification/resend/',
      options
    );
  }

  verifyEmail(code: string, email?: string): Observable<EmailVerificationResponse> {
    const trimmed = email?.trim();
    const payload = trimmed ? { email: trimmed, code } : { code };
    const options = trimmed
      ? { context: new HttpContext().set(SKIP_AUTH_REFRESH, true) }
      : undefined;
    return this.api.post<EmailVerificationResponse>(
      payload,
      'auth/email-verification/verify/',
      options
    );
  }

  forgotPassword(email: string): Observable<ForgotPasswordResponse> {
    return this.api.post<ForgotPasswordResponse>({ email }, 'auth/forgot-password/', {
      context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
    });
  }

  verifyResetCode(email: string, code: string): Observable<VerifyResetCodeResponse> {
    return this.api.post<VerifyResetCodeResponse>({ email, code }, 'auth/verify-reset-code/', {
      context: new HttpContext().set(SKIP_AUTH_REFRESH, true),
    });
  }

  resetPassword(resetToken: string, newPassword: string): Observable<ResetPasswordResponse> {
    return this.api.post<ResetPasswordResponse>(
      { resetToken, newPassword },
      'auth/reset-password/',
      { context: new HttpContext().set(SKIP_AUTH_REFRESH, true) }
    );
  }

  isAuthenticated() {
    return this.api.get('auth/').pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  getProfile(): Observable<UserProfile | null> {
    return this.api.get<UserProfile>('auth/').pipe(catchError(() => of(null)));
  }
}
