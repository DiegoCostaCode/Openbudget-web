import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

@Component({
  selector: 'ob-segmented-control',
  standalone: true,
  templateUrl: './ob-segmented-control.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObSegmentedControl {
  options = input<string[]>(['30D', '90D', '12M']);
  ariaLabel = input<string>('Horizonte de projeção');
  value = model<string>('30D');

  select(opt: string): void {
    this.value.set(opt);
  }
}
