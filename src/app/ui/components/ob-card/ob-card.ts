import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ob-card',
  standalone: true,
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block rounded-lg border border-line bg-surface p-4 md:p-5',
  },
})
export class ObCard {}
