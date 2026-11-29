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
} from '@angular/core';
import { Subscription } from 'rxjs';
import { Transactions } from '../../services/transactions';
import { Recurrences } from '../../services/recurrences';
import { TelemetryService } from '../../services/telemetry';
import { Toast } from '../../services/toast';
import { DaySnapshotDTO, TransactionDTO } from '../../models/transactions';
import { RecurrenceDTO } from '../../models/recurrences';
import { ObAppHeader } from '../../ui/patterns/ob-app-header/ob-app-header';
import { ObDecisionHero, DecisionHeroData } from '../../ui/patterns/ob-decision-hero/ob-decision-hero';
import { ObProjectionChart } from '../../ui/components/ob-projection-chart/ob-projection-chart';
import { ObUpcomingList, UpcomingBillItem } from '../../ui/components/ob-upcoming-list/ob-upcoming-list';
import { ObCategoryBars, CategorySpendItem } from '../../ui/components/ob-category-bars/ob-category-bars';
import { ObLedger } from '../../ui/patterns/ob-ledger/ob-ledger';
import { ObRecurrencesPanel } from '../../ui/patterns/ob-recurrences-panel/ob-recurrences-panel';
import { ObMobileBottomNav, MobileTab } from '../../ui/patterns/ob-mobile-bottom-nav/ob-mobile-bottom-nav';
import { ObCard } from '../../ui/components/ob-card/ob-card';
import { TransactionForm } from '../../components/transaction-form/transaction-form';
import { RecurrenceModal } from '../../components/recurrence-modal/recurrence-modal';
import { SavingsTargetModal } from '../../components/savings-target-modal/savings-target-modal';
import { addDaysIso, diffDaysIso, formatBRL, getTodayIso } from '../../ui/utils/formatters';

const CHART_PAST_DAYS = 5;

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    ObAppHeader,
    ObDecisionHero,
    ObProjectionChart,
    ObUpcomingList,
    ObCategoryBars,
    ObLedger,
    ObRecurrencesPanel,
    ObMobileBottomNav,
    ObCard,
    TransactionForm,
    RecurrenceModal,
    SavingsTargetModal,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home implements OnInit, OnDestroy {
  private transactionsService = inject(Transactions);
  private recurrencesService = inject(Recurrences);
  protected telemetryService = inject(TelemetryService);
  private toast = inject(Toast);

  @ViewChild(ObLedger)
  ledgerComponent?: ObLedger;

  days = signal<DaySnapshotDTO[]>([]);
  recurrences = signal<RecurrenceDTO[]>([]);
  isLoading = signal(true);
  deletingTxId = signal<string | null>(null);
  activePeriod = signal<string>('30D');
  activeMobileTab = signal<MobileTab>('inicio');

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

  protected readonly todayStr = getTodayIso();
  private projectionSub?: Subscription;

  constructor() {
    effect(() => {
      const period = this.activePeriod();
      this.loadData(period);
    });
  }

  ngOnInit(): void {
    this.loadRecurrences();
  }

  ngOnDestroy(): void {
    this.projectionSub?.unsubscribe();
  }

  protected reserveGoal = computed(() => this.telemetryService.reserveGoalAmount());

  protected horizonDaysCount = computed(() => this.getDaysForPeriod(this.activePeriod()));

  protected horizonEndIso = computed(() =>
    addDaysIso(this.todayStr, this.horizonDaysCount())
  );

  protected chartStartIso = computed(() =>
    addDaysIso(this.todayStr, -CHART_PAST_DAYS)
  );

  protected sortedDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.days();
    if (!list || list.length === 0) return [];
    return [...list].sort((a, b) => a.date.localeCompare(b.date));
  });

  // Dias do extrato: limita o teto futuro ao horizonte selecionado
  protected ledgerDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.sortedDays();
    if (list.length === 0) return [];
    const end = this.horizonEndIso();
    const clamped = list.filter((d) => d.date <= end);
    return clamped.length > 0 ? clamped : list;
  });

  // Dias do gráfico: até 5 dias realizados anteriores + horizonte selecionado (30D / 90D / 12M)
  protected chartDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.sortedDays();
    if (list.length === 0) return [];
    const start = this.chartStartIso();
    const end = this.horizonEndIso();
    const windowed = list.filter((d) => d.date >= start && d.date <= end);
    return windowed.length > 0 ? windowed : this.ledgerDays();
  });

  // Dias futuros dentro do horizonte selecionado (Hoje .. Hoje + 30D/90D/12M)
  protected futureDays = computed<DaySnapshotDTO[]>(() => {
    const list = this.sortedDays();
    if (list.length === 0) return [];
    const end = this.horizonEndIso();
    const fut = list.filter((d) => d.date >= this.todayStr && d.date <= end);
    if (fut.length > 0) return fut;
    return this.ledgerDays();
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

  protected currentBalance = computed(() => this.todayDay()?.balance ?? 0);

  protected totalIncome = computed(() =>
    this.futureDays().reduce((sum, day) => {
      const inc = (day.transactions || [])
        .filter((t) => t.type?.toUpperCase() === 'INCOME')
        .reduce((s, t) => s + (t.amount || 0), 0);
      return sum + inc;
    }, 0)
  );

  protected totalExpense = computed(() =>
    this.futureDays().reduce((sum, day) => {
      const exp = (day.transactions || [])
        .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
        .reduce((s, t) => s + (t.amount || 0), 0);
      return sum + exp;
    }, 0)
  );

  protected minFutureDay = computed<DaySnapshotDTO | null>(() => {
    const fut = this.futureDays();
    if (fut.length === 0) return null;
    return fut.reduce((min, d) => (d.balance < min.balance ? d : min), fut[0]);
  });

  protected minFutureExclToday = computed(() => {
    const minFut = this.minFutureDay() ?? this.todayDay();
    const todayExpenses = (this.todayDay()?.transactions || [])
      .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
      .reduce((s, t) => s + (t.amount || 0), 0);
    return (minFut?.balance ?? this.currentBalance()) + todayExpenses;
  });

  protected heroData = computed<DecisionHeroData>(() => {
    const todayBalance = this.currentBalance();
    const periodInflow = this.totalIncome();
    const periodOutflow = this.totalExpense();
    const minFut = this.minFutureDay();
    const reserveGoal = this.reserveGoal();

    const todayExpenses = (this.todayDay()?.transactions || [])
      .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
      .reduce((s, t) => s + (t.amount || 0), 0);

    const minBalance = minFut?.balance ?? todayBalance;
    const minExclToday = minBalance + todayExpenses;

    const daysWindow = Math.max(1, this.futureDays().length || this.horizonDaysCount());
    const headroom = Math.max(0, minExclToday - reserveGoal);
    const dailyAllowance = Math.round((headroom / daysWindow) * 100) / 100;
    const remainingRaw = Math.round((dailyAllowance - todayExpenses) * 100) / 100;
    const remainingSafe = Math.max(0, remainingRaw);
    const usedPct =
      dailyAllowance > 0
        ? Math.min(100, Math.round((todayExpenses / dailyAllowance) * 100))
        : todayExpenses > 0
          ? 100
          : 0;
    const cushion = Math.round((minBalance - reserveGoal) * 100) / 100;

    return {
      todayIso: this.todayStr,
      horizon: this.activePeriod(),
      todayBalance,
      periodInflow,
      periodOutflow,
      minFutureDate: minFut?.date ?? this.todayStr,
      minFutureBalance: minBalance,
      reserveGoal,
      dailyAllowance,
      todayExpenses,
      remainingSafe,
      remainingRaw,
      usedPct,
      cushion,
    };
  });

  protected upcomingBills = computed<UpcomingBillItem[]>(() => {
    const items: UpcomingBillItem[] = [];
    for (const day of this.futureDays()) {
      const daysUntil = diffDaysIso(this.todayStr, day.date);
      if (daysUntil < 0) continue;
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
    const map = new Map<string, number>();
    let total = 0;

    for (const day of this.futureDays()) {
      for (const tx of day.transactions || []) {
        if (tx.type?.toUpperCase() === 'EXPENSE') {
          const name = tx.category?.name?.trim() || 'Outros';
          const amt = tx.amount || 0;
          map.set(name, (map.get(name) ?? 0) + amt);
          total += amt;
        }
      }
    }

    if (total <= 0) return [];

    return Array.from(map.entries())
      .map(([name, sum]) => ({
        name,
        total: Math.round(sum * 100) / 100,
        pct: Math.round((sum / total) * 100),
      }))
      .sort((a, b) => b.total - a.total);
  });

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

  loadData(period: string = this.activePeriod()): void {
    const days = this.getDaysForPeriod(period);
    this.projectionSub?.unsubscribe();
    this.isLoading.set(true);
    this.projectionSub = this.transactionsService.generateView(days).subscribe({
      next: (projection) => {
        this.days.set(projection?.days || []);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Falha ao carregar projeção:', err);
        this.isLoading.set(false);
      },
    });
  }

  loadRecurrences(): void {
    this.recurrencesService.findAll().subscribe({
      next: (list) => this.recurrences.set(list || []),
      error: (err) => console.error('Falha ao carregar recorrências:', err),
    });
  }

  scrollToToday(): void {
    this.ledgerComponent?.scrollToToday();
  }

  onSelectDayFromChart(date: string): void {
    this.activeMobileTab.set('extrato');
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
    this.modalDate.set(date || this.todayStr);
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
    this.deletingTxId.set(tx.id);
    this.transactionsService.deleteTransaction(tx.id).subscribe({
      next: () => {
        this.deletingTxId.set(null);
        this.toast.info(`Lançamento "${tx.description}" removido.`, 'Lançamento removido');
        this.loadData();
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

  onTransactionSaved(): void {
    this.closeModal();
    this.loadData();
    this.loadRecurrences();
  }

  onTransactionDeleted(): void {
    this.closeModal();
    this.loadData();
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
    this.loadData();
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
    this.toast.success(
      `Meta de reserva atualizada para ${formatBRL(newGoalAmount)}.`,
      'Meta aplicada'
    );
  }
}
