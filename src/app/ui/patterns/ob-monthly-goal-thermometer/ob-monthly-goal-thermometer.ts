import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { FinancialHealthTelemetry, GoalStatus } from '../../../models/telemetry';

@Component({
  selector: 'ob-monthly-goal-thermometer',
  standalone: true,
  imports: [CommonModule, DecimalPipe],
  templateUrl: './ob-monthly-goal-thermometer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObMonthlyGoalThermometer {
  telemetry = input.required<FinancialHealthTelemetry>();
  adjustGoal = output<void>();

  protected goalStatus = computed<GoalStatus>(() => {
    const t = this.telemetry();
    if (t.projectedFinalBalance >= t.savingsGoalAmount) return 'HEALTHY';
    if (t.projectedFinalBalance > 0) return 'WARNING';
    return 'CRITICAL';
  });

  // Percentual atingido em relação à meta
  protected achievedPercent = computed(() => {
    const target = this.telemetry().savingsGoalAmount;
    if (target <= 0) return 100;
    const proj = this.telemetry().projectedFinalBalance;
    return Math.max(0, (proj / target) * 100);
  });

  // Delta seguro vs alvo (+XX% ou -XX%)
  protected deltaPercent = computed(() => {
    const target = this.telemetry().savingsGoalAmount;
    if (target <= 0) return 0;
    const free = this.telemetry().freeSurplusAmount;
    return (free / target) * 100;
  });

  // Larguras visuais para o termômetro (escala de 0 até max(alvo * 1.34, proj))
  protected scaleMax = computed(() => {
    const target = this.telemetry().savingsGoalAmount;
    const proj = this.telemetry().projectedFinalBalance;
    return Math.max(target * 1.3, proj, 1);
  });

  // Posição percentual da linha de meta no container
  protected targetPositionPercent = computed(() => {
    const max = this.scaleMax();
    const target = this.telemetry().savingsGoalAmount;
    return Math.min(100, Math.max(10, (target / max) * 100));
  });

  // Largura da barra base (até a meta)
  protected baseBarPercent = computed(() => {
    const max = this.scaleMax();
    const proj = this.telemetry().projectedFinalBalance;
    const target = this.telemetry().savingsGoalAmount;
    const filled = Math.min(proj, target);
    return Math.min(100, Math.max(0, (filled / max) * 100));
  });

  // Largura da barra excedente (acima da meta)
  protected surplusBarPercent = computed(() => {
    const max = this.scaleMax();
    const proj = this.telemetry().projectedFinalBalance;
    const target = this.telemetry().savingsGoalAmount;
    if (proj <= target) return 0;
    return Math.min(100 - this.baseBarPercent(), ((proj - target) / max) * 100);
  });

  // Largura da zona canibalizada (déficit entre proj e meta)
  protected cannibalizedBarPercent = computed(() => {
    const max = this.scaleMax();
    const proj = this.telemetry().projectedFinalBalance;
    const target = this.telemetry().savingsGoalAmount;
    if (proj >= target || proj < 0) return 0;
    return Math.min(100, ((target - proj) / max) * 100);
  });
}
