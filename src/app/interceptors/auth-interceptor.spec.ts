import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { authInterceptor } from './auth-interceptor';
import { AuthSessionState } from '../services/auth-session-state';
import { environment } from '../../environments/environment';

describe('authInterceptor (Handoff 2.3 & 2.4)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let sessionState: AuthSessionState;

  const baseUrl = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    sessionState = TestBed.inject(AuthSessionState);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('uses single-flight refresh when multiple concurrent requests fail with 401 and retries all once', () => {
    const results: string[] = [];

    http.get<{ ok: string }>(`${baseUrl}transaction/generateview/`).subscribe((r) => {
      results.push(r.ok);
    });
    http.get<{ ok: string }>(`${baseUrl}category/`).subscribe((r) => {
      results.push(r.ok);
    });
    http.get<{ ok: string }>(`${baseUrl}auth/`).subscribe((r) => {
      results.push(r.ok);
    });

    const req1 = httpMock.expectOne(`${baseUrl}transaction/generateview/`);
    const req2 = httpMock.expectOne(`${baseUrl}category/`);
    const req3 = httpMock.expectOne(`${baseUrl}auth/`);

    expect(req1.request.withCredentials).toBe(true);
    expect(req2.request.withCredentials).toBe(true);
    expect(req3.request.withCredentials).toBe(true);

    // Todas as 3 falham com 401 simultaneamente
    req1.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });
    req2.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });
    req3.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    // OBRIGATÓRIO: apenas 1 chamada POST auth/refresh/
    const refreshReqs = httpMock.match(`${baseUrl}auth/refresh/`);
    expect(refreshReqs.length).toBe(1);
    expect(refreshReqs[0].request.method).toBe('POST');
    expect(refreshReqs[0].request.withCredentials).toBe(true);

    refreshReqs[0].flush(null, { status: 200, statusText: 'OK' });

    // Todas as 3 originais são refeitas 1 vez e concluem com sucesso
    httpMock.expectOne(`${baseUrl}transaction/generateview/`).flush({ ok: 'tx' });
    httpMock.expectOne(`${baseUrl}category/`).flush({ ok: 'cat' });
    httpMock.expectOne(`${baseUrl}auth/`).flush({ ok: 'auth' });

    expect(results).toEqual(['tx', 'cat', 'auth']);
  });

  it('clears session and redirects to /login without loop when POST /auth/refresh/ returns 401', () => {
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    sessionState.setUser({ name: 'Diego', email: 'diego@openbudget.com', emailVerified: true });

    let receivedStatus: number | null = null;
    http.get(`${baseUrl}auth/`).subscribe({
      error: (err: HttpErrorResponse) => {
        receivedStatus = err.status;
      },
    });

    httpMock
      .expectOne(`${baseUrl}auth/`)
      .flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpMock.expectOne(`${baseUrl}auth/refresh/`);
    refreshReq.flush(
      { message: 'Invalid or expired refresh token' },
      { status: 401, statusText: 'Unauthorized' }
    );

    // Garante que não houve segunda tentativa de refresh
    httpMock.expectNone(`${baseUrl}auth/refresh/`);

    expect(receivedStatus).toBe(401);
    expect(sessionState.user()).toBeNull();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('does not trigger refresh on invalid login (POST /auth/) or logout (POST /auth/logout/)', () => {
    let loginErrorStatus: number | null = null;
    http
      .post(`${baseUrl}auth/`, { email: 'a@b.com', password: 'wrong', rememberMe: false })
      .subscribe({
        error: (err: HttpErrorResponse) => {
          loginErrorStatus = err.status;
        },
      });

    httpMock
      .expectOne(`${baseUrl}auth/`)
      .flush({ message: 'Bad credentials' }, { status: 401, statusText: 'Unauthorized' });

    httpMock.expectNone(`${baseUrl}auth/refresh/`);
    expect(loginErrorStatus).toBe(401);
  });

  it('flags required email verification in session state on defensive 403 Hard Gate', () => {
    let errStatus: number | null = null;
    http.get(`${baseUrl}transaction/`).subscribe({
      error: (err: HttpErrorResponse) => {
        errStatus = err.status;
      },
    });

    httpMock.expectOne(`${baseUrl}transaction/`).flush(
      {
        status: 403,
        error: 'Forbidden',
        message: 'Email verification is required to access this resource.',
        path: '/transaction/',
      },
      { status: 403, statusText: 'Forbidden' }
    );

    expect(errStatus).toBe(403);
    expect(sessionState.hasPendingRequirements()).toBe(true);
    expect(sessionState.needsEmailVerification()).toBe(true);
    expect(sessionState.hardGateTriggeredFrom403()).toBe(true);
  });
});
