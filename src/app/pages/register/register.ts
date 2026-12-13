import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';
import {
  AuthSessionState,
  DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS,
} from '../../services/auth-session-state';
import { Toast } from '../../services/toast';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObPasswordInput } from '../../ui/primitives/ob-password-input/ob-password-input';
import {
  OB_PASSWORD_PATTERN,
  ObPasswordChecklist,
} from '../../ui/components/ob-password-checklist/ob-password-checklist';
import { ObAuthShell } from '../../ui/patterns/ob-auth-shell/ob-auth-shell';
import { extractRetryAfterSeconds, formatWaitDurationHuman } from '../../utils/http-error';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ObButton,
    ObPasswordInput,
    ObPasswordChecklist,
    ObAuthShell,
  ],
  templateUrl: './register.html',
  styleUrl: './register.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Register {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private sessionState = inject(AuthSessionState);
  private router = inject(Router);
  private toast = inject(Toast);

  form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [Validators.required, Validators.minLength(6), Validators.pattern(OB_PASSWORD_PATTERN)],
    ],
  });

  currentPassword = signal<string>('');
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);

  onPasswordChange(value: string): void {
    this.currentPassword.set(value || '');
  }

  register(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.isLoading.set(true);

    const { name, email, password } = this.form.value;

    this.auth.register({ name, email, password }).subscribe({
      next: (created) => {
        this.isLoading.set(false);
        const registeredEmail = created?.email || email;
        this.sessionState.startPostSignupVerification(
          registeredEmail,
          DEFAULT_EMAIL_VERIFICATION_COOLDOWN_SECONDS
        );
        this.toast.success(
          `Enviamos um código de 6 dígitos para ${registeredEmail}.`,
          'Conta criada'
        );
        this.router.navigate(['/verify-email']);
      },
      error: (err) => {
        this.isLoading.set(false);
        let msg: string;
        if (err?.status === 409) {
          msg = 'Este e-mail já está cadastrado.';
        } else if (err?.status === 429) {
          const waitLabel = formatWaitDurationHuman(extractRetryAfterSeconds(err, 60));
          msg = `Muitas tentativas de cadastro em sequência. Aguarde ${waitLabel} para tentar novamente.`;
        } else if (err?.status === 503) {
          msg =
            'Nosso serviço de envio de e-mails está temporariamente indisponível. Sua conta não foi criada — tente novamente em instantes.';
        } else {
          msg = 'Não foi possível criar a conta. Verifique os dados informados.';
        }
        this.errorMessage.set(msg);
        this.toast.error(
          msg,
          err?.status === 503 ? 'Serviço indisponível' : 'Falha no cadastro'
        );
      },
    });
  }
}
