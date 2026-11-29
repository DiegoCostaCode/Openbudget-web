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
  projectedEndBalance = input<number | null>(null);
  spentToday = input<number>(0);
  daysRemainingInMonth = input<number>(1);
  currentDailyAllowance = input<number | null>(null);
  totalMonthlyIncome = input<number>(0);

  saved = output<number>();
  closed = output<void>();

  protected readonly presets = [3000, 5000, 8000, 10000];
  protected goalValue = signal<number>(5000);
  protected errorMessage = signal<string | null>(null);
  protected form!: FormGroup;

  protected estimatedDailyAllowance = computed(() => {
    const currentOfficial = this.currentDailyAllowance();
    if (
      typeof currentOfficial === 'number' &&
      Number.isFinite(currentOfficial) &&
      Math.abs(this.goalValue() - this.initialGoal()) < 0.01
    ) {
      return Math.round(currentOfficial * 100) / 100;
    }

    const projectedEnd = this.projectedEndBalance();
    if (typeof projectedEnd === 'number' && Number.isFinite(projectedEnd)) {
      const poolWithToday = Math.max(0, projectedEnd - this.goalValue() + this.spentToday());
      const days = Math.max(1, this.daysRemainingInMonth());
      return Math.round((poolWithToday / days) * 100) / 100;
    }

    return 0;
  });

  protected incomePctLabel = computed(() => {
    const income = this.totalMonthlyIncome();
    if (income <= 0) return '';
    const pct = Math.min(100, Math.max(0, (this.goalValue() / income) * 100));
    const formatted = pct.toLocaleString('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    return ` (${formatted}% da renda mensal)`;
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
    this.errorMessage.set(null);
    this.goalValue.set(value);
    this.form.patchValue({ goal: value });
  }

  formatPreset(value: number): string {
    return `R$ ${value.toLocaleString('pt-BR')}`;
  }

  confirm(): void {
    const raw = this.form.get('goal')?.value;
    const parsed = raw === null || raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      this.errorMessage.set('Informe um valor igual ou maior que R$ 0,00.');
      return;
    }
    this.errorMessage.set(null);
    this.saved.emit(Math.round(parsed * 100) / 100);
    this.closed.emit();
  }

  cancel(): void {
    this.closed.emit();
  }
}
