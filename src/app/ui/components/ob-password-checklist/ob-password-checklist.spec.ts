import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { LucideAngularModule, Check } from 'lucide-angular';
import { ObPasswordChecklist } from './ob-password-checklist';

describe('ObPasswordChecklist', () => {
  let component: ObPasswordChecklist;
  let fixture: ComponentFixture<ObPasswordChecklist>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ObPasswordChecklist],
      providers: [importProvidersFrom(LucideAngularModule.pick({ Check }))],
    }).compileComponents();

    fixture = TestBed.createComponent(ObPasswordChecklist);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('evaluates all 4 password requirements reactively', () => {
    fixture.componentRef.setInput('password', 'abc');
    fixture.detectChanges();
    expect(component.hasMinLength()).toBe(false);
    expect(component.hasUpper()).toBe(false);
    expect(component.hasLower()).toBe(true);
    expect(component.hasNumber()).toBe(false);

    fixture.componentRef.setInput('password', 'Strong1');
    fixture.detectChanges();
    expect(component.hasMinLength()).toBe(true);
    expect(component.hasUpper()).toBe(true);
    expect(component.hasLower()).toBe(true);
    expect(component.hasNumber()).toBe(true);
  });
});
