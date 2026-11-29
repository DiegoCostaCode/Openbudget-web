import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { DaySnapshotDTO } from '../../../models/transactions';
import { DecisionHeroData } from '../../patterns/ob-decision-hero/ob-decision-hero';
import { UpcomingBillItem } from '../ob-upcoming-list/ob-upcoming-list';
import { CategorySpendItem } from '../ob-category-bars/ob-category-bars';
import { ObDot, DotTone } from '../../primitives/ob-dot/ob-dot';
import { ObButton } from '../../primitives/ob-button/ob-button';
import {
  formatBRL,
  formatBRLCompact,
  formatDueLabel,
  formatShortDate,
  getTodayIso,
} from '../../utils/formatters';

interface SparkPoint {
  x: number;
  y: number;
  day: DaySnapshotDTO;
}

@Component({
  selector: 'ob-overview-mini',
  standalone: true,
  imports: [LucideAngularModule, ObDot, ObButton],
  templateUrl: './ob-overview-mini.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
})
export class ObOverviewMini {
  hero = input.required<DecisionHeroData>();
  days = input<DaySnapshotDTO[]>([]);
  todayIso = input<string>(getTodayIso());
  periodShortLabel = input<string>('30D');
  nextUpcoming = input<UpcomingBillItem | null>(null);
  topCategory = input<CategorySpendItem | null>(null);

  expand = output<void>();
  adjustGoal = output<void>();

  protected formattedBalance = computed(() => formatBRL(this.hero().todayBalance));
  protected formattedInflow = computed(() =>
    this.hero().periodInflow > 0 ? `+ ${formatBRLCompact(this.hero().periodInflow)}` : 'R$ 0'
  );
  protected formattedOutflow = computed(() =>
    this.hero().periodOutflow > 0 ? `- ${formatBRLCompact(this.hero().periodOutflow)}` : 'R$ 0'
  );

  protected health = computed<{ tone: DotTone; textClass: string; text: string }>(() => {
    switch (this.hero().healthStatus) {
      case 'CRITICAL':
        return {
          tone: 'danger',
          textClass: 'text-danger',
          text: 'Mês no vermelho',
        };
      case 'WARNING':
        return {
          tone: 'warning',
          textClass: 'text-warning',
          text: 'Atenção na meta',
        };
      case 'HEALTHY':
      default:
        return {
          tone: 'positive',
          textClass: 'text-positive',
          text: 'Fluxo saudável',
        };
    }
  });

  protected safeTone = computed<'positive' | 'warning' | 'danger'>(() => {
    const h = this.hero();
    if (h.healthStatus === 'CRITICAL') return 'danger';
    if (h.healthStatus === 'WARNING') return 'warning';
    const exceeded = h.dailyAllowance > 0 && h.todayExpenses > h.dailyAllowance;
    if (exceeded || h.usedPct >= 76) return 'warning';
    return 'positive';
  });

  protected safeValueClass = computed(() => {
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

  protected safeBarClass = computed(() => {
    switch (this.safeTone()) {
      case 'danger':
        return 'bg-danger';
      case 'warning':
        return 'bg-warning';
      case 'positive':
      default:
        return 'bg-positive';
    }
  });

  protected formattedSafeRemaining = computed(() => formatBRL(this.hero().remainingToday));
  protected goalCompact = computed(() => formatBRLCompact(this.hero().reserveGoal));

  protected minLabelText = computed(() => `Mín. ${formatBRLCompact(this.hero().minFutureBalance)}`);
  protected minLabelClass = computed(() => {
    return this.hero().minFutureBalance < 0 ? 'text-danger' : 'text-fg-secondary';
  });

  protected nextBillInfo = computed(() => {
    const item = this.nextUpcoming();
    if (!item) {
      return {
        hasItem: false,
        dueText: 'Sem vencimentos',
        isSoon: false,
        name: 'Nenhuma conta futura',
        amountText: '—',
      };
    }
    return {
      hasItem: true,
      dueText: `${formatDueLabel(item.daysUntil)} · ${formatShortDate(item.date)}`,
      isSoon: item.daysUntil <= 3,
      name: item.description,
      amountText: `- ${formatBRLCompact(item.amount)}`,
    };
  });

  protected topCategoryText = computed(() => {
    const top = this.topCategory();
    if (top && this.hero().periodOutflow > 0) {
      return `Top saída: ${top.name} (${top.pct}%)`;
    }
    return `Sem saídas em ${this.periodShortLabel()}`;
  });

  protected sparkline = computed(() => {
    const rawDays = this.days();
    if (!rawDays || rawDays.length === 0) return null;

    const days = [...rawDays].sort((a, b) => a.date.localeCompare(b.date));
    const h = this.hero();
    const today = this.todayIso();
    const goal = h.reserveGoal;

    const W = 184;
    const H = 34;
    const padX = 4;
    const padY = 5;
    const plotW = W - padX * 2;
    const plotH = H - padY * 2;
    const baseY = H - 2;

    const balances = days.map((d) => d.balance);
    let rawMin = Math.min(...balances, goal);
    let rawMax = Math.max(...balances, goal);
    if (rawMin < 0) rawMin = Math.min(rawMin, 0);
    if (rawMax === rawMin) {
      rawMax += 1000;
      rawMin = Math.max(0, rawMin - 1000);
    }
    const span = rawMax - rawMin;
    const yMin = rawMin - span * 0.12;
    const yMax = rawMax + span * 0.12;

    const xFor = (i: number) => padX + (i / Math.max(1, days.length - 1)) * plotW;
    const yFor = (v: number) => padY + (1 - (v - yMin) / (yMax - yMin)) * plotH;

    const pts: SparkPoint[] = days.map((d, idx) => ({
      x: Math.round(xFor(idx) * 10) / 10,
      y: Math.round(yFor(d.balance) * 10) / 10,
      day: d,
    }));

    const todayIdx = days.findIndex((d) => d.date === today);
    const hasToday = todayIdx >= 0;
    const minIdx = days.findIndex((d) => d.date === h.minFutureDate);

    const futureColor =
      h.healthStatus === 'CRITICAL'
        ? '#F87171'
        : h.healthStatus === 'WARNING'
          ? '#F59E0B'
          : '#34D399';
    const minColor = h.minFutureBalance < 0 ? '#F87171' : '#F59E0B';

    let pastPts: SparkPoint[] = [];
    let futurePts: SparkPoint[] = [];
    if (hasToday) {
      pastPts = pts.slice(0, todayIdx + 1);
      futurePts = pts.slice(todayIdx);
    } else if (days[0].date > today) {
      futurePts = pts;
    } else {
      pastPts = pts;
    }

    const linePath = (arr: SparkPoint[]) =>
      arr.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

    const pastD = pastPts.length >= 2 ? linePath(pastPts) : '';
    const futureD = futurePts.length >= 2 ? linePath(futurePts) : '';
    const areaD =
      pts.length >= 2
        ? `${linePath(pts)} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`
        : '';

    const goalY = Math.round(yFor(goal) * 10) / 10;
    const todayPt = hasToday ? pts[todayIdx] : null;
    const minPt = (minIdx >= 0 ? pts[minIdx] : null) ?? todayPt ?? pts[0];

    return {
      W,
      H,
      padX,
      baseY,
      goalY,
      futureColor,
      minColor,
      pastD,
      futureD,
      areaD,
      todayPt,
      minPt,
    };
  });
}
