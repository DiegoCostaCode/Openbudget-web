import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  forwardRef,
  input,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'ob-password-input',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './ob-password-input.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ObPasswordInput),
      multi: true,
    },
  ],
})
export class ObPasswordInput implements ControlValueAccessor {
  inputId = input.required<string>();
  name = input<string | null>(null);
  placeholder = input<string>('••••••••');
  autocomplete = input<string>('current-password');
  invalid = input(false, { transform: booleanAttribute });
  valid = input(false, { transform: booleanAttribute });
  describedBy = input<string | null>(null);
  showLabel = input<string>('Mostrar senha');
  hideLabel = input<string>('Ocultar senha');

  valueChange = output<string>();

  protected value = signal<string>('');
  protected disabled = signal<boolean>(false);
  protected visible = signal<boolean>(false);

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  writeValue(val: string | null | undefined): void {
    this.value.set(val ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected onInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.value.set(next);
    this.onChange(next);
    this.valueChange.emit(next);
  }

  protected onBlur(): void {
    this.onTouched();
  }

  protected toggleVisibility(): void {
    if (this.disabled()) {
      return;
    }
    this.visible.update((v) => !v);
  }
}
