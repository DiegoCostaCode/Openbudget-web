import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  QueryList,
  ViewChildren,
  booleanAttribute,
  computed,
  input,
  model,
  output,
} from '@angular/core';

@Component({
  selector: 'ob-otp-input',
  standalone: true,
  templateUrl: './ob-otp-input.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObOtpInput {
  length = input<number>(6);
  invalid = input(false, { transform: booleanAttribute });
  disabled = input(false, { transform: booleanAttribute });
  labelledBy = input<string | null>(null);

  value = model<string>('');

  enterSubmit = output<void>();

  @ViewChildren('otpSlot') private otpSlots!: QueryList<ElementRef<HTMLInputElement>>;

  protected slotIndexes = computed(() => Array.from({ length: this.length() }, (_, i) => i));

  protected digits = computed(() => {
    const len = this.length();
    const cleaned = this.value().replace(/\D/g, '').slice(0, len);
    return Array.from({ length: len }, (_, i) => cleaned[i] ?? '');
  });

  focusSlot(index: number): void {
    const target = this.otpSlots?.get(index)?.nativeElement;
    if (target) {
      target.focus();
      target.select();
    }
  }

  focusFirstEmpty(): void {
    const firstEmpty = this.digits().findIndex((d) => !d);
    this.focusSlot(firstEmpty >= 0 ? firstEmpty : 0);
  }

  clear(shouldFocus = false): void {
    this.value.set('');
    this.syncInputElements();
    if (shouldFocus) {
      this.focusSlot(0);
    }
  }

  protected onSlotFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  protected onDigitInput(index: number, event: Event): void {
    if (this.disabled()) {
      return;
    }

    const inputEl = event.target as HTMLInputElement;
    const cleaned = inputEl.value.replace(/\D/g, '');
    const len = this.length();

    if (!cleaned) {
      this.updateDigitAt(index, '');
      inputEl.value = '';
      return;
    }

    if (cleaned.length > 1) {
      this.applyDigitsFrom(index, cleaned);
      return;
    }

    this.updateDigitAt(index, cleaned);
    inputEl.value = cleaned;

    if (index < len - 1) {
      this.focusSlot(index + 1);
    }
  }

  protected onDigitKeydown(index: number, event: KeyboardEvent): void {
    if (this.disabled()) {
      return;
    }

    const len = this.length();

    if (event.key === 'Backspace') {
      const current = this.digits()[index];
      if (current) {
        this.updateDigitAt(index, '');
      } else if (index > 0) {
        event.preventDefault();
        this.updateDigitAt(index - 1, '');
        this.focusSlot(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusSlot(index - 1);
      return;
    }

    if (event.key === 'ArrowRight' && index < len - 1) {
      event.preventDefault();
      this.focusSlot(index + 1);
      return;
    }

    if (event.key === 'Enter' && this.value().length === len) {
      event.preventDefault();
      this.enterSubmit.emit();
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    if (this.disabled()) {
      return;
    }

    event.preventDefault();
    const pasted = event.clipboardData?.getData('text') ?? '';
    const cleaned = pasted.replace(/\D/g, '');
    if (!cleaned) {
      return;
    }

    this.applyDigitsFrom(0, cleaned);
  }

  private updateDigitAt(index: number, digit: string): void {
    const next = [...this.digits()];
    next[index] = digit;
    this.value.set(next.join(''));
  }

  private applyDigitsFrom(startIndex: number, numericText: string): void {
    const len = this.length();
    const next = [...this.digits()];
    let lastFilled = startIndex;

    for (let i = 0; i < numericText.length && startIndex + i < len; i++) {
      next[startIndex + i] = numericText[i];
      lastFilled = startIndex + i;
    }

    this.value.set(next.join(''));
    this.syncInputElements();
    this.focusSlot(Math.min(lastFilled + 1, len - 1));
  }

  private syncInputElements(): void {
    if (!this.otpSlots) {
      return;
    }
    const vals = this.digits();
    this.otpSlots.forEach((ref, i) => {
      ref.nativeElement.value = vals[i] ?? '';
    });
  }
}
