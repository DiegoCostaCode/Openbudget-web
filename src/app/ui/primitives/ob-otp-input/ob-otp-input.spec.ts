import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ObOtpInput } from './ob-otp-input';

describe('ObOtpInput', () => {
  let component: ObOtpInput;
  let fixture: ComponentFixture<ObOtpInput>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ObOtpInput],
    }).compileComponents();

    fixture = TestBed.createComponent(ObOtpInput);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders 6 numeric inputs and updates value on digit typing', () => {
    const inputs = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('input')
    ) as HTMLInputElement[];

    expect(inputs.length).toBe(6);

    inputs[0].value = '4';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '8';
    inputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.value()).toBe('48');
  });

  it('fills all 6 slots on paste stripping non-digits and emits enterSubmit on Enter', () => {
    const enterSpy = vi.fn();
    component.enterSubmit.subscribe(enterSpy);

    const group = (fixture.nativeElement as HTMLElement).querySelector('[role="group"]') as HTMLElement;
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(pasteEvent, 'clipboardData', {
      value: { getData: () => '48-29-10' },
    });

    group.dispatchEvent(pasteEvent);
    fixture.detectChanges();

    expect(component.value()).toBe('482910');

    const lastInput = (fixture.nativeElement as HTMLElement).querySelectorAll('input')[5];
    lastInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    expect(enterSpy).toHaveBeenCalledTimes(1);
  });
});
