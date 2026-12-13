import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  CanActivateFn,
  Router,
  RouterStateSnapshot,
  provideRouter,
} from '@angular/router';
import { firstValueFrom, Observable, of } from 'rxjs';
import { vi } from 'vitest';

import { authGuard } from './auth-guard';
import { Auth } from '../services/auth';
import { AuthSessionState } from '../services/auth-session-state';

describe('authGuard (Handoff 2.3 & 2.4)', () => {
  const executeGuard: CanActivateFn = (...guardParameters) =>
    TestBed.runInInjectionContext(() => authGuard(...guardParameters));

  let authSpy: {
    getProfile: ReturnType<typeof vi.fn>;
    getRequiredInfo: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let sessionState: AuthSessionState;

  beforeEach(() => {
    authSpy = {
      getProfile: vi.fn(),
      getRequiredInfo: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: Auth, useValue: authSpy }],
    });

    router = TestBed.inject(Router);
    sessionState = TestBed.inject(AuthSessionState);
  });

  it('redirects to /login and clears session when unauthenticated', async () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    authSpy.getProfile.mockReturnValue(of(null));

    const result = await firstValueFrom(
      executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<boolean>
    );

    expect(result).toBe(false);
    expect(sessionState.user()).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('allows access without blocking popup when GET /auth/required-info/ returns completed: true', async () => {
    authSpy.getProfile.mockReturnValue(
      of({ name: 'Diego', email: 'diego@openbudget.com', emailVerified: true })
    );
    authSpy.getRequiredInfo.mockReturnValue(
      of({ completed: true, emailVerified: true, pendingRequirements: [] })
    );

    const result = await firstValueFrom(
      executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<boolean>
    );

    expect(result).toBe(true);
    expect(sessionState.user()?.email).toBe('diego@openbudget.com');
    expect(sessionState.hasPendingRequirements()).toBe(false);
  });

  it('stores pending EMAIL_VERIFICATION so Home opens the blocking popup for legacy accounts', async () => {
    authSpy.getProfile.mockReturnValue(
      of({ name: 'Diego', email: 'diego@openbudget.com', emailVerified: false })
    );
    authSpy.getRequiredInfo.mockReturnValue(
      of({
        completed: false,
        emailVerified: false,
        pendingRequirements: ['EMAIL_VERIFICATION'],
      })
    );

    const result = await firstValueFrom(
      executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<boolean>
    );

    expect(result).toBe(true);
    expect(sessionState.hasPendingRequirements()).toBe(true);
    expect(sessionState.needsEmailVerification()).toBe(true);
  });
});
