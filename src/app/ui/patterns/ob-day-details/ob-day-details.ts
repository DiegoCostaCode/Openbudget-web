import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { DaySnapshotDTO, TransactionDTO } from '../../../models/transactions';
import { ObTransactionItem } from '../../components/ob-transaction-item/ob-transaction-item';
import { ObButton } from '../../primitives/ob-button/ob-button';
import { formatFullDate, formatShortDate } from '../../utils/formatters';

@Component({
  selector: 'ob-day-details',
  standalone: true,
  imports: [LucideAngularModule, ObTransactionItem, ObButton],
  templateUrl: './ob-day-details.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block border-t border-line bg-surface-sunken px-4 md:px-5 py-3.5 md:py-4 w-full',
  },
})
export class ObDayDetails {
  day = input.required<DaySnapshotDTO>();
  deletingId = input<string | null>(null);

  addTransaction = output<string>();
  editTransaction = output<TransactionDTO>();
  deleteTransaction = output<TransactionDTO>();
  manageRecurrence = output<TransactionDTO>();

  protected transactions = computed(() => this.day().transactions || []);
  protected txCount = computed(() => this.transactions().length);
  protected formattedFullDate = computed(() => formatFullDate(this.day().date));
  protected formattedShortDate = computed(() => formatShortDate(this.day().date));
}
