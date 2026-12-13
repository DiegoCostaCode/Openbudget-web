import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { Auth } from '../services/auth';
import { AuthSessionState } from '../services/auth-session-state';

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  const sessionState = inject(AuthSessionState);

  return auth.getProfile().pipe(
    switchMap((profile) => {
      if (!profile) {
        sessionState.clearSession();
        router.navigate(['/login']);
        return of(false);
      }

      sessionState.setUser(profile);

      return auth.getRequiredInfo().pipe(
        map((info) => {
          sessionState.setRequiredInfo(info);
          return true;
        }),
        catchError((err) => {
          if (err?.status === 401) {
            sessionState.clearSession();
            router.navigate(['/login']);
            return of(false);
          }

          const verified = profile.emailVerified !== false;
          sessionState.setRequiredInfo({
            completed: verified,
            emailVerified: verified,
            pendingRequirements: verified ? [] : ['EMAIL_VERIFICATION'],
          });
          return of(true);
        })
      );
    })
  );
};
