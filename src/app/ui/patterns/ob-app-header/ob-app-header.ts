import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Auth } from '../../../services/auth';
import { Toast } from '../../../services/toast';
import { ObButton } from '../../primitives/ob-button/ob-button';
import { ObSegmentedControl } from '../../components/ob-segmented-control/ob-segmented-control';

@Component({
  selector: 'ob-app-header',
  standalone: true,
  imports: [LucideAngularModule, ObButton, ObSegmentedControl],
  templateUrl: './ob-app-header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObAppHeader implements OnInit {
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(Toast);

  period = model<string>('30D');
  recurrenceCount = input<number>(0);

  goToToday = output<void>();
  openRecurrences = output<void>();
  newTransaction = output<void>();

  protected userEmail = signal<string | null>(null);

  ngOnInit(): void {
    this.auth.getProfile().subscribe({
      next: (user) => {
        if (user?.email) {
          this.userEmail.set(user.email);
        }
      },
      error: () => {},
    });
  }

  logout(): void {
    this.toast.info('Você saiu da sua conta.', 'Sessão encerrada');
    this.router.navigate(['/login']);
  }
}
