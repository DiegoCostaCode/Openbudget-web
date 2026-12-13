import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { LucideAngularModule } from 'lucide-angular';
import { Transactions } from '../../services/transactions';
import { Recurrences } from '../../services/recurrences';
import { TelemetryService } from '../../services/telemetry';
import { AuthSessionState } from '../../services/auth-session-state';
import {
  CustomPeriodState,
  HorizonKey,
  MobileTab,
  PreferencesService,
} from '../../services/preferences';
import { Toast } from '../../services/toast';
import {
  DaySnapshotDTO,
  HealthStatus,
  ProjectionSnapshotDTO,
  ProjectionSummaryDTO,
  TransactionDTO,
  resolveTransactionCategoryName,
} from '../../models/transactions';
import { RecurrenceDTO } from '../../models/recurrences';
import { ObAppHeader } from '../../ui/patterns/ob-app-header/ob-app-header';
import {
  ObDecisionHero,
  DecisionHeroData,
} from '../../ui/patterns/ob-decision-hero/ob-decision-hero';
import { ObOverviewMini } from '../../ui/components/ob-overview-mini/ob-overview-mini';
import { ObCustomPeriodBar } from '../../ui/components/ob-custom-period-bar/ob-custom-period-bar';
import { ObProjectionChart } from '../../ui/components/ob-projection-chart/ob-projection-chart';
import {
  ObUpcomingList,
  UpcomingBillItem,
} from '../../ui/components/ob-upcoming-list/ob-upcoming-list';
import {
  ObCategoryBars,
  CategorySpendItem,
} from '../../ui/components/ob-category-bars/ob-category-bars';
import { ObLedger } from '../../ui/patterns/ob-ledger/ob-ledger';
import { ObRecurrencesPanel } from '../../ui/patterns/ob-recurrences-panel/ob-recurrences-panel';
import { ObMobileBottomNav } from '../../ui/patterns/ob-mobile-bottom-nav/ob-mobile-bottom-nav';
import { ObCard } from '../../ui/components/ob-card/ob-card';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { TransactionForm } from '../../components/transaction-form/transaction-form';
import { RecurrenceModal } from '../../components/recurrence-modal/recurrence-modal';
import { SavingsTargetModal } from '../../components/savings-target-modal/savings-target-modal';
import { CustomPeriodModal } from '../../components/custom-period-modal/custom-period-modal';
import { RequiredInfoModal } from '../../components/required-info-modal/required-info-modal';
import {
  addDaysIso,
  diffDaysIso,
  formatBRL,
  formatFullDate,
  formatMonthLong,
  formatMonthShort,
  formatShortDate,
  getMonthRange,
  getTodayIso,
  shiftMonth,
} from '../../ui/utils/formatters';

const CHART_PAST_DAYS = 5;

const HORIZON_TITLES: Record<string, string> = {
  '30D': 'próximos 30 dias',
  '90D': 'próximos 90 dias',
  '12M': 'próximos 12 meses',
};

export interface ResolvedPeriodBounds {
  isCustom: boolean;
  mode: 'rolling' | 'month' | 'range';
  startISO: string;
  endISO: string;
  shortLabel: string;
  longTitle: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    LucideAngularModule,
    ObAppHeader,
    ObDecisionHero,
    ObOverviewMini,
    ObCustomPeriodBar,
    ObProjectionChart,
    ObUpcomingList,
    ObCategoryBars,
    ObLedger,
    ObRecurrencesPanel,
    ObMobileBottomNav,
    ObCard,
    ObButton,
    TransactionForm,
    RecurrenceModal,
    SavingsTargetModal,
    CustomPeriodModal,
    RequiredInfoModal,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit, OnDestroy {
  private transactionsService = inject(Transactions);
  private recurrencesService = inject(Recurrences);
  protected telemetryService = inject(TelemetryService);
  protected preferences = inject(PreferencesService);
  protected sessionState = inject(AuthSessionState);
  private toast = inject(Toast);

  @ViewChild(ObLedger)
  ledgerComponent?: ObLedger;

  @ViewChild(ObProjectionChart)
  projectionChartComponent?: ObProjectionChart;

  days = signal<DaySnapshotDTO[]>([]);
  summary = signal<ProjectionSummaryDTO | null>(null);
  recurrences = signal<RecurrenceDTO[]>([]);
  isLoading = signal(true);
  deletingTxId = signal<string | null>(null);

  // Preferências persistidas em localStorage (openbudget:preferences:v1)
  activePeriod = signal<string>(this.preferences.horizon());
  customPeriod = signal<CustomPeriodState>(this.preferences.customPeriod());
  onlyActiveDays = signal<boolean>(this.preferences.onlyActiveDays());
  overviewCompact = signal<boolean>(this.preferences.overviewCompact());
  activeDate = signal<string | null>(this.preferences.activeDate());
  activeMobileTab = signal<MobileTab>(this.preferences.mobileTab());

  // Modal de Transação
  isModalOpen = signal(false);
  modalDate = signal<string | null>(null);
  modalType = signal<'INCOME' | 'EXPENSE'>('EXPENSE');
  modalEntryMode = signal<'SINGLE' | 'RECURRING'>('SINGLE');
  editingTransaction = signal<TransactionDTO | null>(null);

  // Modal de Recorrências (Desktop)
  isRecurrenceModalOpen = signal(false);

  // Modal de Ajuste da Meta de Reserva
  isSavingsModalOpen = signal(false);

  // Modal de Período Personalizado
  isPeriodModalOpen = signal(false);

  // Popup bloqueante de verificação obrigatória (Handoff 2.3)
  protected isRequiredInfoBlocking = computed(() => this.sessionState.hasPendingRequirements());

  protected readonly todayStr = getTodayIso();
  private projectionSub?: Subscription;
  private readonly projectionCache = new Map<string, ProjectionSnapshotDTO>();
  private pendingRevealDate: { date: string; flash: boolean; focus: boolean; block: ScrollLogicalPosition } | null = null;

  constructor() {
    // Carrega projeção SOMENTE quando horizonte (ou customPeriod em modo CUSTOM) mudar e não houver pendência obrigatória
    effect(() => {
      const blocked = this.isRequiredInfoBlocking();
      const period = this.activePeriod();
      const cp = period === 'CUSTOM' ? this.customPeriod() : untracked(() => this.customPeriod());
      untracked(() => {
        this.preferences.setHorizon(period as HorizonKey);
        if (blocked) {
          this.isLoading.set(false);
          return;
        }
        this.loadData(period, cp);
      });
    });

    // Persiste preferências operacionais imediatamente sem vazar dependências reativas
    effect(() => {
      const val = this.onlyActiveDays();
      untracked(() => this.preferences.setOnlyActiveDays(val));
    });

    effect(() => {
      const val = this.overviewCompact();
      untracked(() => this.preferences.setOverviewCompact(val));
    });

    effect(() => {
      const val = this.activeDate();
      untracked(() => this.preferences.setActiveDate(val));
    });

    effect(() => {
      const val = this.activeMobileTab();
      untracked(() => this.preferences.setMobileTab(val));
    });
  }

  ngOnInit(): void {
    if (!this.isRequiredInfoBlocking()) {
      this.loadRecurrences();
    }
  }

  protected onRequiredInfoVerified(): void {
    this.loadRecurrences();
  }

  ngOnDestroy(): void {
    this.projectionSub?.unsubscribe();
  }

  protected activeRecurrenceCount = computed(
    () => this.recurrences().filter((r) => r.active !== false).length
  );

  protected periodBounds = computed<ResolvedPeriodBounds>(() => {
    const period = this.activePeriod();
    if (period === 'CUSTOM') {
      const cp = this.customPeriod();
      if (cp.mode === 'month') {
        const { startISO, endISO } = getMonthRange(cp.month);
        return {
          isCustom: true,
          mode: 'month',
          startISO,
          endISO,
          shortLabel: formatMonthShort(cp.month),
          longTitle: formatMonthLong(cp.month),
        };
      }
      return {
        isCustom: true,
        mode: 'range',
        startISO: cp.startDate,
        endISO: cp.endDate,
        shortLabel: `${formatShortDate(cp.startDate)}–${formatShortDate(cp.endDate)}`,
        longTitle: `${formatFullDate(cp.startDate)} a ${formatFullDate(cp.endDate)}`,
      };
    }

    const futureDays = this.getDaysForPeriod(period);
    return {
      isCustom: false,
      mode: 'rolling',
      startISO: addDaysIso(this.todayStr, -CHART_PAST_DAYS),
      endISO: addDaysIso(this.todayStr, futureDays),
      shortLabel: period,
      longTitle: HORIZON_TITLES[period] || 'próximos 30 dias',
    };
  });

  protected reserveGoal = computed(() => {
    const backendGoal = this.summary()?.targetSavingsAmount;
    if (typeof backendGoal === 'number' && Number.isFinite(backendGoal) && backendGoal >= 0) {
      return Math.round(backendGoal * 100) / 100;
    }
    return this.telemetryService.reserveGoalAmount();
  });

  protected totalMonthlyIncome = computed(() => {
    const income = this.summary()?.totalMonthlyIncome;
    return typeof income === 'number' && Number.isFinite(income) && income >= 0 ? income : 0;
  });

  protected horizonDaysCount = computed(() => {
    const bounds = this.periodBounds();
    if (bounds.isCustom) {
      return Math.max(1, diffDaysIso(bounds.startISO, bounds.endISO) + 1);
    }
    return this.getDaysForPeriod(this.activePeriod());
  });

  protected sortedDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.days();
    if (!list || list.length === 0) return [];
    return [...list].sort((a, b) => a.date.localeCompare(b.date));
  });

  // Dias do extrato: respeita o intervalo exato (móvel ou personalizado)
  protected ledgerDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.sortedDays();
    if (list.length === 0) return [];
    const bounds = this.periodBounds();
    if (bounds.isCustom) {
      const ranged = list.filter((d) => d.date >= bounds.startISO && d.date <= bounds.endISO);
      return ranged.length > 0 ? ranged : list;
    }
    const clamped = list.filter((d) => d.date <= bounds.endISO);
    return clamped.length > 0 ? clamped : list;
  });

  // Dias do gráfico: 5 dias realizados anteriores + horizonte (ou intervalo exato se CUSTOM)
  protected chartDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.sortedDays();
    if (list.length === 0) return [];
    const bounds = this.periodBounds();
    const windowed = list.filter((d) => d.date >= bounds.startISO && d.date <= bounds.endISO);
    return windowed.length > 0 ? windowed : this.ledgerDays();
  });

  // Dias considerados para fallbacks defensivos caso o summary omita campos de período
  protected statsDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.ledgerDays();
    if (list.length === 0) return [];
    const bounds = this.periodBounds();
    if (bounds.isCustom) return list;
    const fut = list.filter((d) => d.date >= this.todayStr && d.date <= bounds.endISO);
    return fut.length > 0 ? fut : list;
  });

  protected todayDay = computed<DaySnapshotDTO | null>(() => {
    const list = this.sortedDays();
    if (list.length === 0) return null;
    const exact = list.find((d) => d.date === this.todayStr);
    if (exact) return exact;
    const past = list.filter((d) => d.date <= this.todayStr);
    if (past.length > 0) return past[past.length - 1];
    return list[0];
  });

  protected currentBalance = computed(() => {
    const sum = this.summary();
    if (typeof sum?.todayBalance === 'number' && Number.isFinite(sum.todayBalance)) {
      return sum.todayBalance;
    }
    return this.todayDay()?.balance ?? 0;
  });

  protected totalIncome = computed(() => {
    const sum = this.summary();
    if (typeof sum?.periodInflow === 'number' && Number.isFinite(sum.periodInflow)) {
      return sum.periodInflow;
    }
    return this.statsDays().reduce((acc, day) => {
      const inc = (day.transactions || [])
        .filter((t) => t.type?.toUpperCase() === 'INCOME')
        .reduce((s, t) => s + (t.amount || 0), 0);
      return acc + inc;
    }, 0);
  });

  protected totalExpense = computed(() => {
    const sum = this.summary();
    if (typeof sum?.periodOutflow === 'number' && Number.isFinite(sum.periodOutflow)) {
      return sum.periodOutflow;
    }
    return this.statsDays().reduce((acc, day) => {
      const exp = (day.transactions || [])
        .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
        .reduce((s, t) => s + (t.amount || 0), 0);
      return acc + exp;
    }, 0);
  });

  protected minFutureDay = computed<DaySnapshotDTO | null>(() => {
    const sum = this.summary();
    if (
      typeof sum?.minBalance === 'number' &&
      Number.isFinite(sum.minBalance) &&
      sum.minBalanceDate
    ) {
      return { date: sum.minBalanceDate, balance: sum.minBalance, transactions: [] };
    }
    const candidates = this.statsDays();
    if (candidates.length === 0) return null;
    return candidates.reduce((min, d) => (d.balance < min.balance ? d : min), candidates[0]);
  });

  protected heroData = computed<DecisionHeroData>(() => {
    const sum = this.summary();
    const todayBalance = this.currentBalance();
    const periodInflow = this.totalIncome();
    const periodOutflow = this.totalExpense();
    const minFut = this.minFutureDay();
    const reserveGoal = this.reserveGoal();
    const bounds = this.periodBounds();

    const healthStatus: HealthStatus =
      sum?.healthStatus === 'HEALTHY' ||
      sum?.healthStatus === 'WARNING' ||
      sum?.healthStatus === 'CRITICAL'
        ? sum.healthStatus
        : todayBalance < 0
          ? 'CRITICAL'
          : 'HEALTHY';

    const dailyAllowance =
      typeof sum?.safeDailyAllowance === 'number' && Number.isFinite(sum.safeDailyAllowance)
        ? Math.max(0, Math.round(sum.safeDailyAllowance * 100) / 100)
        : 0;

    const todayExpenses =
      typeof sum?.spentToday === 'number' && Number.isFinite(sum.spentToday)
        ? Math.max(0, Math.round(sum.spentToday * 100) / 100)
        : 0;

    const remainingToday =
      typeof sum?.remainingToday === 'number' && Number.isFinite(sum.remainingToday)
        ? Math.max(0, Math.round(sum.remainingToday * 100) / 100)
        : 0;

    const discretionaryPoolRemaining =
      typeof sum?.discretionaryPoolRemaining === 'number' &&
      Number.isFinite(sum.discretionaryPoolRemaining)
        ? Math.round(sum.discretionaryPoolRemaining * 100) / 100
        : 0;

    const projectedEndBalance =
      typeof sum?.projectedEndBalance === 'number' && Number.isFinite(sum.projectedEndBalance)
        ? Math.round(sum.projectedEndBalance * 100) / 100
        : null;

    const projectedSavingsPercentage =
      typeof sum?.projectedSavingsPercentage === 'number' &&
      Number.isFinite(sum.projectedSavingsPercentage)
        ? sum.projectedSavingsPercentage
        : null;

    const targetSavingsPercentage =
      typeof sum?.targetSavingsPercentage === 'number' &&
      Number.isFinite(sum.targetSavingsPercentage)
        ? sum.targetSavingsPercentage
        : null;

    const daysRemainingInMonth =
      typeof sum?.daysRemainingInMonth === 'number' && Number.isFinite(sum.daysRemainingInMonth)
        ? sum.daysRemainingInMonth
        : null;

    const usedPct =
      dailyAllowance > 0
        ? Math.min(100, Math.round((todayExpenses / dailyAllowance) * 100))
        : todayExpenses > 0
          ? 100
          : 0;

    return {
      todayIso: this.todayStr,
      horizon: bounds.shortLabel,
      todayBalance,
      periodInflow,
      periodOutflow,
      minFutureDate: minFut?.date ?? this.todayStr,
      minFutureBalance: minFut?.balance ?? todayBalance,
      healthStatus,
      reserveGoal,
      targetSavingsPercentage,
      projectedEndBalance,
      projectedSavingsPercentage,
      discretionaryPoolRemaining,
      daysRemainingInMonth,
      dailyAllowance,
      todayExpenses,
      remainingToday,
      usedPct,
    };
  });

  protected upcomingBills = computed<UpcomingBillItem[]>(() => {
    const sum = this.summary();
    if (Array.isArray(sum?.upcoming)) {
      return sum.upcoming.map((u, idx) => ({
        id: u.id || `up-${idx}`,
        description: u.description,
        date: u.date,
        amount: u.amount,
        daysUntil: u.daysUntil,
      }));
    }

    const items: UpcomingBillItem[] = [];
    for (const day of this.ledgerDays()) {
      const daysUntil = diffDaysIso(this.todayStr, day.date);
      if (daysUntil <= 0) continue;
      for (const tx of day.transactions || []) {
        if (tx.type?.toUpperCase() === 'EXPENSE') {
          items.push({
            id: tx.id,
            description: tx.description,
            date: day.date,
            amount: tx.amount,
            daysUntil,
          });
        }
      }
    }
    return items;
  });

  protected topCategories = computed<CategorySpendItem[]>(() => {
    const sum = this.summary();
    if (Array.isArray(sum?.categories)) {
      return sum.categories;
    }

    const map = new Map<string, number>();
    let total = 0;

    for (const day of this.statsDays()) {
      for (const tx of day.transactions || []) {
        if (tx.type?.toUpperCase() === 'EXPENSE') {
          const name = resolveTransactionCategoryName(tx);
          const amt = tx.amount || 0;
          map.set(name, (map.get(name) ?? 0) + amt);
          total += amt;
        }
      }
    }

    if (total <= 0) return [];

    return Array.from(map.entries())
      .map(([name, catSum]) => ({
        name,
        total: Math.round(catSum * 100) / 100,
        pct: Math.round((catSum / total) * 100),
      }))
      .sort((a, b) => b.total - a.total);
  });

  protected nextUpcomingBill = computed<UpcomingBillItem | null>(
    () => this.upcomingBills()[0] ?? null
  );

  protected leadingCategory = computed<CategorySpendItem | null>(
    () => this.topCategories()[0] ?? null
  );

  protected isPeriodEnded = computed(() => this.periodBounds().endISO <= this.todayStr);

  private getDaysForPeriod(period: string): number {
    switch (period) {
      case '30D':
        return 30;
      case '90D':
        return 90;
      case '12M':
        return 365;
      default:
        return 30;
    }
  }

  private getCacheKey(period: string, cp: CustomPeriodState): string {
    return period === 'CUSTOM'
      ? `CUSTOM:${cp.startDate}:${cp.endDate}`
      : `ROLLING:${this.getDaysForPeriod(period)}`;
  }

  private applyProjection(projection: ProjectionSnapshotDTO | null): void {
    const receivedDays = projection?.days || [];
    const receivedSummary = projection?.summary ?? null;
    this.days.set(receivedDays);
    this.summary.set(receivedSummary);

    if (receivedSummary) {
      this.telemetryService.syncSavingsTargetFromBackend(
        receivedSummary.targetSavingsPercentage,
        receivedSummary.targetSavingsAmount
      );
    }

    this.isLoading.set(false);

    if (this.pendingRevealDate) {
      const pending = this.pendingRevealDate;
      this.pendingRevealDate = null;
      setTimeout(() => {
        this.ledgerComponent?.revealActiveDate(pending.date, {
          flash: pending.flash,
          focus: pending.focus,
          block: pending.block,
        });
      }, 40);
    }
  }

  loadData(
    period: string = this.activePeriod(),
    cp: CustomPeriodState = this.customPeriod(),
    forceRefresh = false
  ): void {
    const cacheKey = this.getCacheKey(period, cp);
    if (!forceRefresh) {
      const cached = this.projectionCache.get(cacheKey);
      if (cached) {
        this.projectionSub?.unsubscribe();
        this.applyProjection(cached);
        return;
      }
    }

    this.projectionSub?.unsubscribe();
    this.isLoading.set(true);

    const request$ =
      period === 'CUSTOM'
        ? this.transactionsService.generateView({
            startDate: cp.startDate,
            endDate: cp.endDate,
          })
        : this.transactionsService.generateView(this.getDaysForPeriod(period));

    this.projectionSub = request$.subscribe({
      next: (projection) => {
        if (projection) {
          this.projectionCache.set(cacheKey, projection);
        }
        this.applyProjection(projection);
      },
      error: (err) => {
        console.error('Falha ao carregar projeção:', err);
        this.isLoading.set(false);
      },
    });
  }

  private invalidateProjectionCache(): void {
    this.projectionCache.clear();
  }

  loadRecurrences(): void {
    this.recurrencesService.findAll().subscribe({
      next: (list) => this.recurrences.set(list || []),
      error: (err) => console.error('Falha ao carregar recorrências:', err),
    });
  }

  // Modo Miniatura <-> Expandido
  setOverviewCompact(compact: boolean): void {
    this.overviewCompact.set(compact);
    if (!compact) {
      setTimeout(() => {
        this.projectionChartComponent?.remeasure();
        this.ledgerComponent?.checkInfiniteScroll();
      }, 40);
    } else {
      setTimeout(() => {
        this.ledgerComponent?.checkInfiniteScroll();
      }, 40);
    }
  }

  // Navegação de período personalizado (Mês)
  onSelectMonth(ym: string): void {
    const { startISO, endISO } = getMonthRange(ym);
    const next: CustomPeriodState = {
      mode: 'month',
      month: ym,
      startDate: startISO,
      endDate: endISO,
    };
    this.customPeriod.set(next);
    this.preferences.setCustomPeriod(next);
    if (this.activePeriod() !== 'CUSTOM') {
      this.activePeriod.set('CUSTOM');
    }
  }

  onStepMonth(delta: number): void {
    const cp = this.customPeriod();
    const baseYm = cp.mode === 'month' ? cp.month : cp.startDate.slice(0, 7);
    this.onSelectMonth(shiftMonth(baseYm, delta));
  }

  onBackToFullMonth(): void {
    const cp = this.customPeriod();
    this.onSelectMonth(cp.startDate.slice(0, 7));
  }

  openPeriodModal(): void {
    this.isPeriodModalOpen.set(true);
  }

  closePeriodModal(): void {
    this.isPeriodModalOpen.set(false);
  }

  onCustomPeriodApplied(nextPeriod: CustomPeriodState): void {
    this.customPeriod.set(nextPeriod);
    this.preferences.setCustomPeriod(nextPeriod);
    if (this.activePeriod() !== 'CUSTOM') {
      this.activePeriod.set('CUSTOM');
    }
    this.toast.success(
      nextPeriod.mode === 'month'
        ? `Período ajustado para ${formatMonthLong(nextPeriod.month)}.`
        : `Período personalizado: ${formatShortDate(nextPeriod.startDate)} → ${formatShortDate(nextPeriod.endDate)}.`,
      'Período atualizado'
    );
  }

  scrollToToday(): void {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      this.activeMobileTab.set('extrato');
    }
    const todayInView = this.ledgerDays().some((d) => d.date === this.todayStr);
    this.activeDate.set(this.todayStr);

    if (!todayInView && this.activePeriod() === 'CUSTOM') {
      this.pendingRevealDate = {
        date: this.todayStr,
        flash: true,
        focus: true,
        block: 'center',
      };
      this.activePeriod.set('30D');
      return;
    }

    setTimeout(() => {
      this.ledgerComponent?.focusDay(this.todayStr, true);
    }, 40);
  }

  onSelectDayFromChart(date: string): void {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      this.activeMobileTab.set('extrato');
    }
    this.activeDate.set(date);
    setTimeout(() => {
      this.ledgerComponent?.focusDay(date, true);
    }, 40);
  }

  onManageUpcoming(): void {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      this.activeMobileTab.set('fixas');
    } else {
      this.openRecurrenceModal();
    }
  }

  openNewTransaction(
    type: 'INCOME' | 'EXPENSE' = 'EXPENSE',
    date: string | null = null,
    entryMode: 'SINGLE' | 'RECURRING' = 'SINGLE'
  ): void {
    this.editingTransaction.set(null);
    this.modalType.set(type);
    this.modalDate.set(date || this.activeDate() || this.todayStr);
    this.modalEntryMode.set(entryMode);
    this.isModalOpen.set(true);
  }

  openEditTransaction(tx: TransactionDTO): void {
    this.editingTransaction.set(tx);
    this.modalType.set((tx.type?.toUpperCase() as 'INCOME' | 'EXPENSE') || 'EXPENSE');
    this.modalDate.set(tx.transactionDate);
    this.modalEntryMode.set('SINGLE');
    this.isModalOpen.set(true);
  }

  onDeleteTransactionFromLedger(tx: TransactionDTO): void {
    const targetDate = tx.transactionDate;
    this.deletingTxId.set(tx.id);
    if (targetDate) {
      this.activeDate.set(targetDate);
    }

    this.transactionsService.deleteTransaction(tx.id).subscribe({
      next: () => {
        this.deletingTxId.set(null);
        this.toast.info(`Lançamento "${tx.description}" removido.`, 'Lançamento removido');
        if (targetDate) {
          this.pendingRevealDate = {
            date: targetDate,
            flash: false,
            focus: true,
            block: 'nearest',
          };
        }
        this.invalidateProjectionCache();
        this.loadData(this.activePeriod(), this.customPeriod(), true);
      },
      error: (err) => {
        this.deletingTxId.set(null);
        this.toast.error('Não foi possível excluir o lançamento.');
        console.error(err);
      },
    });
  }

  closeModal(): void {
    this.isModalOpen.set(false);
    this.editingTransaction.set(null);
  }

  onTransactionSaved(savedDate?: string): void {
    const targetDate = savedDate || this.activeDate() || this.todayStr;
    this.activeDate.set(targetDate);
    this.pendingRevealDate = {
      date: targetDate,
      flash: true,
      focus: true,
      block: 'nearest',
    };
    this.closeModal();
    this.invalidateProjectionCache();
    this.loadData(this.activePeriod(), this.customPeriod(), true);
    this.loadRecurrences();
  }

  onTransactionDeleted(deletedDate?: string): void {
    const targetDate = deletedDate || this.activeDate();
    if (targetDate) {
      this.activeDate.set(targetDate);
      this.pendingRevealDate = {
        date: targetDate,
        flash: false,
        focus: true,
        block: 'nearest',
      };
    }
    this.closeModal();
    this.invalidateProjectionCache();
    this.loadData(this.activePeriod(), this.customPeriod(), true);
  }

  openRecurrenceModal(): void {
    this.loadRecurrences();
    this.isRecurrenceModalOpen.set(true);
  }

  closeRecurrenceModal(): void {
    this.isRecurrenceModalOpen.set(false);
  }

  onNewRecurrenceFromModal(): void {
    this.closeRecurrenceModal();
    this.openNewTransaction('EXPENSE', this.todayStr, 'RECURRING');
  }

  onRecurrenceChanged(): void {
    this.invalidateProjectionCache();
    this.loadData(this.activePeriod(), this.customPeriod(), true);
    this.loadRecurrences();
  }

  openSavingsModal(): void {
    this.isSavingsModalOpen.set(true);
  }

  closeSavingsModal(): void {
    this.isSavingsModalOpen.set(false);
  }

  onSavingsGoalSaved(newGoalAmount: number): void {
    this.telemetryService.setReserveGoalAmount(newGoalAmount);
    const monthlyIncome = this.totalMonthlyIncome();

    if (monthlyIncome > 0) {
      const pct = Math.min(100, Math.max(0, Math.round((newGoalAmount / monthlyIncome) * 10000) / 100));
      this.telemetryService.saveSavingsTargetPercentage(pct).subscribe(() => {
        this.invalidateProjectionCache();
        this.loadData(this.activePeriod(), this.customPeriod(), true);
      });
    }

    this.toast.success(
      `Meta de reserva atualizada para ${formatBRL(newGoalAmount)}.`,
      'Meta aplicada'
    );
  }
}
