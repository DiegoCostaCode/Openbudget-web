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
import {
  DEFAULT_RESEND_COOLDOWN_SECONDS,
  PasswordResetState,
} from '../../services/password-reset-state';
import { Toast } from '../../services/toast';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObStepIndicator } from '../../ui/components/ob-step-indicator/ob-step-indicator';
import { ObAuthShell } from '../../ui/patterns/ob-auth-shell/ob-auth-shell';
import {
  extractRetryAfterSeconds,
  formatCountdownMmSs,
  formatWaitDurationHuman,
} from '../../utils/http-error';

type ForgotPasswordView = 'form' | 'sent-success' | 'sent-error';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, ObButton, ObStepIndicator, ObAuthShell],
  templateUrl: './forgot-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPassword implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(Toast);
  private resetState = inject(PasswordResetState);
  private destroyRef = inject(DestroyRef);

  form: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  view = signal<ForgotPasswordView>('form');
  isLoading = signal(false);
  submittedEmail = signal<string>('');
  prefilledFromLogin = signal(false);
  formErrorMessage = signal<string | null>(null);
  sendFailureMessage = signal<string>('');
  cooldownRemainingSeconds = signal(0);

  isCooldownActive = computed(() => this.cooldownRemainingSeconds() > 0);
  formattedCooldown = computed(() => formatCountdownMmSs(this.cooldownRemainingSeconds()));
  hasStoredEmail = computed(() => Boolean(this.resetState.email()));

  private cooldownIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearCooldownTimer());
  }

  ngOnInit(): void {
    const existingEmail = this.resetState.email();
    if (existingEmail) {
      this.form.patchValue({ email: existingEmail });
      this.submittedEmail.set(existingEmail);
      this.prefilledFromLogin.set(this.resetState.emailPrefilledFromLogin());
    }

    const remaining = this.resetState.getRemainingCooldownSeconds();
    if (remaining > 0) {
      this.startLocalCooldown(remaining);
    }
  }

  submit(): void {
    if (this.isCooldownActive()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const email = String(this.form.value.email ?? '').trim();
    this.formErrorMessage.set(null);
    this.isLoading.set(true);
    this.submittedEmail.set(email);
    this.resetState.setEmail(email);

    this.auth.forgotPassword(email).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.resetState.startResendCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
        this.startLocalCooldown(DEFAULT_RESEND_COOLDOWN_SECONDS);
        this.view.set('sent-success');
      },
      error: (err) => {
        this.isLoading.set(false);

        if (err?.status === 400) {
          const msg = 'Informe um endereço de e-mail válido.';
          this.formErrorMessage.set(msg);
          this.form.get('email')?.markAsTouched();
          return;
        }

        if (err?.status === 429) {
          const seconds = extractRetryAfterSeconds(err, DEFAULT_RESEND_COOLDOWN_SECONDS);
          this.resetState.startResendCooldown(seconds);
          this.startLocalCooldown(seconds);
          const waitLabel = formatWaitDurationHuman(seconds);
          const msg = `Aguarde ${waitLabel} antes de solicitar um novo código de verificação.`;
          this.formErrorMessage.set(null);
          this.toast.warning(msg, 'Aguarde para reenviar');
          return;
        }

        if (err?.status === 503) {
          this.sendFailureMessage.set(
            'Nosso serviço de envio de e-mails está temporariamente indisponível. Tente novamente em alguns instantes.'
          );
        } else {
          this.sendFailureMessage.set(
            'Houve uma falha de comunicação ao processar sua solicitação. Verifique sua conexão e tente novamente.'
          );
        }

        this.view.set('sent-error');
        this.toast.error(this.sendFailureMessage(), 'Falha no envio');
      },
    });
  }

  goToVerifyCode(): void {
    if (!this.resetState.email() && this.submittedEmail()) {
      this.resetState.setEmail(this.submittedEmail());
    }
    this.router.navigate(['/reset-password/verify']);
  }

  useAnotherEmail(): void {
    this.view.set('form');
    this.formErrorMessage.set(null);
    this.prefilledFromLogin.set(false);
  }

  retryFromError(): void {
    this.view.set('form');
    this.formErrorMessage.set(null);
  }

  private startLocalCooldown(seconds: number): void {
    this.clearCooldownTimer();
    this.cooldownRemainingSeconds.set(seconds);

    this.cooldownIntervalId = setInterval(() => {
      const next = this.cooldownRemainingSeconds() - 1;
      if (next <= 0) {
        this.clearCooldownTimer();
        this.cooldownRemainingSeconds.set(0);
      } else {
        this.cooldownRemainingSeconds.set(next);
      }
    }, 1000);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownIntervalId !== null) {
      clearInterval(this.cooldownIntervalId);
      this.cooldownIntervalId = null;
    }
  }
}
