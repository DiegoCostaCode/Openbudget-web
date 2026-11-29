import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { TransactionDTO } from '../../../models/transactions';
import { ObIconBox } from '../../primitives/ob-icon-box/ob-icon-box';
import { ObMoney } from '../../primitives/ob-money/ob-money';
import { ObButton } from '../../primitives/ob-button/ob-button';

@Component({
  selector: 'ob-transaction-item',
  standalone: true,
  imports: [LucideAngularModule, ObIconBox, ObMoney, ObButton],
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

  protected confirmingDelete = signal(false);

  protected isIncome = computed(() => this.transaction().type?.toUpperCase() === 'INCOME');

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
}
