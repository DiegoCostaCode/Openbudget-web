import {
  APP_INITIALIZER,
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
  importProvidersFrom,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import {
  LucideAngularModule,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Repeat,
  Check,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Calendar,
  Search,
  Shield,
  ShieldCheck,
  AlertTriangle,
  Minimize2,
  Maximize2,
  Trash2,
  Pencil,
  LayoutGrid,
  List,
  Eye,
  EyeOff,
  MailCheck,
  AlertCircle,
  Info,
  Clock,
  ArrowLeft,
  Lock,
  CheckCircle2,
} from 'lucide-angular';

import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth-interceptor';
import { serverWarmupInterceptor } from './interceptors/server-warmup-interceptor';
import { environment } from '../environments/environment';

registerLocaleData(localePt, 'pt-BR');

export function wakeUpServerFactory(http: HttpClient) {
  return () => {
    const baseUrl = environment.apiUrl.replace(/\/+$/, '');
    // Ping silencioso em background
    http.get(`${baseUrl}/health/`).subscribe({
      next: () => console.log('[Health] Servidor ativo.'),
      error: () => console.log('[Health] Acordando container no Render...'),
    });
  };
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([serverWarmupInterceptor, authInterceptor])),
    {
      provide: APP_INITIALIZER,
      useFactory: wakeUpServerFactory,
      deps: [HttpClient],
      multi: true,
    },
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
    importProvidersFrom(
      LucideAngularModule.pick({
        ArrowDownLeft,
        ArrowUpRight,
        Plus,
        Repeat,
        Check,
        X,
        ChevronDown,
        ChevronLeft,
        ChevronRight,
        LogOut,
        Calendar,
        Search,
        Shield,
        ShieldCheck,
        AlertTriangle,
        Minimize2,
        Maximize2,
        Trash2,
        Pencil,
        LayoutGrid,
        List,
        Eye,
        EyeOff,
        MailCheck,
        AlertCircle,
        Info,
        Clock,
        ArrowLeft,
        Lock,
        CheckCircle2,
      })
    ),
  ],
};
