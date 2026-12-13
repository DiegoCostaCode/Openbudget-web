import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { RETRIED_AFTER_REFRESH, SKIP_AUTH_REFRESH } from '../services/auth';
import { AuthRefreshCoordinator } from '../services/auth-refresh-coordinator';
import { AuthSessionState } from '../services/auth-session-state';
import { Toast } from '../services/toast';
import { isEmailVerificationRequiredError } from '../utils/http-error';

function stripQuery(url: string): string {
  const qIndex = url.indexOf('?');
  return qIndex >= 0 ? url.slice(0, qIndex) : url;
}

function shouldSkipRefresh(req: HttpRequest<unknown>): boolean {
  if (req.context.get(SKIP_AUTH_REFRESH) || req.context.get(RETRIED_AFTER_REFRESH)) {
    return true;
  }

  const path = stripQuery(req.url).toLowerCase();
  const method = req.method.toUpperCase();

  if (
    path.includes('/auth/refresh') ||
    path.includes('/auth/logout') ||
    path.includes('/auth/forgot-password') ||
    path.includes('/auth/verify-reset-code') ||
    path.includes('/auth/reset-password') ||
    path.includes('/health')
  ) {
    return true;
  }

  // Login (POST /auth/) e cadastro (POST /users/) nunca disparam refresh
  if (method === 'POST' && (/\/auth\/?$/.test(path) || /\/users\/?$/.test(path))) {
    return true;
  }

  return false;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const refreshCoordinator = inject(AuthRefreshCoordinator);
  const sessionState = inject(AuthSessionState);
  const toast = inject(Toast);

  const authReq = req.clone({
    withCredentials: true,
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 403 && isEmailVerificationRequiredError(error)) {
        const alreadyFlagged = sessionState.hasPendingRequirements();
        sessionState.flagEmailVerificationRequiredFrom403();
        if (!alreadyFlagged) {
          toast.warning(
            'Confirme seu e-mail para liberar o acesso à sua conta.',
            'Verificação obrigatória'
          );
        }
        return throwError(() => error);
      }

      if (error.status !== 401) {
        return throwError(() => error);
      }

      if (shouldSkipRefresh(authReq)) {
        if (authReq.context.get(RETRIED_AFTER_REFRESH)) {
          sessionState.clearSession();
          router.navigate(['/login']);
        }
        return throwError(() => error);
      }

      return refreshCoordinator.refresh().pipe(
        switchMap((refreshed) => {
          if (refreshed) {
            const retriedReq = authReq.clone({
              withCredentials: true,
              context: authReq.context.set(RETRIED_AFTER_REFRESH, true),
            });
            return next(retriedReq);
          }

          sessionState.clearSession();
          router.navigate(['/login']);
          return throwError(() => error);
        })
      );
    })
  );
};
