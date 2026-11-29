import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  QueryList,
  ViewChild,
  ViewChildren,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { DaySnapshotDTO, TransactionDTO } from '../../../models/transactions';
import { ObLedgerRow } from '../../components/ob-ledger-row/ob-ledger-row';
import { ObDayDetails } from '../ob-day-details/ob-day-details';
import { ObButton } from '../../primitives/ob-button/ob-button';
import {
  formatFullDate,
  formatRowDate,
  getTodayIso,
} from '../../utils/formatters';

const PAGE_SIZE = 45;

@Component({
  selector: 'ob-ledger',
  standalone: true,
  imports: [LucideAngularModule, ObLedgerRow, ObDayDetails, ObButton],
  templateUrl: './ob-ledger.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
})
export class ObLedger {
  days = input<DaySnapshotDTO[]>([]);
  period = input<string>('30D');
  reserveGoal = input<number>(5000);
  todayIso = input<string>(getTodayIso());
  deletingId = input<string | null>(null);

  addTransaction = output<string>();
  editTransaction = output<TransactionDTO>();
  deleteTransaction = output<TransactionDTO>();

  @ViewChild('scrollContainer')
  scrollContainer?: ElementRef<HTMLDivElement>;

  @ViewChildren('dayRowElement')
  dayRowElements?: QueryList<ElementRef<HTMLDivElement>>;

  protected onlyActiveDays = signal<boolean>(true);
  protected searchQuery = signal<string>('');
  protected expandedDate = signal<string | null>(null);
  protected pageLimit = signal<number>(PAGE_SIZE);

  private initializedTodayExpand = false;

  constructor() {
    effect(() => {
      const list = this.days();
      const today = this.todayIso();
      if (list.length > 0 && !this.initializedTodayExpand) {
        if (list.some((d) => d.date === today)) {
          this.expandedDate.set(today);
          this.initializedTodayExpand = true;
        }
      }
    });

    effect(() => {
      // Ao mudar de período, reseta paginação
      this.period();
      this.pageLimit.set(PAGE_SIZE);
    });
  }

  protected filteredDays = computed(() => {
    const list = this.days();
    const q = this.searchQuery().trim().toLowerCase();
    const today = this.todayIso();
    const activeOnly = this.onlyActiveDays();

    return list.filter((day) => {
      if (q) {
        const rowDate = formatRowDate(day.date, today).toLowerCase();
        const fullDate = formatFullDate(day.date).toLowerCase();
        if (rowDate.includes(q) || fullDate.includes(q)) return true;
        return (day.transactions || []).some(
          (tx) =>
            tx.description?.toLowerCase().includes(q) ||
            tx.category?.name?.toLowerCase().includes(q)
        );
      }
      if (activeOnly) {
        return (day.transactions && day.transactions.length > 0) || day.date === today;
      }
      return true;
    });
  });

  protected visibleDays = computed(() => this.filteredDays().slice(0, this.pageLimit()));
  protected remainingCount = computed(() =>
    Math.max(0, this.filteredDays().length - this.visibleDays().length)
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
    this.onlyActiveDays.update((v) => !v);
    this.pageLimit.set(PAGE_SIZE);
  }

  protected onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value ?? '';
    this.searchQuery.set(val);
    this.pageLimit.set(PAGE_SIZE);
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
  }

  protected toggleDay(date: string): void {
    this.expandedDate.update((current) => (current === date ? null : date));
  }

  protected loadMore(): void {
    this.pageLimit.update((n) => n + PAGE_SIZE);
  }

  scrollToToday(): void {
    this.focusDay(this.todayIso(), false);
  }

  focusDay(date: string, expand = true): void {
    const list = this.days();
    const targetDay = list.find((d) => d.date === date);
    if (!targetDay) return;

    // Se a busca atual esconde o dia, limpa busca
    if (this.searchQuery().trim()) {
      this.searchQuery.set('');
    }
    // Se o dia não tem movimento e está filtrado, desliga filtro para exibir o dia
    const hasTx = (targetDay.transactions?.length ?? 0) > 0;
    if (!hasTx && date !== this.todayIso() && this.onlyActiveDays()) {
      this.onlyActiveDays.set(false);
    }

    // Garante que está dentro do pageLimit
    const filteredIdx = this.filteredDays().findIndex((d) => d.date === date);
    if (filteredIdx >= this.pageLimit()) {
      this.pageLimit.set(filteredIdx + 15);
    }

    if (expand) {
      this.expandedDate.set(date);
    }

    setTimeout(() => {
      const targetEl = this.dayRowElements?.find(
        (el) => el.nativeElement.id === `ledger-day-${date}`
      )?.nativeElement;
      if (targetEl && typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  }
}
