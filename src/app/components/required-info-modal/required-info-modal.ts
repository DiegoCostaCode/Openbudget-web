import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { LucideAngularModule } from 'lucide-angular';
import { finalize } from 'rxjs';
import { Auth } from '../../services/auth';
import {
  AuthSessionState,
  DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS,
} from '../../services/auth-session-state';
import { Toast } from '../../services/toast';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObOtpInput } from '../../ui/primitives/ob-otp-input/ob-otp-input';
import {
  extractRetryAfterSeconds,
  formatCountdownMmSs,
  formatWaitDurationHuman,
  isInvalidOrExpiredVerificationCodeError,
} from '../../utils/http-error';

type PopupViewState = 'sending' | 'otp' | 'send-error' | 'success';

@Component({
  selector: 'app-required-info-modal',
  standalone: true,
  imports: [LucideAngularModule, ObButton, ObOtpInput],
  templateUrl: './required-info-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequiredInfoModal implements OnInit, AfterViewInit {
  private readonly auth = inject(Auth);
  private readonly sessionState = inject(AuthSessionState);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  private readonly destroyRef = inject(DestroyRef);

  verified = output<void>();

  @ViewChild('dialogEl')
  private dialogEl?: ElementRef<HTMLDialogElement>;

  @ViewChild(ObOtpInput)
  private otpInput?: ObOtpInput;

  protected readonly email = computed(() => this.sessionState.user()?.email ?? '');
  protected readonly totalPending = computed(() =>
    Math.max(1, this.sessionState.pendingRequirementsCount())
  );

  protected readonly viewState = signal<PopupViewState>('sending');
  protected readonly code = signal<string>('');
  protected readonly isVerifying = signal(false);
  protected readonly isResending = signal(false);
  protected readonly isLoggingOut = signal(false);
  protected readonly hasInvalidCode = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly sendErrorMessage = signal<string>(
    'Nosso serviço de envio de e-mails está temporariamente indisponível. Tente novamente em instantes.'
  );
  protected readonly showLockNotice = signal(false);

  protected readonly resendRemainingSeconds = signal(0);
  protected readonly isResendLocked = computed(() => this.resendRemainingSeconds() > 0);
  protected readonly formattedResendCooldown = computed(() =>
    formatCountdownMmSs(this.resendRemainingSeconds())
  );

  protected readonly verifyRateLimitSeconds = signal(0);
  protected readonly isVerifyRateLimited = computed(() => this.verifyRateLimitSeconds() > 0);
  protected readonly formattedVerifyRateLimit = computed(() =>
    formatCountdownMmSs(this.verifyRateLimitSeconds())
  );

  private resendIntervalId: ReturnType<typeof setInterval> | null = null;
  private verifyLimitIntervalId: ReturnType<typeof setInterval> | null = null;
  private lockNoticeTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private unlockTimeoutId: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearResendTimer();
      this.clearVerifyLimitTimer();
      this.clearLockNoticeTimer();
      this.clearUnlockTimer();
      this.closeNativeDialog();
    });
  }

  ngOnInit(): void {
    this.dispatchInitialCode();
  }

  ngAfterViewInit(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog && typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog && event.target === dialog) {
      this.triggerLockNotice();
    }
  }

  onNativeCancel(event: Event): void {
    event.preventDefault();
    this.triggerLockNotice();
  }

  dispatchInitialCode(): void {
    this.viewState.set('sending');
    this.errorMessage.set(null);
    this.hasInvalidCode.set(false);

    this.auth.resendEmailVerification().subscribe({
      next: (res) => {
        if (res?.message && /already verified/i.test(res.message)) {
          this.completeVerificationImmediately();
          return;
        }
        this.viewState.set('otp');
        this.startResendCountdown(DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS);
        this.focusOtpNextFrame();
      },
      error: (err) => {
        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(
            err,
            DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS
          );
          this.viewState.set('otp');
          this.startResendCountdown(seconds);
          this.toast.warning(
            `Já enviamos um código há pouco. Digite o código recebido ou aguarde ${formatWaitDurationHuman(seconds)} para solicitar outro.`,
            'Código já enviado'
          );
          this.focusOtpNextFrame();
          return;
        }

        const msg =
          err?.status === 503
            ? 'Nosso serviço de envio de e-mails está temporariamente indisponível. Tente novamente em instantes.'
            : 'Não foi possível enviar o código de verificação agora. Verifique sua conexão e tente novamente.';
        this.sendErrorMessage.set(msg);
        this.viewState.set('send-error');
      },
    });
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

    this.auth.verifyEmail(code).subscribe({
      next: () => {
        this.isVerifying.set(false);
        this.handleVerifiedSuccess();
      },
      error: (err) => {
        this.isVerifying.set(false);

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(err, 60);
          this.startVerifyLimitCountdown(seconds);
          this.toast.warning(
            `Muitas tentativas de verificação. Aguarde ${formatWaitDurationHuman(seconds)} para tentar novamente.`,
            'Muitas tentativas'
          );
          return;
        }

        if (err?.status === 400) {
          this.hasInvalidCode.set(true);
          const msg = isInvalidOrExpiredVerificationCodeError(err)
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

    this.isResending.set(true);
    this.errorMessage.set(null);
    this.hasInvalidCode.set(false);

    this.auth.resendEmailVerification().subscribe({
      next: (res) => {
        this.isResending.set(false);
        if (res?.message && /already verified/i.test(res.message)) {
          this.completeVerificationImmediately();
          return;
        }
        this.code.set('');
        this.otpInput?.clear(true);
        this.startResendCountdown(DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS);
        this.toast.success(
          'Um novo código de 6 dígitos foi enviado para o seu e-mail. Códigos anteriores foram invalidados.',
          'Novo código enviado'
        );
      },
      error: (err) => {
        this.isResending.set(false);

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(
            err,
            DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS
          );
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
          this.closeNativeDialog();
          this.sessionState.clearSession();
          this.toast.info('Você saiu da sua conta.', 'Sessão encerrada');
          this.router.navigate(['/login']);
        })
      )
      .subscribe({
        error: () => {},
      });
  }

  private handleVerifiedSuccess(): void {
    this.viewState.set('success');
    this.clearUnlockTimer();
    this.unlockTimeoutId = setTimeout(() => {
      this.completeVerificationImmediately();
    }, 650);
  }

  private completeVerificationImmediately(): void {
    this.clearUnlockTimer();
    this.closeNativeDialog();
    this.sessionState.markEmailVerified();
    this.toast.success('E-mail confirmado! Seu fluxo de caixa foi liberado.', 'Conta verificada');
    this.verified.emit();
  }

  private triggerLockNotice(): void {
    this.showLockNotice.set(true);
    this.clearLockNoticeTimer();
    this.lockNoticeTimeoutId = setTimeout(() => {
      this.showLockNotice.set(false);
    }, 2600);
  }

  private focusOtpNextFrame(): void {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this.otpInput?.focusFirstEmpty());
    }
  }

  private closeNativeDialog(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog && dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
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

  private clearLockNoticeTimer(): void {
    if (this.lockNoticeTimeoutId !== null) {
      clearTimeout(this.lockNoticeTimeoutId);
      this.lockNoticeTimeoutId = null;
    }
  }

  private clearUnlockTimer(): void {
    if (this.unlockTimeoutId !== null) {
      clearTimeout(this.unlockTimeoutId);
      this.unlockTimeoutId = null;
    }
  }
}
