import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { LucideAngularModule, LogOut } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ObAppHeader } from './ob-app-header';
import { Auth } from '../../../services/auth';
import { AuthSessionState } from '../../../services/auth-session-state';

describe('ObAppHeader (real logout — Handoff 2.4)', () => {
  let component: ObAppHeader;
  let fixture: ComponentFixture<ObAppHeader>;
  let authSpy: {
    getProfile: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let sessionState: AuthSessionState;

  beforeEach(async () => {
    authSpy = {
      getProfile: vi.fn(() =>
        of({ name: 'Diego', email: 'diego@openbudget.com', emailVerified: true })
      ),
      logout: vi.fn(() => of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [ObAppHeader],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ LogOut })),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    sessionState = TestBed.inject(AuthSessionState);
    sessionState.setUser({ name: 'Diego', email: 'diego@openbudget.com', emailVerified: true });

    fixture = TestBed.createComponent(ObAppHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('calls POST /auth/logout/, clears local session state and navigates to /login', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.logout();

    expect(authSpy.logout).toHaveBeenCalledTimes(1);
    expect(sessionState.user()).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('still clears local session and redirects to /login even if POST /auth/logout/ fails', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    authSpy.logout.mockReturnValue(throwError(() => new Error('Network error')));

    component.logout();

    expect(authSpy.logout).toHaveBeenCalledTimes(1);
    expect(sessionState.user()).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
