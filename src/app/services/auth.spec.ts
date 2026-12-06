import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../environments/environment';
import { Auth } from './auth';

describe('Auth', () => {
  let service: Auth;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Auth);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('calls POST auth/forgot-password/ with trailing slash and email payload', () => {
    let responseMessage = '';
    service.forgotPassword('diego@openbudget.com').subscribe((res) => {
      responseMessage = res.message;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}auth/forgot-password/`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'diego@openbudget.com' });
    expect(req.request.withCredentials).toBe(true);

    req.flush({ message: 'If the email is registered, a verification code has been sent.' });
    expect(responseMessage).toContain('verification code');
  });

  it('calls POST auth/verify-reset-code/ with trailing slash and email + code payload', () => {
    let token = '';
    let expiresIn = 0;

    service.verifyResetCode('diego@openbudget.com', '482910').subscribe((res) => {
      token = res.resetToken;
      expiresIn = res.expiresInSeconds;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}auth/verify-reset-code/`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'diego@openbudget.com', code: '482910' });

    req.flush({ resetToken: 'tok_url_safe_123', expiresInSeconds: 600 });
    expect(token).toBe('tok_url_safe_123');
    expect(expiresIn).toBe(600);
  });

  it('calls POST auth/reset-password/ with trailing slash and resetToken + newPassword payload', () => {
    let message = '';

    service.resetPassword('tok_url_safe_123', 'NewStrongPass123').subscribe((res) => {
      message = res.message;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}auth/reset-password/`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      resetToken: 'tok_url_safe_123',
      newPassword: 'NewStrongPass123',
    });

    req.flush({ message: 'Password has been reset successfully.' });
    expect(message).toBe('Password has been reset successfully.');
  });
});
