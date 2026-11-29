import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'ob-icon-box',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './ob-icon-box.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'inline-flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors',
    '[class.border-positive-border]': 'isIncome()',
    '[class.bg-positive-dim]': 'isIncome()',
    '[class.text-positive]': 'isIncome()',
    '[class.border-line-strong]': '!isIncome()',
    '[class.bg-surface-elevated]': '!isIncome()',
    '[class.text-fg-secondary]': '!isIncome()',
    'aria-hidden': 'true',
  },
})
export class ObIconBox {
  type = input.required<string>();

  protected isIncome = computed(() => this.type()?.toUpperCase() === 'INCOME');
  protected iconName = computed(() => (this.isIncome() ? 'arrow-down-left' : 'arrow-up-right'));
}
