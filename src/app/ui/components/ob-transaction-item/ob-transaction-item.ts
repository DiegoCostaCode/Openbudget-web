import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import {
  TransactionDTO,
  isRecurringTransaction,
  resolveTransactionCategoryName,
} from '../../../models/transactions';
import { ObIconBox } from '../../primitives/ob-icon-box/ob-icon-box';
import { ObMoney } from '../../primitives/ob-money/ob-money';
import { ObButton } from '../../primitives/ob-button/ob-button';
import { ObBadge } from '../../primitives/ob-badge/ob-badge';

@Component({
  selector: 'ob-transaction-item',
  standalone: true,
  imports: [LucideAngularModule, ObIconBox, ObMoney, ObButton, ObBadge],
  templateUrl: './ob-transaction-item.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
  },
})
export class ObTransactionItem {
  transaction = input.required<TransactionDTO>();
  deleting = input(false);

  edit = output<TransactionDTO>();
  delete = output<TransactionDTO>();
  manageRecurrence = output<TransactionDTO>();

  protected confirmingDelete = signal(false);

  protected isIncome = computed(() => this.transaction().type?.toUpperCase() === 'INCOME');
  protected isRecurring = computed(() => isRecurringTransaction(this.transaction()));
  protected categoryLabel = computed(() => resolveTransactionCategoryName(this.transaction()));
  protected tagLabel = computed(() => {
    const tx = this.transaction();
    if (tx.tag) return tx.tag;
    if (this.isRecurring()) return 'Recorrente';
    return null;
  });

  protected onAskDelete(event: Event): void {
    event.stopPropagation();
    this.confirmingDelete.set(true);
  }

  protected onCancelDelete(event: Event): void {
    event.stopPropagation();
    this.confirmingDelete.set(false);
  }

  protected onConfirmDelete(event: Event): void {
    event.stopPropagation();
    this.confirmingDelete.set(false);
    this.delete.emit(this.transaction());
  }

  protected onEdit(event: Event): void {
    event.stopPropagation();
    this.edit.emit(this.transaction());
  }

  protected onManageRecurrence(event: Event): void {
    event.stopPropagation();
    this.manageRecurrence.emit(this.transaction());
  }
}
