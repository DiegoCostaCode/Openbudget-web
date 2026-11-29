import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CustomPeriodState } from '../../services/preferences';
import { ObModal } from '../../ui/components/ob-modal/ob-modal';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import {
  diffDaysIso,
  formatMonthShort,
  getMonthRange,
  getTodayIso,
  isValidIsoDate,
  shiftMonth,
} from '../../ui/utils/formatters';

@Component({
  selector: 'app-custom-period-modal',
  standalone: true,
  imports: [FormsModule, ObModal, ObButton],
  templateUrl: './custom-period-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomPeriodModal implements OnInit {
  initialPeriod = input.required<CustomPeriodState>();
  todayIso = input<string>(getTodayIso());

  applied = output<CustomPeriodState>();
  closed = output<void>();

  protected startDate = signal<string>('');
  protected endDate = signal<string>('');
  protected startError = signal<string | null>(null);
  protected endError = signal<string | null>(null);
  protected summaryError = signal<string | null>(null);

  protected currentYm = computed(() => this.todayIso().slice(0, 7));
  protected nextYm = computed(() => shiftMonth(this.currentYm(), 1));
  protected currentMonthLabel = computed(() => `Mês atual (${formatMonthShort(this.currentYm())})`);
  protected nextMonthLabel = computed(() => `Próximo mês (${formatMonthShort(this.nextYm())})`);
  protected firstHalfLabel = computed(() => `1ª quinzena (${formatMonthShort(this.currentYm()).split('/')[0]})`);

  ngOnInit(): void {
    const p = this.initialPeriod();
    this.startDate.set(p.startDate);
    this.endDate.set(p.endDate);
  }

  protected onStartChange(val: string): void {
    this.startDate.set(val);
    this.clearErrors();
  }

  protected onEndChange(val: string): void {
    this.endDate.set(val);
    this.clearErrors();
  }

  protected applyPreset(preset: 'current-month' | 'next-month' | 'salary-cycle' | 'first-half'): void {
    this.clearErrors();
    const ym = this.currentYm();
    if (preset === 'current-month') {
      const { startISO, endISO } = getMonthRange(ym);
      this.startDate.set(startISO);
      this.endDate.set(endISO);
    } else if (preset === 'next-month') {
      const { startISO, endISO } = getMonthRange(this.nextYm());
      this.startDate.set(startISO);
      this.endDate.set(endISO);
    } else if (preset === 'salary-cycle') {
      const next = this.nextYm();
      this.startDate.set(`${ym}-05`);
      this.endDate.set(`${next}-04`);
    } else if (preset === 'first-half') {
      this.startDate.set(`${ym}-01`);
      this.endDate.set(`${ym}-15`);
    }
  }

  protected submit(): void {
    this.clearErrors();
    const startVal = this.startDate().trim();
    const endVal = this.endDate().trim();
    let hasError = false;

    if (!isValidIsoDate(startVal)) {
      this.startError.set('Selecione uma data inicial válida.');
      hasError = true;
    }

    if (!isValidIsoDate(endVal)) {
      this.endError.set('Selecione uma data final válida.');
      hasError = true;
    } else if (isValidIsoDate(startVal) && endVal < startVal) {
      this.endError.set('A data final precisa ser igual ou posterior à inicial.');
      hasError = true;
    } else if (isValidIsoDate(startVal) && diffDaysIso(startVal, endVal) > 366) {
      this.endError.set('Escolha um intervalo de até 12 meses (366 dias).');
      hasError = true;
    }

    if (hasError) {
      this.summaryError.set('Corrija o intervalo de datas antes de aplicar.');
      return;
    }

    const ym = startVal.slice(0, 7);
    const full = getMonthRange(ym);
    const isFullMonth = startVal === full.startISO && endVal === full.endISO;

    this.applied.emit({
      mode: isFullMonth ? 'month' : 'range',
      month: ym,
      startDate: startVal,
      endDate: endVal,
    });
    this.closed.emit();
  }

  protected cancel(): void {
    this.closed.emit();
  }

  private clearErrors(): void {
    this.startError.set(null);
    this.endError.set(null);
    this.summaryError.set(null);
  }
}
