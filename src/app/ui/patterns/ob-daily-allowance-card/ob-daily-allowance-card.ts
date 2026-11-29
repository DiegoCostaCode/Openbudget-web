import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FinancialHealthTelemetry } from '../../../models/telemetry';

@Component({
  selector: 'ob-daily-allowance-card',
  standalone: true,
  imports: [CommonModule, DecimalPipe],
  templateUrl: './ob-daily-allowance-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObDailyAllowanceCard {
  telemetry = input.required<FinancialHealthTelemetry>();

  protected allowance = computed(() => this.telemetry().dailyAllowance);

  protected status = computed(() => this.allowance().status);

  // Percentual consumido (0 a 100)
  protected consumedPercent = computed(() => {
    const ceil = this.allowance().calculatedCeiling;
    if (ceil <= 0) return 100;
    const spent = this.allowance().consumedToday;
    return Math.min(100, Math.max(0, (spent / ceil) * 100));
  });

  // Quantidade de blocos preenchidos de 20
  protected spentBlocksCount = computed(() => {
    const percent = this.consumedPercent();
    return Math.round((percent / 100) * 20);
  });

  protected blocks = computed(() => {
    const count = this.spentBlocksCount();
    return Array.from({ length: 20 }, (_, i) => ({
      index: i,
      isSpent: i < count,
    }));
  });

  // Projeção T+1 amanhã se não gastar
  protected projectedTomorrowCeiling = computed(() => {
    const ceil = this.allowance().calculatedCeiling;
    const boost = this.allowance().dynamicBoostRate ?? 0;
    return ceil + boost;
  });
}
