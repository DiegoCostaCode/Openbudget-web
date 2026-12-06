import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { LucideAngularModule, Eye, EyeOff, Check } from 'lucide-angular';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { Register } from './register';
import { Auth } from '../../services/auth';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;
  let authSpy: { register: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authSpy = {
      register: vi.fn(() => of({ name: 'Diego', email: 'diego@openbudget.com' })),
    };

    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        provideRouter([]),
        { provide: Auth, useValue: authSpy },
        importProvidersFrom(LucideAngularModule.pick({ Eye, EyeOff, Check })),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('toggles password visibility via eye button and updates checklist rules', () => {
    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector('#reg-password') as HTMLInputElement;
    const toggleBtn = host.querySelector('button[aria-label="Mostrar senha"]') as HTMLButtonElement;

    expect(input.type).toBe('password');
    toggleBtn.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');

    component.onPasswordChange('Strong1');
    fixture.detectChanges();
    expect(component.currentPassword()).toBe('Strong1');
    expect(host.querySelector('ob-password-checklist')).toBeTruthy();
  });

  it('displays friendly rate-limit message on 429 Too Many Requests', () => {
    authSpy.register.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 429,
            headers: new HttpHeaders({ 'Retry-After': '120' }),
            error: { status: 429, message: 'Too Many Requests' },
          })
      )
    );

    component.form.setValue({
      name: 'Diego Costa',
      email: 'diego@openbudget.com',
      password: 'StrongPassword1',
    });
    component.register();
    fixture.detectChanges();

    expect(component.errorMessage()).toContain('2 minutos');
  });
});
