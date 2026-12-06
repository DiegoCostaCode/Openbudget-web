import { Injectable } from '@angular/core';
import { Api } from './api';
import { map, catchError } from 'rxjs/operators';
import { of, Observable } from 'rxjs';

export interface UserProfile {
  name: string;
  email: string;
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

  login(email: string, password: string) {
    return this.api.post(
      {
        email: email,
        password: password,
      },
      'auth/'
    );
  }

  register(dto: { name: string; email: string; password: string }): Observable<{ name: string; email: string }> {
    return this.api.post<{ name: string; email: string }>(dto, 'users/');
  }

  forgotPassword(email: string): Observable<ForgotPasswordResponse> {
    return this.api.post<ForgotPasswordResponse>({ email }, 'auth/forgot-password/');
  }

  verifyResetCode(email: string, code: string): Observable<VerifyResetCodeResponse> {
    return this.api.post<VerifyResetCodeResponse>({ email, code }, 'auth/verify-reset-code/');
  }

  resetPassword(resetToken: string, newPassword: string): Observable<ResetPasswordResponse> {
    return this.api.post<ResetPasswordResponse>(
      { resetToken, newPassword },
      'auth/reset-password/'
    );
  }

  isAuthenticated() {
    return this.api.get('auth/').pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  getProfile(): Observable<UserProfile | null> {
    return this.api.get<UserProfile>('auth/').pipe(
      catchError(() => of(null))
    );
  }
}
