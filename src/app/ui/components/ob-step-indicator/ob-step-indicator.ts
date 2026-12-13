import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

@Component({
  selector: 'ob-step-indicator',
  standalone: true,
  templateUrl: './ob-step-indicator.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObStepIndicator {
  step = input.required<number>();
  totalSteps = input.required<number>();
  label = input.required<string>();
  currentCompleted = input(false, { transform: booleanAttribute });

  protected segments = computed(() => {
    const total = Math.max(1, Math.floor(this.totalSteps()));
    return Array.from({ length: total }, (_, idx) => idx + 1);
  });

  protected gridColumns = computed(
    () => `repeat(${this.segments().length}, minmax(0, 1fr))`
  );

  protected ariaLabel = computed(
    () => `Etapa ${this.step()} de ${this.totalSteps()}: ${this.label()}`
  );

  protected isDone(index: number): boolean {
    return index < this.step() || (index === this.step() && this.currentCompleted());
  }

  protected isActive(index: number): boolean {
    return index === this.step() && !this.currentCompleted();
  }
}
