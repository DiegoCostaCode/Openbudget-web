import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { DaySnapshotDTO } from '../../../models/transactions';
import { FinancialHealthTelemetry } from '../../../models/telemetry';

interface ChartPoint {
  x: number;
  y: number;
  date: string;
  balance: number;
  label: string;
}

interface YAxisLabel {
  y: number;
  text: string;
}

interface TMarker {
  x: number;
  label: string;
  subLabel: string;
  isToday: boolean;
}

@Component({
  selector: 'ob-projection-watermark-chart',
  standalone: true,
  imports: [CommonModule, DecimalPipe],
  templateUrl: './ob-projection-watermark-chart.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObProjectionWatermarkChart {
  days = input.required<DaySnapshotDTO[]>();
  telemetry = input.required<FinancialHealthTelemetry>();

  private readonly svgWidth = 1100;
  private readonly svgHeight = 240;
  private readonly plotLeft = 60;
  private readonly plotRight = 1060;
  private readonly plotTop = 30;
  private readonly plotBottom = 200;

  protected todayStr = computed(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  protected bounds = computed(() => {
    const list = this.days();
    const target = this.telemetry().savingsGoalAmount;
    if (!list || list.length === 0) {
      return { min: 0, max: Math.max(10000, target * 1.5) };
    }

    const balances = list.map((d) => d.balance);
    const minVal = Math.min(0, ...balances);
    const maxVal = Math.max(target * 1.25, ...balances, 1000);
    // Adiciona headroom no topo
    const headroom = (maxVal - minVal) * 0.1;
    return { min: minVal, max: maxVal + headroom };
  });

  private getY(balance: number): number {
    const { min, max } = this.bounds();
    const range = max - min || 1;
    const norm = (balance - min) / range;
    return this.plotBottom - norm * (this.plotBottom - this.plotTop);
  }

  private getX(index: number, total: number): number {
    if (total <= 1) return this.plotLeft;
    return this.plotLeft + (index / (total - 1)) * (this.plotRight - this.plotLeft);
  }

  protected watermarkY = computed(() => {
    const target = this.telemetry().savingsGoalAmount;
    return this.getY(target);
  });

  protected zeroY = computed(() => {
    return this.getY(0);
  });

  // Polyline de projeção
  protected polylinePoints = computed(() => {
    const list = this.days();
    if (!list || list.length === 0) return '';
    return list
      .map((d, i) => `${this.getX(i, list.length).toFixed(1)},${this.getY(d.balance).toFixed(1)}`)
      .join(' ');
  });

  // Polígono sombreado da zona segura (área entre a linha de projeção e a linha d'água)
  protected safeAreaPolygon = computed(() => {
    const list = this.days();
    if (!list || list.length === 0) return '';
    const points = list.map(
      (d, i) => `${this.getX(i, list.length).toFixed(1)},${this.getY(d.balance).toFixed(1)}`
    );
    const wy = this.watermarkY().toFixed(1);
    const firstX = this.getX(0, list.length).toFixed(1);
    const lastX = this.getX(list.length - 1, list.length).toFixed(1);

    return `${points.join(' ')} ${lastX},${wy} ${firstX},${wy}`;
  });

  // Linhas de grade horizontal
  protected yAxisLabels = computed<YAxisLabel[]>(() => {
    const { min, max } = this.bounds();
    const range = max - min;
    const steps = [1, 0.75, 0.5, 0.25];
    return steps.map((s) => {
      const val = min + range * s;
      return {
        y: this.getY(val),
        text: `R$ ${(val / 1000).toFixed(1)}k`,
      };
    });
  });

  // Marcadores de tempo (T-5, HOJE T0, T+5, etc.)
  protected tMarkers = computed<TMarker[]>(() => {
    const list = this.days();
    if (!list || list.length === 0) return [];

    const todayIdx = list.findIndex((d) => d.date === this.todayStr());
    const validTodayIdx = todayIdx !== -1 ? todayIdx : 0;
    const markers: TMarker[] = [];

    // T-5 (ou início)
    if (validTodayIdx >= 5) {
      const idx = validTodayIdx - 5;
      markers.push({
        x: this.getX(idx, list.length),
        label: `T-5 (${this.formatDayMonth(list[idx].date)})`,
        subLabel: '',
        isToday: false,
      });
    } else if (validTodayIdx > 0) {
      markers.push({
        x: this.getX(0, list.length),
        label: `T-${validTodayIdx} (${this.formatDayMonth(list[0].date)})`,
        subLabel: '',
        isToday: false,
      });
    }

    // HOJE (T0)
    markers.push({
      x: this.getX(validTodayIdx, list.length),
      label: 'HOJE (T0)',
      subLabel: this.formatDayMonth(list[validTodayIdx].date),
      isToday: true,
    });

    // T+5
    if (validTodayIdx + 5 < list.length) {
      const idx = validTodayIdx + 5;
      markers.push({
        x: this.getX(idx, list.length),
        label: `T+5 (${this.formatDayMonth(list[idx].date)})`,
        subLabel: '',
        isToday: false,
      });
    }

    // T+15
    if (validTodayIdx + 15 < list.length) {
      const idx = validTodayIdx + 15;
      markers.push({
        x: this.getX(idx, list.length),
        label: `T+15 (${this.formatDayMonth(list[idx].date)})`,
        subLabel: '',
        isToday: false,
      });
    }

    // T+25 ou final
    if (list.length - 1 > validTodayIdx + 15) {
      const idx = list.length - 1;
      const offset = idx - validTodayIdx;
      markers.push({
        x: this.getX(idx, list.length),
        label: `T+${offset} (${this.formatDayMonth(list[idx].date)})`,
        subLabel: '',
        isToday: false,
      });
    }

    return markers;
  });

  // Ponto de HOJE
  protected todayPoint = computed<ChartPoint | null>(() => {
    const list = this.days();
    if (!list || list.length === 0) return null;
    const idx = list.findIndex((d) => d.date === this.todayStr());
    const validIdx = idx !== -1 ? idx : 0;
    const d = list[validIdx];
    return {
      x: this.getX(validIdx, list.length),
      y: this.getY(d.balance),
      date: d.date,
      balance: d.balance,
      label: `HOJE: R$ ${d.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    };
  });

  // Ponto mínimo projetado futuro
  protected minProjectedPoint = computed<ChartPoint | null>(() => {
    const list = this.days();
    if (!list || list.length === 0) return null;
    const todayIdx = list.findIndex((d) => d.date === this.todayStr());
    const future = list.slice(todayIdx !== -1 ? todayIdx : 0);
    if (future.length === 0) return null;

    let minDay = future[0];
    let minIdx = todayIdx !== -1 ? todayIdx : 0;
    future.forEach((d, i) => {
      if (d.balance < minDay.balance) {
        minDay = d;
        minIdx = (todayIdx !== -1 ? todayIdx : 0) + i;
      }
    });

    return {
      x: this.getX(minIdx, list.length),
      y: this.getY(minDay.balance),
      date: minDay.date,
      balance: minDay.balance,
      label: `VALE: R$ ${minDay.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    };
  });

  // Resumo da janela fiscal
  protected periodRangeText = computed(() => {
    const list = this.days();
    if (!list || list.length === 0) return 'JANELA: T-0 ATÉ T+0';
    const todayIdx = list.findIndex((d) => d.date === this.todayStr());
    const pastDays = todayIdx !== -1 ? todayIdx : 0;
    const futureDays = list.length - 1 - pastDays;
    return `JANELA: T-${pastDays} ATÉ T+${futureDays} // RESOLUÇÃO DIÁRIA`;
  });

  private formatDayMonth(iso: string): string {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}`;
    }
    return iso;
  }
}
