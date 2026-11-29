import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { HealthStatus } from '../../../models/transactions';
import { ObCard } from '../../components/ob-card/ob-card';
import { ObBadge, BadgeVariant } from '../../primitives/ob-badge/ob-badge';
import { ObDot, DotTone } from '../../primitives/ob-dot/ob-dot';
import { ObSafeBar, SafeBarTone } from '../../components/ob-safe-bar/ob-safe-bar';
import {
  formatBRL,
  formatBRLAbs,
  formatBRLCompact,
  formatHumanDate,
  formatShortDate,
} from '../../utils/formatters';

export interface DecisionHeroData {
  todayIso: string;
  horizon: string;
  todayBalance: number;
  periodInflow: number;
  periodOutflow: number;
  minFutureDate: string;
  minFutureBalance: number;
  healthStatus: HealthStatus;
  reserveGoal: number;
  targetSavingsPercentage: number | null;
  projectedEndBalance: number | null;
  projectedSavingsPercentage: number | null;
  discretionaryPoolRemaining: number;
  daysRemainingInMonth: number | null;
  dailyAllowance: number;
  todayExpenses: number;
  remainingToday: number;
  usedPct: number;
}

@Component({
  selector: 'ob-decision-hero',
  standalone: true,
  imports: [LucideAngularModule, ObCard, ObBadge, ObDot, ObSafeBar],
  templateUrl: './ob-decision-hero.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObDecisionHero {
  data = input.required<DecisionHeroData>();
  adjustGoal = output<void>();

  protected todayLabel = computed(() => `Saldo atual · ${formatHumanDate(this.data().todayIso)}`);
  protected formattedBalance = computed(() => formatBRL(this.data().todayBalance));
  protected formattedInflow = computed(() =>
    this.data().periodInflow > 0 ? `+ ${formatBRLAbs(this.data().periodInflow)}` : 'R$ 0,00'
  );
  protected formattedOutflow = computed(() =>
    this.data().periodOutflow > 0 ? `- ${formatBRLAbs(this.data().periodOutflow)}` : 'R$ 0,00'
  );
  protected minDateShort = computed(() => formatShortDate(this.data().minFutureDate));
  protected formattedMinBal = computed(() => formatBRL(this.data().minFutureBalance));
  protected goalCompact = computed(() => formatBRLCompact(this.data().reserveGoal));

  protected minBalToneClass = computed(() => {
    return this.data().minFutureBalance < 0 ? 'text-danger' : 'text-fg-secondary';
  });

  protected health = computed<{ variant: BadgeVariant; dot: DotTone; text: string }>(() => {
    switch (this.data().healthStatus) {
      case 'CRITICAL':
        return {
          variant: 'danger',
          dot: 'danger',
          text: 'Mês no vermelho',
        };
      case 'WARNING':
        return {
          variant: 'warning',
          dot: 'warning',
          text: 'Atenção na meta',
        };
      case 'HEALTHY':
      default:
        return {
          variant: 'positive',
          dot: 'positive',
          text: 'Fluxo saudável',
        };
    }
  });

  protected isDailyQuotaExceeded = computed(() => {
    const d = this.data();
    return d.dailyAllowance > 0 && d.todayExpenses > d.dailyAllowance;
  });

  protected safeTone = computed<SafeBarTone>(() => {
    const d = this.data();
    if (d.healthStatus === 'CRITICAL') return 'danger';
    if (d.healthStatus === 'WARNING') return 'warning';
    if (this.isDailyQuotaExceeded() || d.usedPct >= 76) return 'warning';
    return 'positive';
  });

  protected safeValueToneClass = computed(() => {
    switch (this.safeTone()) {
      case 'danger':
        return 'text-danger';
      case 'warning':
        return 'text-warning';
      case 'positive':
      default:
        return 'text-positive';
    }
  });

  protected formattedSafeRemaining = computed(() => formatBRL(this.data().remainingToday));

  protected safeAllowanceText = computed(() => {
    const d = this.data();
    if (d.dailyAllowance <= 0) {
      return 'teto diário zerado pela meta';
    }
    if (this.isDailyQuotaExceeded()) {
      return `cota diária de ${formatBRL(d.dailyAllowance)} atingida`;
    }
    return `de ${formatBRL(d.dailyAllowance)} disponíveis`;
  });

  protected safeSpentText = computed(() => {
    const d = this.data();
    if (this.isDailyQuotaExceeded()) {
      const exceeded = Math.round((d.todayExpenses - d.dailyAllowance) * 100) / 100;
      return `${formatBRL(d.todayExpenses)} gastos hoje · ${formatBRL(exceeded)} acima da cota diária`;
    }
    if (d.dailyAllowance > 0) {
      return `${formatBRL(d.todayExpenses)} gastos hoje (${d.usedPct}%)`;
    }
    return `${formatBRL(d.todayExpenses)} gastos hoje`;
  });

  protected monthlyPoolInfo = computed(() => {
    const d = this.data();
    const pool = d.discretionaryPoolRemaining;
    if (pool >= 0) {
      return {
        toneClass: 'text-positive',
        text: `Folga de ${formatBRL(pool)} acima da meta`,
      };
    }
    if (d.healthStatus === 'CRITICAL') {
      return {
        toneClass: 'text-danger',
        text: `Déficit de ${formatBRL(Math.abs(pool))} abaixo da meta`,
      };
    }
    return {
      toneClass: 'text-warning',
      text: `Déficit de ${formatBRL(Math.abs(pool))} abaixo da meta`,
    };
  });

  protected projectedMonthInfo = computed(() => {
    const d = this.data();
    if (d.projectedEndBalance === null) return null;

    const endBalText = formatBRL(d.projectedEndBalance);
    const pctParts: string[] = [];
    if (d.projectedSavingsPercentage !== null) {
      pctParts.push(`${this.formatPct(d.projectedSavingsPercentage)}%`);
    }
    if (d.targetSavingsPercentage !== null) {
      pctParts.push(`meta ${this.formatPct(d.targetSavingsPercentage)}%`);
    }

    const toneClass =
      d.healthStatus === 'CRITICAL'
        ? 'text-danger'
        : d.healthStatus === 'WARNING'
          ? 'text-warning'
          : 'text-fg-secondary';

    return {
      endBalText,
      pctSuffix: pctParts.length === 2 ? `(${pctParts[0]} vs ${pctParts[1]})` : pctParts[0] ? `(${pctParts[0]})` : '',
      toneClass,
    };
  });

  private formatPct(value: number): string {
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
  }
}
