import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BadgeVariant = 'neutral' | 'positive' | 'warning' | 'danger';
export type BadgeSize = 'sm' | 'xs';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'border-line-strong bg-tint-strong text-fg-secondary',
  positive: 'border-positive-border bg-positive-dim text-positive',
  warning: 'border-warning-border bg-warning-dim text-warning',
  danger: 'border-danger-border bg-danger-dim text-danger',
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
  xs: 'px-1.5 py-0.5 text-micro',
};

@Component({
  selector: 'ob-badge',
  standalone: true,
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
  },
})
export class ObBadge {
  variant = input<BadgeVariant>('neutral');
  size = input<BadgeSize>('sm');

  protected classes = computed(
    () =>
      `inline-flex items-center gap-1.5 rounded-sm border font-semibold leading-tight whitespace-nowrap ${VARIANT_CLASSES[this.variant()]} ${SIZE_CLASSES[this.size()]}`
  );
}
