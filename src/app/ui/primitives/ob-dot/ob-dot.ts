import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type DotTone = 'positive' | 'warning' | 'danger' | 'neutral';

const TONE_CLASSES: Record<DotTone, string> = {
  positive: 'bg-positive',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-fg-muted',
};

@Component({
  selector: 'ob-dot',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    'aria-hidden': 'true',
  },
})
export class ObDot {
  tone = input<DotTone>('neutral');

  protected classes = computed(
    () => `inline-block size-2 shrink-0 rounded-full ${TONE_CLASSES[this.tone()]}`
  );
}
