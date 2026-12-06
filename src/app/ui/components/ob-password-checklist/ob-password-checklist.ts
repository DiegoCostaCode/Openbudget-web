import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ObCheckbox } from '../../primitives/ob-checkbox/ob-checkbox';

export const OB_PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;

@Component({
  selector: 'ob-password-checklist',
  standalone: true,
  imports: [ObCheckbox],
  templateUrl: './ob-password-checklist.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObPasswordChecklist {
  password = input<string>('');

  readonly hasMinLength = computed(() => this.password().length >= 6);
  readonly hasUpper = computed(() => /[A-Z]/.test(this.password()));
  readonly hasLower = computed(() => /[a-z]/.test(this.password()));
  readonly hasNumber = computed(() => /\d/.test(this.password()));
}
