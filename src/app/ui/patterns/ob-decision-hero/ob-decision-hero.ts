import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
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
  reserveGoal: number;
  dailyAllowance: number;
  todayExpenses: number;
  remainingSafe: number;
  remainingRaw: number;
  usedPct: number;
  cushion: number;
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
    const d = this.data();
    if (d.minFutureBalance < 0) return 'text-danger';
    if (d.minFutureBalance < d.reserveGoal + 2500) return 'text-warning';
    return 'text-fg-secondary';
  });

  protected health = computed<{ variant: BadgeVariant; dot: DotTone; text: string }>(() => {
    const d = this.data();
    if (d.minFutureBalance < 0) {
      return {
        variant: 'danger',
        dot: 'danger',
        text: `Saldo negativo · ${formatShortDate(d.minFutureDate)}`,
      };
    }
    if (d.minFutureBalance < d.reserveGoal) {
      return {
        variant: 'warning',
        dot: 'warning',
        text: `Abaixo da meta · ${formatShortDate(d.minFutureDate)}`,
      };
    }
    return {
      variant: 'positive',
      dot: 'positive',
      text: 'Fluxo saudável',
    };
  });

  protected safeTone = computed<SafeBarTone>(() => {
    const d = this.data();
    if (d.remainingRaw < 0 || d.dailyAllowance <= 0) return 'danger';
    if (d.usedPct >= 76) return 'warning';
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

  protected formattedSafeRemaining = computed(() => formatBRL(this.data().remainingSafe));

  protected safeAllowanceText = computed(() => {
    const d = this.data();
    return d.dailyAllowance > 0
      ? `de ${formatBRL(d.dailyAllowance)} disponíveis`
      : 'teto diário zerado pela meta';
  });

  protected safeSpentText = computed(() => {
    const d = this.data();
    return `${formatBRL(d.todayExpenses)} gastos hoje (${d.usedPct}%)`;
  });

  protected cushionInfo = computed(() => {
    const cushion = this.data().cushion;
    if (cushion >= 0) {
      return {
        isDeficit: false,
        text: `Reserva protegida · +${formatBRL(cushion)} de folga`,
      };
    }
    return {
      isDeficit: true,
      text: `Déficit de ${formatBRL(Math.abs(cushion))} frente à meta`,
    };
  });
}
