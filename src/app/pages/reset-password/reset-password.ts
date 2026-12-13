import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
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
import {
  OB_PASSWORD_PATTERN,
  ObPasswordChecklist,
} from '../../ui/components/ob-password-checklist/ob-password-checklist';
import { ObStepIndicator } from '../../ui/components/ob-step-indicator/ob-step-indicator';
import { ObAuthShell } from '../../ui/patterns/ob-auth-shell/ob-auth-shell';
import {
  extractRetryAfterSeconds,
  formatCountdownMmSs,
  formatWaitDurationHuman,
  isInvalidOrExpiredResetTokenError,
  isPasswordSecurityRequirementsError,
} from '../../utils/http-error';

const REDIRECT_SECONDS = 3;

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LucideAngularModule,
    ObButton,
    ObPasswordInput,
    ObPasswordChecklist,
    ObStepIndicator,
    ObAuthShell,
  ],
  templateUrl: './reset-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPassword implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(Toast);
  private resetState = inject(PasswordResetState);
  private destroyRef = inject(DestroyRef);

  form: FormGroup = this.fb.group({
    newPassword: [
      '',
      [Validators.required, Validators.minLength(6), Validators.pattern(OB_PASSWORD_PATTERN)],
    ],
    confirmPassword: ['', [Validators.required]],
  });

  currentPassword = signal('');
  currentConfirm = signal('');
  confirmTouched = signal(false);

  passwordsMatch = computed(
    () => this.currentConfirm().length > 0 && this.currentPassword() === this.currentConfirm()
  );
  showMismatchError = computed(
    () =>
      (this.confirmTouched() || this.currentConfirm().length > 0) &&
      this.currentConfirm().length > 0 &&
      this.currentPassword() !== this.currentConfirm()
  );

  view = signal<'form' | 'success'>('form');
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);
  tokenExpired = signal(false);

  rateLimitSeconds = signal(0);
  isRateLimited = computed(() => this.rateLimitSeconds() > 0);
  formattedRateLimit = computed(() => formatCountdownMmSs(this.rateLimitSeconds()));

  redirectRemainingSeconds = signal(REDIRECT_SECONDS);
  formattedRedirectCountdown = computed(() => formatCountdownMmSs(this.redirectRemainingSeconds()));

  private rateLimitIntervalId: ReturnType<typeof setInterval> | null = null;
  private redirectIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearRateLimitTimer();
      this.clearRedirectTimer();
    });
  }

  ngOnInit(): void {
    if (!this.resetState.hasValidResetToken()) {
      this.resetState.clearResetToken();
      this.router.navigate(['/forgot-password']);
    }
  }

  onPasswordChange(value: string): void {
    this.currentPassword.set(value || '');
    if (this.errorMessage()) {
      this.errorMessage.set(null);
    }
  }

  onConfirmChange(value: string): void {
    this.currentConfirm.set(value || '');
    this.confirmTouched.set(true);
    if (this.errorMessage()) {
      this.errorMessage.set(null);
    }
  }

  submit(): void {
    if (this.isLoading() || this.isRateLimited()) {
      return;
    }

    this.confirmTouched.set(true);
    if (this.form.invalid || !this.passwordsMatch()) {
      this.form.markAllAsTouched();
      return;
    }

    const token = this.resetState.resetToken();
    if (!token || !this.resetState.hasValidResetToken()) {
      this.resetState.clearResetToken();
      this.tokenExpired.set(true);
      this.errorMessage.set(
        'Sua sessão de redefinição expirou. Solicite um novo código de verificação para continuar.'
      );
      return;
    }

    const newPassword = String(this.form.value.newPassword ?? '');
    this.errorMessage.set(null);
    this.tokenExpired.set(false);
    this.isLoading.set(true);

    this.auth.resetPassword(token, newPassword).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.resetState.clearAll();
        this.view.set('success');
        this.toast.success(
          'Sua nova senha já está ativa. Faça login para continuar.',
          'Senha redefinida'
        );
        this.startRedirectCountdown();
      },
      error: (err) => {
        this.isLoading.set(false);

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(err, 60);
          this.startRateLimitCountdown(seconds);
          this.toast.warning(
            `Muitas tentativas em sequência. Aguarde ${formatWaitDurationHuman(seconds)} para tentar novamente.`,
            'Muitas tentativas'
          );
          return;
        }

        if (err?.status === 400) {
          if (isInvalidOrExpiredResetTokenError(err)) {
            this.resetState.clearResetToken();
            this.tokenExpired.set(true);
            this.errorMessage.set(
              'O token de redefinição expirou ou já foi utilizado. Solicite um novo código para continuar.'
            );
            return;
          }

          if (isPasswordSecurityRequirementsError(err)) {
            this.errorMessage.set(
              'Esta senha não atende aos requisitos de segurança ou já foi utilizada anteriormente. Escolha uma nova senha.'
            );
            return;
          }

          this.errorMessage.set(
            'Não foi possível redefinir a senha. Verifique os requisitos e tente novamente.'
          );
          return;
        }

        this.errorMessage.set(
          'Não foi possível conectar ao servidor agora. Tente novamente em instantes.'
        );
      },
    });
  }

  goToLoginNow(): void {
    this.clearRedirectTimer();
    this.router.navigate(['/login']);
  }

  private startRedirectCountdown(): void {
    this.clearRedirectTimer();
    this.redirectRemainingSeconds.set(REDIRECT_SECONDS);

    this.redirectIntervalId = setInterval(() => {
      const next = this.redirectRemainingSeconds() - 1;
      if (next <= 0) {
        this.clearRedirectTimer();
        this.router.navigate(['/login']);
      } else {
        this.redirectRemainingSeconds.set(next);
      }
    }, 1000);
  }

  private startRateLimitCountdown(seconds: number): void {
    this.clearRateLimitTimer();
    this.rateLimitSeconds.set(seconds);

    this.rateLimitIntervalId = setInterval(() => {
      const next = this.rateLimitSeconds() - 1;
      if (next <= 0) {
        this.clearRateLimitTimer();
        this.rateLimitSeconds.set(0);
      } else {
        this.rateLimitSeconds.set(next);
      }
    }, 1000);
  }

  private clearRedirectTimer(): void {
    if (this.redirectIntervalId !== null) {
      clearInterval(this.redirectIntervalId);
      this.redirectIntervalId = null;
    }
  }

  private clearRateLimitTimer(): void {
    if (this.rateLimitIntervalId !== null) {
      clearInterval(this.rateLimitIntervalId);
      this.rateLimitIntervalId = null;
    }
  }
}
