import { Routes } from '@angular/router';
import { Login } from './pages/login/login';
import { Register } from './pages/register/register';
import { VerifyEmail } from './pages/verify-email/verify-email';
import { ForgotPassword } from './pages/forgot-password/forgot-password';
import { VerifyResetCode } from './pages/verify-reset-code/verify-reset-code';
import { ResetPassword } from './pages/reset-password/reset-password';
import { Home } from './pages/home/home';
import { authGuard } from './guards/auth-guard';
import { resetTokenGuard } from './guards/reset-token-guard';

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: 'register', component: Register },
  { path: 'verify-email', component: VerifyEmail },
  { path: 'forgot-password', component: ForgotPassword },
  { path: 'reset-password/verify', component: VerifyResetCode },
  { path: 'reset-password/new', component: ResetPassword, canActivate: [resetTokenGuard] },
  { path: '', component: Home, canActivate: [authGuard] },
];
