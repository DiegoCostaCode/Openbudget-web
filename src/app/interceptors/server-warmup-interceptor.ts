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
        activeWarmupToastId = toast.info(
          'Isso pode levar de 30 a 45 segundos. Por favor, aguarde!',
          'OFFLINE // SERVIDOR SE RECUPERANDO',
          0 // Fica fixo na tela até responder
        );
      }
    }
  });

  return next(req).pipe(
    tap({
      next: (event) => {
        // Se a requisição respondeu e o toast de aviso estava aberto, fecha ele e mostra sucesso
        if (event instanceof HttpResponse && triggeredWarmup && activeWarmupToastId) {
          const toastId = activeWarmupToastId;
          activeWarmupToastId = null;
          toast.dismiss(toastId);
          toast.success(
            'Servidor conectado e pronto para uso!',
            'ONLINE // SERVIDOR ATIVO',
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
