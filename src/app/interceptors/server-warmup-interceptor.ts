import { inject } from '@angular/core';
import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { timer, tap, finalize } from 'rxjs';
import { Toast } from '../services/toast';

const RENDER_IDLE_SLEEP_MS = 14 * 60 * 1000; // Render dorme após ~15 min de inatividade

let activeWarmupToastId: string | null = null;
let lastServerResponseAt: number | null = null;

function isLocalhostRequest(url: string): boolean {
  return url.includes('localhost') || url.includes('127.0.0.1');
}

function mayBeColdStart(): boolean {
  if (lastServerResponseAt === null) return true;
  return Date.now() - lastServerResponseAt > RENDER_IDLE_SLEEP_MS;
}

export const serverWarmupInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(Toast);
  const shouldWatchColdStart = !isLocalhostRequest(req.url) && mayBeColdStart();

  let triggeredWarmup = false;
  let isDone = false;

  // Só avisa sobre "acordar servidor" se puder realmente ser cold start do Render
  const warmupTimer = shouldWatchColdStart
    ? timer(3500).subscribe(() => {
        if (!isDone && mayBeColdStart()) {
          triggeredWarmup = true;
          if (!activeWarmupToastId) {
            activeWarmupToastId = toast.warning(
              'O servidor está iniciando. Isso pode levar de 30 a 45 segundos.',
              'Conectando ao servidor',
              0
            );
          }
        }
      })
    : null;

  return next(req).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse) {
          lastServerResponseAt = Date.now();
          if (triggeredWarmup && activeWarmupToastId) {
            const toastId = activeWarmupToastId;
            activeWarmupToastId = null;
            toast.dismiss(toastId);
            toast.success(
              'Servidor conectado e pronto para uso.',
              'Conexão estabelecida',
              3000
            );
          }
        }
      },
      error: (err) => {
        // Mesmo um 4xx/5xx significa que o servidor já respondeu e está acordado
        if (err && typeof err.status === 'number' && err.status > 0) {
          lastServerResponseAt = Date.now();
        }
        if (triggeredWarmup && activeWarmupToastId) {
          const toastId = activeWarmupToastId;
          activeWarmupToastId = null;
          toast.dismiss(toastId);
        }
      },
    }),
    finalize(() => {
      isDone = true;
      warmupTimer?.unsubscribe();
    })
  );
};
