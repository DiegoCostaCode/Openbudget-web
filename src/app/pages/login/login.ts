import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Auth } from '../../services/auth';
import { PasswordResetState } from '../../services/password-reset-state';
import { Toast } from '../../services/toast';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObPasswordInput } from '../../ui/primitives/ob-password-input/ob-password-input';
import { ObAuthShell } from '../../ui/patterns/ob-auth-shell/ob-auth-shell';
import {
  extractRetryAfterSeconds,
  formatCountdownMmSs,
  formatWaitDurationHuman,
  isLoginLockoutError,
} from '../../utils/http-error';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, ObButton, ObPasswordInput, ObAuthShell],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(Toast);
  private passwordResetState = inject(PasswordResetState);
  private destroyRef = inject(DestroyRef);

  form: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  errorMessage = signal<string | null>(null);
  isLoading = signal(false);

  rateLimitKind = signal<'lockout' | 'rate-limit' | null>(null);
  retryRemainingSeconds = signal(0);

  isRateLimited = computed(() => this.retryRemainingSeconds() > 0);
  formattedRetryCountdown = computed(() => formatCountdownMmSs(this.retryRemainingSeconds()));

  private retryIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearRetryTimer());
  }

  goToForgotPassword(): void {
    const typedEmail = String(this.form.get('email')?.value ?? '');
    this.passwordResetState.prefillEmailFromLogin(typedEmail);
    this.router.navigate(['/forgot-password']);
  }

  login(): void {
    if (this.isRateLimited()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.clearRateLimit();
    this.isLoading.set(true);

    this.auth.login(this.form.value.email, this.form.value.password).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.clearRateLimit();
        this.toast.success('Bem-vindo de volta ao OpenBudget.', 'Sessão iniciada');
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.isLoading.set(false);

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(err, 60);
          const isLockout = isLoginLockoutError(err);
          this.startRetryCountdown(seconds, isLockout ? 'lockout' : 'rate-limit');
          const waitLabel = formatWaitDurationHuman(seconds);
          const toastMsg = isLockout
            ? `Conta temporariamente bloqueada após tentativas incorretas. Aguarde ${waitLabel} ou redefina sua senha.`
            : `Muitas tentativas em sequência. Aguarde ${waitLabel} para tentar novamente.`;
          this.toast.warning(toastMsg, isLockout ? 'Conta bloqueada' : 'Muitas tentativas');
          return;
        }

        const msg =
          err?.status === 401
            ? 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.'
            : 'Não foi possível conectar ao servidor. Tente novamente em instantes.';
        this.errorMessage.set(msg);
        this.toast.error(msg, 'Falha ao entrar');
      },
    });
  }

  private startRetryCountdown(seconds: number, kind: 'lockout' | 'rate-limit'): void {
    this.clearRetryTimer();
    this.rateLimitKind.set(kind);
    this.retryRemainingSeconds.set(seconds);

    this.retryIntervalId = setInterval(() => {
      const next = this.retryRemainingSeconds() - 1;
      if (next <= 0) {
        this.clearRateLimit();
      } else {
        this.retryRemainingSeconds.set(next);
      }
    }, 1000);
  }

  private clearRateLimit(): void {
    this.clearRetryTimer();
    this.rateLimitKind.set(null);
    this.retryRemainingSeconds.set(0);
  }

  private clearRetryTimer(): void {
    if (this.retryIntervalId !== null) {
      clearInterval(this.retryIntervalId);
      this.retryIntervalId = null;
    }
  }
}
