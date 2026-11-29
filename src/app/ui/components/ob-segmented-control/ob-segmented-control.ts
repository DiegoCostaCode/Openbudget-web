import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

export interface SegmentedOption {
  value: string;
  label: string;
}

export const DEFAULT_HORIZON_OPTIONS: SegmentedOption[] = [
  { value: '30D', label: '30D' },
  { value: '90D', label: '90D' },
  { value: '12M', label: '12M' },
  { value: 'CUSTOM', label: 'Mês' },
];

@Component({
  selector: 'ob-segmented-control',
  standalone: true,
  templateUrl: './ob-segmented-control.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObSegmentedControl {
  options = input<Array<string | SegmentedOption>>(DEFAULT_HORIZON_OPTIONS);
  ariaLabel = input<string>('Período de análise');
  value = model<string>('30D');

  protected normalizedOptions = computed<SegmentedOption[]>(() =>
    this.options().map((opt) =>
      typeof opt === 'string' ? { value: opt, label: opt } : opt
    )
  );

  select(optValue: string): void {
    this.value.set(optValue);
  }
}
