import { ChangeDetectionStrategy, Component, model, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

export type MobileTab = 'inicio' | 'extrato' | 'fixas';

@Component({
  selector: 'ob-mobile-bottom-nav',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './ob-mobile-bottom-nav.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObMobileBottomNav {
  activeTab = model<MobileTab>('inicio');
  newTransaction = output<void>();

  selectTab(tab: MobileTab): void {
    this.activeTab.set(tab);
  }
}
