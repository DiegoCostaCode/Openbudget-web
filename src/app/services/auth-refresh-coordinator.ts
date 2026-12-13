import { Injectable, inject } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay } from 'rxjs';
import { Auth } from './auth';

/**
 * Single-flight refresh token coordinator (Handoff 2.4).
 *
 * Ensures concurrent 401 responses share a single POST /auth/refresh/ call so
 * the backend's rotating refresh-token reuse detection is never falsely tripped.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthRefreshCoordinator {
  private readonly auth = inject(Auth);
  private refreshInFlight$: Observable<boolean> | null = null;

  refresh(): Observable<boolean> {
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.auth.refreshSession().pipe(
        map(() => true),
        catchError(() => of(false)),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }

    return this.refreshInFlight$;
  }
}
