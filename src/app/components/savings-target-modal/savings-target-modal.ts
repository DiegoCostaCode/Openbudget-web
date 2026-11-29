import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ObModal } from '../../ui/components/ob-modal/ob-modal';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObCurrencyInput } from '../../ui/primitives/ob-currency-input/ob-currency-input';
import { formatBRL } from '../../ui/utils/formatters';

@Component({
  selector: 'app-savings-target-modal',
  standalone: true,
  imports: [ReactiveFormsModule, ObModal, ObButton, ObCurrencyInput],
  templateUrl: './savings-target-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SavingsTargetModal implements OnInit {
  private fb = inject(FormBuilder);

  initialGoal = input<number>(5000);
  minFutureExclToday = input<number>(0);
  daysWindow = input<number>(30);

  saved = output<number>();
  closed = output<void>();

  protected readonly presets = [3000, 5000, 8000, 10000];
  protected goalValue = signal<number>(5000);
  protected form!: FormGroup;

  protected estimatedDailyAllowance = computed(() => {
    const headroom = Math.max(0, this.minFutureExclToday() - this.goalValue());
    const days = Math.max(1, this.daysWindow());
    return Math.round((headroom / days) * 100) / 100;
  });

  protected formattedAllowance = computed(() => formatBRL(this.estimatedDailyAllowance()));
  protected formattedGoal = computed(() => formatBRL(this.goalValue()));

  ngOnInit(): void {
    const start = Math.max(0, this.initialGoal());
    this.goalValue.set(start);

    this.form = this.fb.group({
      goal: [start, [Validators.required, Validators.min(0)]],
    });

    this.form.get('goal')?.valueChanges.subscribe((val) => {
      const num = typeof val === 'number' && !isNaN(val) ? val : 0;
      this.goalValue.set(Math.max(0, num));
    });
  }

  applyPreset(value: number): void {
    this.goalValue.set(value);
    this.form.patchValue({ goal: value });
  }

  formatPreset(value: number): string {
    return `R$ ${value.toLocaleString('pt-BR')}`;
  }

  confirm(): void {
    const raw = this.form.get('goal')?.value;
    const val = raw === null || raw === '' || isNaN(Number(raw)) ? 0 : Math.max(0, Number(raw));
    this.saved.emit(Math.round(val * 100) / 100);
    this.closed.emit();
  }

  cancel(): void {
    this.closed.emit();
  }
}
