import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  computed,
  effect,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import {
  DaySnapshotDTO,
  TransactionDTO,
  resolveTransactionCategoryName,
} from '../../../models/transactions';
import { CustomPeriodState } from '../../../services/preferences';
import { ObLedgerRow } from '../../components/ob-ledger-row/ob-ledger-row';
import { ObDayDetails } from '../ob-day-details/ob-day-details';
import { ObButton } from '../../primitives/ob-button/ob-button';
import { ObSegmentedControl } from '../../components/ob-segmented-control/ob-segmented-control';
import { ObCustomPeriodBar } from '../../components/ob-custom-period-bar/ob-custom-period-bar';
import {
  formatFullDate,
  formatRowDate,
  getTodayIso,
} from '../../utils/formatters';

const LEDGER_INITIAL_LIMIT = 45;
const LEDGER_BATCH_SIZE = 60;

@Component({
  selector: 'ob-ledger',
  standalone: true,
  imports: [
    LucideAngularModule,
    ObLedgerRow,
    ObDayDetails,
    ObButton,
    ObSegmentedControl,
    ObCustomPeriodBar,
  ],
  templateUrl: './ob-ledger.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
})
export class ObLedger implements AfterViewInit, OnDestroy {
  days = input<DaySnapshotDTO[]>([]);
  period = model<string>('30D');
  customPeriod = input<CustomPeriodState | null>(null);
  periodLongTitle = input<string>('próximos 30 dias');
  reserveGoal = input<number>(5000);
  todayIso = input<string>(getTodayIso());
  deletingId = input<string | null>(null);
  recurrenceCount = input<number>(0);
  overviewCompact = input<boolean>(false);
  isRefreshing = input<boolean>(false);

  // Estado persistido via parent (PreferencesService)
  onlyActiveDays = model<boolean>(true);
  expandedDate = model<string | null>(null);

  // Ações operacionais da tabela (Desktop)
  goToToday = output<void>();
  openRecurrences = output<void>();
  newTransaction = output<void>();

  // Ações da barra de período personalizado (Desktop inline)
  monthSelected = output<string>();
  prevMonth = output<void>();
  nextMonth = output<void>();
  backToFullMonth = output<void>();
  customizePeriod = output<void>();

  // Ações de linha / transação
  addTransaction = output<string>();
  editTransaction = output<TransactionDTO>();
  deleteTransaction = output<TransactionDTO>();
  manageRecurrence = output<TransactionDTO>();

  @ViewChild('ledgerSection')
  ledgerSection?: ElementRef<HTMLElement>;

  @ViewChild('scrollContainer')
  scrollContainer?: ElementRef<HTMLDivElement>;

  @ViewChild('loaderSentinel')
  loaderSentinel?: ElementRef<HTMLDivElement>;

  @ViewChildren('dayRowElement')
  dayRowElements?: QueryList<ElementRef<HTMLDivElement>>;

  protected searchQuery = signal<string>('');
  protected pageLimit = signal<number>(LEDGER_INITIAL_LIMIT);
  protected isLoadingMore = signal<boolean>(false);
  protected flashingDate = signal<string | null>(null);

  private loadMoreTimer: ReturnType<typeof setTimeout> | null = null;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;
  private innerObserver: IntersectionObserver | null = null;
  private viewportObserver: IntersectionObserver | null = null;
  private lastPeriodKey = '';

  private readonly onScrollCheckBound = () => this.checkInfiniteScroll();

  constructor() {
    effect(() => {
      // Ao mudar de período ou período personalizado, reinicia o lote inicial
      const p = this.period();
      const cp = this.customPeriod();
      const key = `${p}|${cp?.startDate ?? ''}|${cp?.endDate ?? ''}`;
      if (this.lastPeriodKey && this.lastPeriodKey !== key) {
        this.cancelPendingLoadMore();
        this.pageLimit.set(LEDGER_INITIAL_LIMIT);
      }
      this.lastPeriodKey = key;
    });

    effect(() => {
      // Garante que a data ativa expandida esteja dentro do pageLimit atual
      const active = this.expandedDate();
      const filtered = this.filteredDays();
      if (active && filtered.length > 0) {
        const idx = filtered.findIndex((d) => d.date === active);
        if (idx >= this.pageLimit()) {
          this.pageLimit.set(idx + 15);
        }
      }
    });

    effect(() => {
      // Quando não restam mais itens, cancela qualquer loader pendente
      const remaining = this.remainingCount();
      if (remaining <= 0) {
        this.cancelPendingLoadMore();
      } else if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => this.checkInfiniteScroll());
      }
    });
  }

  ngAfterViewInit(): void {
    this.bindInfiniteScroll();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this.checkInfiniteScroll());
    }
  }

  ngOnDestroy(): void {
    this.cancelPendingLoadMore();
    if (this.flashTimer) {
      clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    this.unbindInfiniteScroll();
  }

  protected filteredDays = computed(() => {
    const list = this.days();
    const q = this.searchQuery().trim().toLowerCase();
    const today = this.todayIso();
    const activeOnly = this.onlyActiveDays();
    const expanded = this.expandedDate();

    return list.filter((day) => {
      if (q) {
        const rowDate = formatRowDate(day.date, today).toLowerCase();
        const fullDate = formatFullDate(day.date).toLowerCase();
        if (rowDate.includes(q) || fullDate.includes(q)) return true;
        return (day.transactions || []).some((tx) => {
          const cat = resolveTransactionCategoryName(tx).toLowerCase();
          const tag = (tx.tag || '').toLowerCase();
          return (
            tx.description?.toLowerCase().includes(q) ||
            cat.includes(q) ||
            tag.includes(q)
          );
        });
      }
      if (activeOnly) {
        return (
          (day.transactions && day.transactions.length > 0) ||
          day.date === today ||
          day.date === expanded
        );
      }
      return true;
    });
  });

  protected visibleDays = computed(() => this.filteredDays().slice(0, this.pageLimit()));
  protected remainingCount = computed(() =>
    Math.max(0, this.filteredDays().length - this.visibleDays().length)
  );

  protected scrollContainerClass = computed(() =>
    this.overviewCompact()
      ? 'md:max-h-[clamp(460px,calc(100dvh-300px),780px)] md:overflow-y-auto divide-y divide-line-faint'
      : 'md:max-h-[540px] md:overflow-y-auto divide-y divide-line-faint'
  );

  protected countInfoText = computed(() => {
    const total = this.filteredDays().length;
    const shown = this.visibleDays().length;
    const q = this.searchQuery().trim();
    const suffix = q
      ? ''
      : this.onlyActiveDays()
        ? ' com movimento'
        : ' (com e sem movimento)';

    if (total === 1) {
      return `1 dia encontrado${suffix}`;
    }
    return `Exibindo ${shown} de ${total} dias${suffix}`;
  });

  protected rangeInfoText = computed(() => {
    const list = this.days();
    if (!list || list.length === 0) return '';
    return `${formatFullDate(list[0].date)} → ${formatFullDate(list[list.length - 1].date)}`;
  });

  protected isToday(date: string): boolean {
    return date === this.todayIso();
  }

  protected isFuture(date: string): boolean {
    return date > this.todayIso();
  }

  protected toggleOnlyActiveDays(): void {
    this.cancelPendingLoadMore();
    this.onlyActiveDays.update((v) => !v);
    this.pageLimit.set(LEDGER_INITIAL_LIMIT);
  }

  protected onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value ?? '';
    this.cancelPendingLoadMore();
    this.searchQuery.set(val);
    this.pageLimit.set(LEDGER_INITIAL_LIMIT);
  }

  protected clearSearch(): void {
    this.cancelPendingLoadMore();
    this.searchQuery.set('');
    this.pageLimit.set(LEDGER_INITIAL_LIMIT);
  }

  protected toggleDay(date: string): void {
    this.expandedDate.update((current) => (current === date ? null : date));
  }

  scrollToToday(): void {
    this.focusDay(this.todayIso(), true);
  }

  revealActiveDate(
    date: string,
    options: { flash?: boolean; focus?: boolean; block?: ScrollLogicalPosition } = {}
  ): boolean {
    const { flash = false, focus = false, block = 'nearest' } = options;
    if (!date) return false;

    const list = this.days();
    const targetDay = list.find((d) => d.date === date);
    if (!targetDay) return false;

    const filteredIdx = this.filteredDays().findIndex((d) => d.date === date);
    if (filteredIdx >= this.pageLimit()) {
      this.pageLimit.set(filteredIdx + 15);
    }

    setTimeout(() => {
      const wrapper = this.dayRowElements?.find(
        (el) => el.nativeElement.id === `ledger-day-${date}`
      )?.nativeElement;
      const btn = wrapper?.querySelector<HTMLButtonElement>(`[data-toggle-day="${date}"]`);
      if (btn && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ behavior: 'smooth', block });
      } else if (wrapper && typeof wrapper.scrollIntoView === 'function') {
        wrapper.scrollIntoView({ behavior: 'smooth', block });
      }
      if (focus && btn) {
        btn.focus({ preventScroll: true });
      }
      if (flash) {
        this.triggerFlash(date);
      }
    }, 50);

    return true;
  }

  focusDay(date: string, expand = true): void {
    const list = this.days();
    const targetDay = list.find((d) => d.date === date);
    if (!targetDay) return;

    if (this.searchQuery().trim()) {
      this.searchQuery.set('');
    }

    if (expand) {
      this.expandedDate.set(date);
    } else {
      const hasTx = (targetDay.transactions?.length ?? 0) > 0;
      if (!hasTx && date !== this.todayIso() && this.onlyActiveDays()) {
        this.onlyActiveDays.set(false);
      }
    }

    const filteredIdx = this.filteredDays().findIndex((d) => d.date === date);
    if (filteredIdx >= this.pageLimit()) {
      this.pageLimit.set(filteredIdx + 15);
    }

    this.revealActiveDate(date, { flash: true, focus: true, block: 'center' });
  }

  checkInfiniteScroll(): void {
    if (this.isLoadingMore() || this.remainingCount() <= 0) return;
    if (typeof window === 'undefined') return;

    const section = this.ledgerSection?.nativeElement;
    const scrollBox = this.scrollContainer?.nativeElement;
    const loaderEl = this.loaderSentinel?.nativeElement;
    if (!section || !scrollBox || !loaderEl) return;
    if (section.offsetParent === null) return;

    const style = window.getComputedStyle(scrollBox);
    const isInternalScroll =
      style.overflowY !== 'visible' && scrollBox.scrollHeight > scrollBox.clientHeight + 2;

    if (isInternalScroll) {
      const distanceToBottom =
        scrollBox.scrollHeight - scrollBox.scrollTop - scrollBox.clientHeight;
      if (distanceToBottom <= 140) {
        this.triggerLoadMore();
      }
    } else {
      const rect = loaderEl.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 180 && rect.bottom >= 0) {
        this.triggerLoadMore();
      }
    }
  }

  private triggerLoadMore(): void {
    if (this.isLoadingMore() || this.remainingCount() <= 0) return;

    const scrollBox = this.scrollContainer?.nativeElement;
    const prevScrollTop = scrollBox ? scrollBox.scrollTop : 0;

    this.isLoadingMore.set(true);

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delayMs = prefersReduced ? 80 : 240;

    this.loadMoreTimer = setTimeout(() => {
      this.loadMoreTimer = null;
      this.isLoadingMore.set(false);
      if (this.remainingCount() <= 0) return;
      this.pageLimit.update((n) => n + LEDGER_BATCH_SIZE);
      if (scrollBox && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          scrollBox.scrollTop = prevScrollTop;
          this.checkInfiniteScroll();
        });
      }
    }, delayMs);
  }

  private cancelPendingLoadMore(): void {
    if (this.loadMoreTimer) {
      clearTimeout(this.loadMoreTimer);
      this.loadMoreTimer = null;
    }
    this.isLoadingMore.set(false);
  }

  private triggerFlash(date: string): void {
    if (this.flashTimer) {
      clearTimeout(this.flashTimer);
    }
    this.flashingDate.set(date);
    this.flashTimer = setTimeout(() => {
      this.flashingDate.set(null);
      this.flashTimer = null;
    }, 900);
  }

  private bindInfiniteScroll(): void {
    if (typeof window === 'undefined') return;
    const scrollBox = this.scrollContainer?.nativeElement;
    const loaderEl = this.loaderSentinel?.nativeElement;

    if (scrollBox) {
      scrollBox.addEventListener('scroll', this.onScrollCheckBound, { passive: true });
    }
    window.addEventListener('scroll', this.onScrollCheckBound, { passive: true });
    window.addEventListener('resize', this.onScrollCheckBound, { passive: true });

    if (typeof IntersectionObserver === 'function' && loaderEl) {
      if (scrollBox) {
        this.innerObserver = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
              this.checkInfiniteScroll();
            }
          },
          { root: scrollBox, rootMargin: '0px 0px 140px 0px', threshold: 0.01 }
        );
        this.innerObserver.observe(loaderEl);
      }

      this.viewportObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            this.checkInfiniteScroll();
          }
        },
        { root: null, rootMargin: '0px 0px 180px 0px', threshold: 0.01 }
      );
      this.viewportObserver.observe(loaderEl);
    }
  }

  private unbindInfiniteScroll(): void {
    if (typeof window === 'undefined') return;
    const scrollBox = this.scrollContainer?.nativeElement;
    if (scrollBox) {
      scrollBox.removeEventListener('scroll', this.onScrollCheckBound);
    }
    window.removeEventListener('scroll', this.onScrollCheckBound);
    window.removeEventListener('resize', this.onScrollCheckBound);
    this.innerObserver?.disconnect();
    this.viewportObserver?.disconnect();
    this.innerObserver = null;
    this.viewportObserver = null;
  }
}
