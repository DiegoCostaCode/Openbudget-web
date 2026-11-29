import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../services/auth';
import { Toast } from '../../services/toast';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObCard } from '../../ui/components/ob-card/ob-card';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ObButton, ObCard],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(Toast);

  form: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  errorMessage = signal<string | null>(null);
  isLoading = signal(false);

  login(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.isLoading.set(true);

    this.auth.login(this.form.value.email, this.form.value.password).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.toast.success('Bem-vindo de volta ao OpenBudget.', 'Sessão iniciada');
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg =
          err?.status === 401
            ? 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.'
            : 'Não foi possível conectar ao servidor. Tente novamente em instantes.';
        this.errorMessage.set(msg);
        this.toast.error(msg, 'Falha ao entrar');
      },
    });
  }
}
