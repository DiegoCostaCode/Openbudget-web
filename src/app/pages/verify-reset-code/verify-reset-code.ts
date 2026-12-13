import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { Auth } from '../../services/auth';
import {
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  PasswordResetState,
} from '../../services/password-reset-state';
import { Toast } from '../../services/toast';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObOtpInput } from '../../ui/primitives/ob-otp-input/ob-otp-input';
import { ObStepIndicator } from '../../ui/components/ob-step-indicator/ob-step-indicator';
import { ObAuthShell } from '../../ui/patterns/ob-auth-shell/ob-auth-shell';
import {
  extractRetryAfterSeconds,
  formatCountdownMmSs,
  formatWaitDurationHuman,
  isInvalidOrExpiredResetCodeError,
} from '../../utils/http-error';

@Component({
  selector: 'app-verify-reset-code',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ObButton, ObOtpInput, ObStepIndicator, ObAuthShell],
  templateUrl: './verify-reset-code.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyResetCode implements OnInit {
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(Toast);
  private resetState = inject(PasswordResetState);
  private destroyRef = inject(DestroyRef);

  @ViewChild(ObOtpInput) private otpInput?: ObOtpInput;

  email = computed(() => this.resetState.email());
  code = signal<string>('');

  isVerifying = signal(false);
  isResending = signal(false);
  errorMessage = signal<string | null>(null);
  hasInvalidCode = signal(false);

  resendRemainingSeconds = signal(0);
  isResendLocked = computed(() => this.resendRemainingSeconds() > 0);
  formattedResendCooldown = computed(() => formatCountdownMmSs(this.resendRemainingSeconds()));

  verifyRateLimitSeconds = signal(0);
  isVerifyRateLimited = computed(() => this.verifyRateLimitSeconds() > 0);
  formattedVerifyRateLimit = computed(() => formatCountdownMmSs(this.verifyRateLimitSeconds()));

  private resendIntervalId: ReturnType<typeof setInterval> | null = null;
  private verifyLimitIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearResendTimer();
      this.clearVerifyLimitTimer();
    });
  }

  ngOnInit(): void {
    if (!this.resetState.email()) {
      this.router.navigate(['/forgot-password']);
      return;
    }

    const remaining = this.resetState.getRemainingCooldownSeconds();
    if (remaining > 0) {
      this.startResendCountdown(remaining);
    }
  }

  onCodeChange(next: string): void {
    this.code.set(next);
    if (this.hasInvalidCode() || this.errorMessage()) {
      this.hasInvalidCode.set(false);
      this.errorMessage.set(null);
    }
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.verify();
  }

  verify(): void {
    if (this.isVerifying() || this.isVerifyRateLimited()) {
      return;
    }

    const email = this.email();
    if (!email) {
      this.router.navigate(['/forgot-password']);
      return;
    }

    const code = this.code();
    if (!/^\d{6}$/.test(code)) {
      this.hasInvalidCode.set(true);
      this.errorMessage.set('Informe os 6 dígitos do código enviado para o seu e-mail.');
      this.otpInput?.focusFirstEmpty();
      return;
    }

    this.errorMessage.set(null);
    this.hasInvalidCode.set(false);
    this.isVerifying.set(true);

    this.auth.verifyResetCode(email, code).subscribe({
      next: (res) => {
        this.isVerifying.set(false);
        this.resetState.setResetToken(res.resetToken, res.expiresInSeconds);
        this.router.navigate(['/reset-password/new']);
      },
      error: (err) => {
        this.isVerifying.set(false);

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(err, 60);
          this.startVerifyLimitCountdown(seconds);
          const waitLabel = formatWaitDurationHuman(seconds);
          this.toast.warning(
            `Muitas tentativas de verificação. Aguarde ${waitLabel} para tentar novamente.`,
            'Muitas tentativas'
          );
          return;
        }

        if (err?.status === 400) {
          this.hasInvalidCode.set(true);
          const msg = isInvalidOrExpiredResetCodeError(err)
            ? 'Código inválido, expirado ou limite de 5 tentativas atingido. Confira os dígitos ou solicite um novo código.'
            : 'Código inválido. Verifique os 6 dígitos informados e tente novamente.';
          this.errorMessage.set(msg);
          return;
        }

        this.errorMessage.set(
          'Não foi possível validar o código agora. Verifique sua conexão e tente novamente.'
        );
      },
    });
  }

  resendCode(): void {
    if (this.isResendLocked() || this.isResending()) {
      return;
    }

    const email = this.email();
    if (!email) {
      this.router.navigate(['/forgot-password']);
      return;
    }

    this.isResending.set(true);
    this.errorMessage.set(null);
    this.hasInvalidCode.set(false);

    this.auth.forgotPassword(email).subscribe({
      next: () => {
        this.isResending.set(false);
        this.code.set('');
        this.otpInput?.clear(true);
        this.resetState.startResendCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
        this.startResendCountdown(DEFAULT_RESEND_COOLDOWN_SECONDS);
        this.toast.success(
          'Se o e-mail estiver cadastrado, um novo código de 6 dígitos foi enviado. Códigos anteriores foram invalidados.',
          'Novo código enviado'
        );
      },
      error: (err) => {
        this.isResending.set(false);

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(err, DEFAULT_RESEND_COOLDOWN_SECONDS);
          this.resetState.startResendCooldown(seconds);
          this.startResendCountdown(seconds);
          this.toast.warning(
            `Aguarde ${formatWaitDurationHuman(seconds)} antes de solicitar um novo código.`,
            'Aguarde para reenviar'
          );
          return;
        }

        if (err?.status === 503) {
          const msg =
            'Nosso serviço de envio de e-mails está temporariamente indisponível. Tente novamente em instantes.';
          this.errorMessage.set(msg);
          this.toast.error(msg, 'Serviço indisponível');
          return;
        }

        const msg = 'Não foi possível reenviar o código agora. Tente novamente em instantes.';
        this.errorMessage.set(msg);
        this.toast.error(msg, 'Falha ao reenviar');
      },
    });
  }

  private startResendCountdown(seconds: number): void {
    this.clearResendTimer();
    this.resendRemainingSeconds.set(seconds);

    this.resendIntervalId = setInterval(() => {
      const next = this.resendRemainingSeconds() - 1;
      if (next <= 0) {
        this.clearResendTimer();
        this.resendRemainingSeconds.set(0);
      } else {
        this.resendRemainingSeconds.set(next);
      }
    }, 1000);
  }

  private startVerifyLimitCountdown(seconds: number): void {
    this.clearVerifyLimitTimer();
    this.verifyRateLimitSeconds.set(seconds);

    this.verifyLimitIntervalId = setInterval(() => {
      const next = this.verifyRateLimitSeconds() - 1;
      if (next <= 0) {
        this.clearVerifyLimitTimer();
        this.verifyRateLimitSeconds.set(0);
      } else {
        this.verifyRateLimitSeconds.set(next);
      }
    }, 1000);
  }

  private clearResendTimer(): void {
    if (this.resendIntervalId !== null) {
      clearInterval(this.resendIntervalId);
      this.resendIntervalId = null;
    }
  }

  private clearVerifyLimitTimer(): void {
    if (this.verifyLimitIntervalId !== null) {
      clearInterval(this.verifyLimitIntervalId);
      this.verifyLimitIntervalId = null;
    }
  }
}
