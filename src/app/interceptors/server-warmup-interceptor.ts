import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { timer, tap, finalize } from 'rxjs';
import { Toast } from '../services/toast';

let activeWarmupToastId: string | null = null;

export const serverWarmupInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(Toast);
  let triggeredWarmup = false;
  let isDone = false;

  // Se a requisição demorar mais de 3.5 segundos sem responder, assume que o Render está acordando
  const warmupTimer = timer(3500).subscribe(() => {
    if (!isDone) {
      triggeredWarmup = true;
      if (!activeWarmupToastId) {
        activeWarmupToastId = toast.warning(
          'O servidor está iniciando. Isso pode levar de 30 a 45 segundos.',
          'Conectando ao servidor',
          0
        );
      }
    }
  });

  return next(req).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse && triggeredWarmup && activeWarmupToastId) {
          const toastId = activeWarmupToastId;
          activeWarmupToastId = null;
          toast.dismiss(toastId);
          toast.success(
            'Servidor conectado e pronto para uso.',
            'Conexão estabelecida',
            3000
          );
        }
      },
      error: () => {
        if (triggeredWarmup && activeWarmupToastId) {
          const toastId = activeWarmupToastId;
          activeWarmupToastId = null;
          toast.dismiss(toastId);
        }
      },
    }),
    finalize(() => {
      isDone = true;
      warmupTimer.unsubscribe();
    })
  );
};
