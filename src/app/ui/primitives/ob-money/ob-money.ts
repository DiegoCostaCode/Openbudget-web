import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatBRLAbs } from '../../utils/formatters';

export type MoneyVariant =
  | 'balance'
  | 'balance-warning'
  | 'balance-danger'
  | 'income'
  | 'expense'
  | 'empty';

@Component({
  selector: 'ob-money',
  standalone: true,
  templateUrl: './ob-money.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block font-mono tabular-nums whitespace-nowrap',
  },
})
export class ObMoney {
  amount = input<number | null | undefined>(null);
  variant = input<MoneyVariant>('balance');
  isProjected = input(false);
  emptyIfZero = input(false);

  protected isEmpty = computed(() => {
    if (this.variant() === 'empty') return true;
    const val = this.amount();
    if (val === null || val === undefined) return true;
    if (this.emptyIfZero() && val === 0) return true;
    return false;
  });

  protected isNegative = computed(() => {
    const val = this.amount();
    return val !== null && val !== undefined && val < 0;
  });

  protected displayPrefix = computed(() => {
    const v = this.variant();
    if (v === 'income') return '+ ';
    if (v === 'expense') return '- ';
    if ((v === 'balance' || v === 'balance-warning' || v === 'balance-danger') && this.isNegative()) {
      return '- ';
    }
    return '';
  });

  protected formattedAmount = computed(() => {
    const val = this.amount();
    if (val === null || val === undefined) return '—';
    return formatBRLAbs(val);
  });

  protected moneyClasses = computed(() => {
    const v = this.variant();

    if (v === 'income') {
      return 'font-semibold text-positive tabular-nums';
    }

    if (v === 'expense') {
      return 'font-medium text-fg-secondary tabular-nums';
    }

    if (v === 'balance-danger' || (v === 'balance' && this.isNegative())) {
      return 'font-bold text-danger tabular-nums';
    }

    if (v === 'balance-warning') {
      return 'font-bold text-warning tabular-nums';
    }

    if (v === 'balance') {
      if (this.isProjected()) {
        return 'font-semibold text-fg-secondary tabular-nums';
      }
      return 'font-bold text-fg tabular-nums';
    }

    return 'text-fg-subtle tabular-nums';
  });
}
