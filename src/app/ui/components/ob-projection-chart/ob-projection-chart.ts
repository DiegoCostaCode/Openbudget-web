import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { DaySnapshotDTO, HealthStatus } from '../../../models/transactions';
import { ObCard } from '../ob-card/ob-card';
import { ObButton } from '../../primitives/ob-button/ob-button';
import {
  formatBRL,
  formatBRLAbs,
  formatBRLCompact,
  formatRowDate,
  formatShortDate,
  getTodayIso,
} from '../../utils/formatters';

interface ChartPoint {
  idx: number;
  x: number;
  y: number;
  day: DaySnapshotDTO;
  isToday: boolean;
  isFuture: boolean;
  net: number;
}

interface GridLineItem {
  y: number;
  label: string;
  pillW: number;
}

interface XTickItem {
  x: number;
  label: string;
  anchor: 'start' | 'middle' | 'end';
  isToday: boolean;
}

const HORIZON_TITLES: Record<string, string> = {
  '30D': 'próximos 30 dias',
  '90D': 'próximos 90 dias',
  '12M': 'próximos 12 meses',
};

@Component({
  selector: 'ob-projection-chart',
  standalone: true,
  imports: [ObCard, ObButton, LucideAngularModule],
  templateUrl: './ob-projection-chart.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block h-full',
  },
})
export class ObProjectionChart implements AfterViewInit, OnDestroy {
  days = input<DaySnapshotDTO[]>([]);
  reserveGoal = input<number>(5000);
  horizon = input<string>('30D');
  periodTitle = input<string | null>(null);
  periodShortLabel = input<string | null>(null);
  todayIso = input<string>(getTodayIso());
  minBalance = input<number | null>(null);
  minBalanceDate = input<string | null>(null);
  healthStatus = input<HealthStatus | null>(null);

  selectDay = output<string>();

  @ViewChild('chartStage')
  chartStage?: ElementRef<HTMLDivElement>;

  protected stageWidth = signal<number>(880);
  protected hoveredIdx = signal<number | null>(null);
  protected mobileInspectedIdx = signal<number | null>(null);

  private resizeObserver: ResizeObserver | null = null;
  private isPointerDragging = false;

  constructor() {
    effect(() => {
      // Limpa pontos inspecionados quando o horizonte ou os dados mudam
      this.days();
      this.horizon();
      this.hoveredIdx.set(null);
      this.mobileInspectedIdx.set(null);
    });
  }

  protected horizonTitle = computed(
    () => this.periodTitle() || HORIZON_TITLES[this.horizon()] || 'período selecionado'
  );

  protected shortLabel = computed(() => this.periodShortLabel() || this.horizon());

  protected isCompact = computed(() => this.stageWidth() < 540);
  protected svgWidth = computed(() =>
    this.isCompact() ? Math.max(300, Math.round(this.stageWidth())) : 880
  );
  protected svgHeight = computed(() => (this.isCompact() ? 288 : 244));
  protected viewBox = computed(() => `0 0 ${this.svgWidth()} ${this.svgHeight()}`);

  protected chart = computed(() => {
    const inputDays = this.days();
    if (!inputDays || inputDays.length === 0) return null;
    const rawDays = [...inputDays].sort((a, b) => a.date.localeCompare(b.date));

    const today = this.todayIso();
    const goal = this.reserveGoal();
    const isCompact = this.isCompact();
    const W = this.svgWidth();
    const H = this.svgHeight();

    const padL = isCompact ? 10 : 66;
    const padR = isCompact ? 10 : 20;
    const padT = isCompact ? 46 : 28;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    const todayIdx = rawDays.findIndex((d) => d.date === today);
    const hasToday = todayIdx >= 0;

    const backendMinDate = this.minBalanceDate();
    const backendMinBalance = this.minBalance();
    const backendMinIdx = backendMinDate ? rawDays.findIndex((d) => d.date === backendMinDate) : -1;

    let minFutureDay: DaySnapshotDTO;
    let minIdx: number;
    if (backendMinIdx >= 0 && typeof backendMinBalance === 'number' && Number.isFinite(backendMinBalance)) {
      minIdx = backendMinIdx;
      minFutureDay = { ...rawDays[backendMinIdx], balance: backendMinBalance };
    } else if (backendMinDate && typeof backendMinBalance === 'number' && Number.isFinite(backendMinBalance)) {
      minIdx = -1;
      minFutureDay = { date: backendMinDate, balance: backendMinBalance, transactions: [] };
    } else {
      const minCandidates = hasToday ? rawDays.slice(todayIdx) : rawDays;
      minFutureDay = minCandidates.reduce(
        (min, d) => (d.balance < min.balance ? d : min),
        minCandidates[0] ?? rawDays[0]
      );
      minIdx = rawDays.findIndex((d) => d.date === minFutureDay.date);
    }
    const lastDay = rawDays[rawDays.length - 1];

    const balances = rawDays.map((d) => d.balance);
    let rawMin = Math.min(...balances, goal);
    let rawMax = Math.max(...balances, goal);
    if (rawMin < 0) rawMin = Math.min(rawMin, 0);
    if (rawMax === rawMin) {
      rawMax += 1000;
      rawMin = Math.max(0, rawMin - 1000);
    }

    const span = rawMax - rawMin;
    const yMin = rawMin - span * (isCompact ? 0.16 : 0.14);
    const yMax = rawMax + span * (isCompact ? 0.11 : 0.14);

    const xFor = (i: number) =>
      padL + (i / Math.max(1, rawDays.length - 1)) * plotW;
    const yFor = (v: number) =>
      padT + (1 - (v - yMin) / (yMax - yMin)) * plotH;

    const points: ChartPoint[] = rawDays.map((d, idx) => {
      const txs = d.transactions || [];
      const inc = txs
        .filter((t) => t.type?.toUpperCase() === 'INCOME')
        .reduce((s, t) => s + (t.amount || 0), 0);
      const exp = txs
        .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
        .reduce((s, t) => s + (t.amount || 0), 0);
      return {
        idx,
        x: Math.round(xFor(idx) * 10) / 10,
        y: Math.round(yFor(d.balance) * 10) / 10,
        day: d,
        isToday: d.date === today,
        isFuture: d.date > today,
        net: Math.round((inc - exp) * 100) / 100,
      };
    });

    const linePath = (pts: ChartPoint[]) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

    let pastPts: ChartPoint[] = [];
    let futurePts: ChartPoint[] = [];
    if (hasToday) {
      pastPts = points.slice(0, todayIdx + 1);
      futurePts = points.slice(todayIdx);
    } else if (rawDays.length > 0 && rawDays[0].date > today) {
      futurePts = points;
    } else {
      pastPts = points;
    }
    const pastD = pastPts.length >= 2 ? linePath(pastPts) : '';
    const futureD = futurePts.length >= 2 ? linePath(futurePts) : '';
    const areaD =
      points.length >= 2
        ? `${linePath(points)} L ${points[points.length - 1].x} ${baseY} L ${points[0].x} ${baseY} Z`
        : '';

    const status = this.healthStatus();
    const futureColor =
      status === 'CRITICAL'
        ? '#F87171'
        : status === 'WARNING'
          ? '#F59E0B'
          : status === 'HEALTHY'
            ? '#34D399'
            : minFutureDay.balance < 0
              ? '#F87171'
              : '#34D399';

    const gridLines: GridLineItem[] = [];
    for (let t = 0; t <= 3; t++) {
      const val = yMax - ((yMax - yMin) * t) / 3;
      const y = Math.round(yFor(val) * 10) / 10;
      const label = formatBRLCompact(val);
      gridLines.push({
        y,
        label,
        pillW: Math.round(label.length * 7.2 + 10),
      });
    }

    const goalY = Math.round(yFor(goal) * 10) / 10;
    const goalLabel = `Meta ${formatBRLCompact(goal)}`;
    const goalFont = isCompact ? 11 : 10.5;
    const goalBoxH = isCompact ? 22 : 21;
    const goalBoxW = Math.max(
      isCompact ? 90 : 96,
      Math.ceil(goalLabel.length * (isCompact ? 7.6 : 7.2) + 20)
    );
    const goalBoxX = W - padR - goalBoxW;
    const goalAboveY = goalY - goalBoxH - 4;
    const goalBelowY = goalY + 4;
    const goalBoxY = isCompact
      ? goalAboveY >= padT + 2
        ? goalAboveY
        : Math.min(baseY - goalBoxH - 2, goalBelowY)
      : Math.max(padT + 2, Math.min(baseY - goalBoxH - 2, goalY - goalBoxH / 2));

    const hasZeroLine = yMin < 0 && yMax > 0;
    const zeroY = hasZeroLine ? Math.round(yFor(0) * 10) / 10 : 0;

    const todayPt = hasToday ? points[todayIdx] : null;
    const todayPillW = isCompact ? 52 : 46;
    const todayPillH = isCompact ? 22 : 19;
    const todayPillX = todayPt
      ? Math.max(padL, Math.min(W - padR - todayPillW, todayPt.x - todayPillW / 2))
      : padL;

    const minPt = (minIdx >= 0 ? points[minIdx] : null) ?? todayPt ?? points[0];
    const minValForLabel = minFutureDay.balance;
    const minText = isCompact
      ? `Mín. ${formatBRLCompact(minValForLabel)}`
      : `Menor: ${formatBRLCompact(minValForLabel)}`;
    const minFont = isCompact ? 11 : 10.5;
    const minBoxH = isCompact ? 23 : 21;
    const minBoxW = Math.max(
      isCompact ? 100 : 120,
      Math.ceil(minText.length * (isCompact ? 7.6 : 7.2) + 20)
    );
    const minLeftBound = isCompact
      ? Math.min(padL + 66, W - padR - minBoxW)
      : padL + 4;
    const minBoxX = Math.max(
      minLeftBound,
      Math.min(W - padR - minBoxW, minPt.x - minBoxW / 2)
    );
    const preferBelow = minPt.y + minBoxH + 16 < baseY;
    let minBoxY = preferBelow
      ? minPt.y + 13
      : Math.max(padT + 4, minPt.y - minBoxH - 13);
    const boxesOverlap =
      Math.abs(minBoxY - goalBoxY) < minBoxH + 6 &&
      minBoxX + minBoxW > goalBoxX - 6 &&
      minBoxX < goalBoxX + goalBoxW + 6;
    if (boxesOverlap) {
      minBoxY = preferBelow
        ? Math.max(padT + 4, minPt.y - minBoxH - 13)
        : Math.min(baseY - minBoxH - 2, minPt.y + 13);
    }
    const minColor = minPt.day.balance < 0 ? '#F87171' : '#F59E0B';

    const anchorIdx = hasToday ? todayIdx : 0;
    const midIdx = Math.round((anchorIdx + rawDays.length - 1) / 2);
    const candidateIdxs = hasToday
      ? isCompact
        ? [todayIdx, midIdx, rawDays.length - 1]
        : [0, todayIdx, midIdx, rawDays.length - 1]
      : [0, midIdx, rawDays.length - 1];
    const uniqueTickIdxs: number[] = [];
    for (const idx of Array.from(new Set(candidateIdxs)).sort((a, b) => a - b)) {
      if (uniqueTickIdxs.length === 0) {
        uniqueTickIdxs.push(idx);
        continue;
      }
      const prevIdx = uniqueTickIdxs[uniqueTickIdxs.length - 1];
      const dist = points[idx].x - points[prevIdx].x;
      if (dist >= 58) {
        uniqueTickIdxs.push(idx);
      } else if (hasToday && idx === todayIdx && prevIdx === 0) {
        uniqueTickIdxs[uniqueTickIdxs.length - 1] = idx;
      }
    }

    const xTicks: XTickItem[] = uniqueTickIdxs.map((idx, pos) => {
      const p = points[idx];
      const anchor: 'start' | 'middle' | 'end' =
        pos === 0 && p.x < padL + 28
          ? 'start'
          : pos === uniqueTickIdxs.length - 1
            ? 'end'
            : 'middle';
      return {
        x: p.x,
        label: formatShortDate(p.day.date),
        anchor,
        isToday: hasToday && idx === todayIdx,
      };
    });

    return {
      W,
      H,
      padL,
      padR,
      padT,
      baseY,
      isCompact,
      points,
      pastD,
      futureD,
      areaD,
      futureColor,
      gridLines,
      goalY,
      goalLabel,
      goalFont,
      goalBoxH,
      goalBoxW,
      goalBoxX,
      goalBoxY,
      hasZeroLine,
      zeroY,
      todayPt,
      todayPillW,
      todayPillH,
      todayPillX,
      minPt,
      minText,
      minFont,
      minBoxH,
      minBoxW,
      minBoxX,
      minBoxY,
      minColor,
      minFutureDay,
      lastDay,
      xTicks,
      strokeW: isCompact ? 3 : 2.5,
      dotR: isCompact ? 5.5 : 4.5,
      dashPattern: isCompact ? '7 5' : '6 4',
      axisFont: isCompact ? 12 : 11,
      yAxisFont: isCompact ? 11.5 : 11,
    };
  });

  protected activePoint = computed<ChartPoint | null>(() => {
    const c = this.chart();
    if (!c) return null;
    const idx = this.isCompact() ? this.mobileInspectedIdx() : this.hoveredIdx();
    if (idx === null || idx < 0 || idx >= c.points.length) return null;
    return c.points[idx];
  });

  protected desktopTooltip = computed(() => {
    if (this.isCompact()) return null;
    const c = this.chart();
    const pt = this.activePoint();
    if (!c || !pt) return null;

    const stageW = this.stageWidth() || c.W;
    const pxX = (pt.x / c.W) * stageW;
    const tipW = 224;
    const left =
      pxX + tipW + 18 > stageW
        ? Math.max(8, pxX - tipW - 14)
        : Math.min(stageW - tipW - 8, pxX + 14);

    return {
      left,
      dateLabel: formatRowDate(pt.day.date, this.todayIso()),
      tag: pt.isToday ? 'Hoje' : pt.isFuture ? 'Projetado' : 'Realizado',
      balance: formatBRL(pt.day.balance),
      balanceTone: this.balanceToneClass(pt.day.balance),
      meta: this.describeDayMeta(pt),
    };
  });

  protected mobileReadout = computed(() => {
    const c = this.chart();
    if (!c) return null;

    const inspected =
      this.mobileInspectedIdx() !== null
        ? c.points[this.mobileInspectedIdx()!] ?? null
        : null;

    if (inspected) {
      return {
        isInspecting: true as const,
        date: inspected.day.date,
        label: `${formatRowDate(inspected.day.date, this.todayIso())} · ${
          inspected.isToday ? 'Hoje' : inspected.isFuture ? 'Projetado' : 'Realizado'
        }`,
        balance: formatBRL(inspected.day.balance),
        balanceTone: this.balanceToneClass(inspected.day.balance),
        meta: this.describeDayMeta(inspected),
      };
    }

    return {
      isInspecting: false as const,
      minLabel: `Menor saldo · ${formatShortDate(c.minFutureDay.date)}`,
      minVal: formatBRL(c.minFutureDay.balance),
      minTone: this.balanceToneClass(c.minFutureDay.balance),
      endLabel: `Saldo final (${this.shortLabel()})`,
      endVal: formatBRL(c.lastDay.balance),
      endTone: c.lastDay.balance < 0 ? 'text-danger' : 'text-fg',
    };
  });

  ngAfterViewInit(): void {
    this.measureStage();
    if (typeof ResizeObserver !== 'undefined' && this.chartStage?.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => this.measureStage());
      this.resizeObserver.observe(this.chartStage.nativeElement);
    }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
  }

  remeasure(): void {
    this.measureStage();
  }

  private measureStage(): void {
    const el = this.chartStage?.nativeElement;
    if (!el) return;
    const width = el.clientWidth;
    if (width > 0) {
      this.stageWidth.set(width);
    }
  }

  protected onSvgPointerDown(event: PointerEvent): void {
    const ptIdx = this.findNearestPointIndex(event);
    if (ptIdx === null) return;

    if (this.isCompact() || event.pointerType === 'touch') {
      this.isPointerDragging = true;
      this.mobileInspectedIdx.set(ptIdx);
    } else {
      const c = this.chart();
      if (c && c.points[ptIdx]) {
        this.selectDay.emit(c.points[ptIdx].day.date);
      }
    }
  }

  protected onSvgPointerMove(event: PointerEvent): void {
    const ptIdx = this.findNearestPointIndex(event);
    if (ptIdx === null) return;

    if (this.isCompact() || event.pointerType === 'touch') {
      if (this.isPointerDragging) {
        this.mobileInspectedIdx.set(ptIdx);
      }
    } else {
      this.hoveredIdx.set(ptIdx);
    }
  }

  protected onSvgPointerUp(): void {
    this.isPointerDragging = false;
  }

  protected onSvgPointerLeave(): void {
    this.isPointerDragging = false;
    if (!this.isCompact()) {
      this.hoveredIdx.set(null);
    }
  }

  protected clearMobileInspect(): void {
    this.mobileInspectedIdx.set(null);
  }

  protected jumpToInspectedDay(date: string): void {
    this.selectDay.emit(date);
  }

  private findNearestPointIndex(event: PointerEvent): number | null {
    const c = this.chart();
    const svg = event.currentTarget as SVGSVGElement | null;
    if (!c || !svg || c.points.length === 0) return null;

    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const relX = ((event.clientX - rect.left) / rect.width) * c.W;

    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < c.points.length; i++) {
      const d = Math.abs(c.points[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private balanceToneClass(balance: number): string {
    if (balance < 0) return 'text-danger';
    return 'text-fg';
  }

  private describeDayMeta(pt: ChartPoint): string {
    const items = pt.day.transactions || [];
    if (items.length === 0) return 'Sem lançamentos neste dia';
    if (items.length === 1) {
      const it = items[0];
      const sign = it.type?.toUpperCase() === 'INCOME' ? '+' : '-';
      return `${it.description} (${sign} ${formatBRLAbs(it.amount)})`;
    }
    const sign = pt.net >= 0 ? '+' : '-';
    return `${items.length} lançamentos · ${sign} ${formatBRLAbs(pt.net)}`;
  }
}
