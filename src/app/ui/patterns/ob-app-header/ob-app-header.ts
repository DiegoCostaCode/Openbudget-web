import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  model,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { finalize } from 'rxjs';
import { Auth } from '../../../services/auth';
import { AuthSessionState } from '../../../services/auth-session-state';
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
  private sessionState = inject(AuthSessionState);
  private router = inject(Router);
  private toast = inject(Toast);

  period = model<string>('30D');

  protected userEmail = signal<string | null>(null);
  protected isLoggingOut = signal(false);

  ngOnInit(): void {
    const cachedEmail = this.sessionState.user()?.email;
    if (cachedEmail) {
      this.userEmail.set(cachedEmail);
      return;
    }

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
    if (this.isLoggingOut()) {
      return;
    }

    this.isLoggingOut.set(true);
    this.auth
      .logout()
      .pipe(
        finalize(() => {
          this.isLoggingOut.set(false);
          this.sessionState.clearSession();
          this.toast.info('Você saiu da sua conta.', 'Sessão encerrada');
          this.router.navigate(['/login']);
        })
      )
      .subscribe({
        error: () => {},
      });
  }
}
