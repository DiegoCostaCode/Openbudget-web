import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md border font-semibold whitespace-nowrap ' +
  'cursor-pointer transition-colors duration-150 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg ' +
  'disabled:pointer-events-none disabled:opacity-40';

const VARIANTS = {
  primary:
    'border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover',
  secondary:
    'border-line-strong bg-surface-elevated text-fg hover:border-line-heavy hover:bg-tint-strong',
  ghost:
    'border-line bg-surface text-fg-secondary hover:border-line-strong hover:bg-surface-elevated hover:text-fg',
  subtle:
    'border-transparent bg-transparent text-fg-muted hover:bg-tint-selected hover:text-fg',
  danger:
    'border-danger-border bg-danger-dim text-danger hover:border-danger-strong hover:bg-danger-strong hover:text-on-accent',
} as const;

const SIZES = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-11 px-4 text-sm',
  icon: 'size-9 p-0 text-sm',
} as const;

@Component({
  selector: 'button[obButton], a[obButton]',
  standalone: true,
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
  },
})
export class ObButton {
  variant = input<keyof typeof VARIANTS>('secondary');
  size = input<keyof typeof SIZES>('md');
  block = input(false, { transform: booleanAttribute });

  protected classes = computed(() =>
    [
      BASE,
      VARIANTS[this.variant()],
      SIZES[this.size()],
      this.block() ? 'w-full' : '',
    ]
      .filter(Boolean)
      .join(' ')
  );
}
