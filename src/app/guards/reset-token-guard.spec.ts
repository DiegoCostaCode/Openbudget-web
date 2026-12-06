import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { resetTokenGuard } from './reset-token-guard';
import { PasswordResetState } from '../services/password-reset-state';

describe('resetTokenGuard', () => {
  const dummyRoute = {} as ActivatedRouteSnapshot;
  const dummyState = {} as RouterStateSnapshot;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
  });

  it('redirects to /forgot-password when resetToken is missing (e.g. after reload)', () => {
    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() => resetTokenGuard(dummyRoute, dummyState));

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/forgot-password');
  });

  it('allows activation when a valid in-memory resetToken is present', () => {
    const state = TestBed.inject(PasswordResetState);
    state.setResetToken('valid_token_abc', 600);

    const result = TestBed.runInInjectionContext(() => resetTokenGuard(dummyRoute, dummyState));
    expect(result).toBe(true);
  });
});
