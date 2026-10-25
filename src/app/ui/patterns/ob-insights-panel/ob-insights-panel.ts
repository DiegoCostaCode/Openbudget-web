import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { ObPanel } from '../../components/ob-panel/ob-panel';
import { ObStat } from '../../components/ob-stat/ob-stat';
import { ObMetricBlock } from '../../components/ob-metric-block/ob-metric-block';
import { ObMoney } from '../../primitives/ob-money/ob-money';
import { LucideAngularModule } from 'lucide-angular';
import { fromEvent } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'ob-insights-panel',
  standalone: true,
  imports: [ObPanel, ObStat, ObMetricBlock, ObMoney, LucideAngularModule],
  templateUrl: './ob-insights-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObInsightsPanel implements OnInit {
  private destroyRef = inject(DestroyRef);

  currentBalance = input<number>(0);
  totalIncome = input<number>(0);
  totalExpense = input<number>(0);
  minProjectedBalance = input<number>(0);
  statusText = input<string>('ESTÁVEL');

  createIncome = output<void>();
  createExpense = output<void>();

  // Desktop accordion
  isExpanded = signal(false);

  // Mobile scroll-aware state
  isScrolled = signal(false);
  manualMobileExpanded = signal(false);

  readonly isMobileCompact = computed(() => this.isScrolled() && !this.manualMobileExpanded());
  protected isMinAlert = computed(() => this.minProjectedBalance() < 0);

  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      fromEvent(window, 'scroll', { passive: true })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
          const shouldCompact = scrollY > 40;
          this.isScrolled.set(shouldCompact);

          // Se o usuário rolou até o topo novamente, reseta a expansão manual
          if (scrollY <= 16) {
            this.manualMobileExpanded.set(false);
          }
        });
    }
  }

  toggle(): void {
    this.isExpanded.update((v) => !v);
  }

  toggleMobileDetails(): void {
    this.manualMobileExpanded.update((v) => !v);
  }
}
