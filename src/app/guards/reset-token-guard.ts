import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PasswordResetState } from '../services/password-reset-state';
import { Toast } from '../services/toast';

/**
 * Ensures the user holds an active in-memory `resetToken` before accessing
 * Step 3 (`/reset-password/new`). If the page was reloaded or the token
 * expired, redirects back to `/forgot-password`.
 */
export const resetTokenGuard: CanActivateFn = () => {
  const state = inject(PasswordResetState);
  const router = inject(Router);
  const toast = inject(Toast);

  if (state.hasValidResetToken()) {
    return true;
  }

  state.clearResetToken();
  toast.warning(
    'Sua sessão de recuperação expirou ou foi reiniciada. Solicite um novo código para continuar.',
    'Sessão expirada'
  );
  return router.createUrlTree(['/forgot-password']);
};
