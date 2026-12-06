# OpenBudget App

Frontend SPA do **OpenBudget** para controle financeiro pessoal e projeção de fluxo de caixa, construído em **Angular 21 (Standalone + Signals)** com **Tailwind CSS v4** seguindo o Design System **OpenBudget 2.0 · Obsidian Clarity** ([DESIGN.md](./DESIGN.md)).

## Stack

- **Angular 21.2** (Standalone Components, `OnPush`, Signals, `@if`/`@for`)
- **Tailwind CSS v4** (`src/tokens.css` + `src/styles.css`)
- **Lucide Angular** (`lucide-angular`)
- **RxJS** + `HttpClient` com autenticação por cookie `HttpOnly` (`withCredentials: true`)
- **Vitest** para testes unitários

## Rotas principais

| Rota | Acesso | Descrição |
|---|---|---|
| `/` | Protegida (`authGuard`) | Dashboard financeiro (Hero de Decisão, projeção `30D/90D/12M/Mês`, próximas contas, categorias e extrato diário) |
| `/login` | Pública | Autenticação com botão de olho na senha, link *"Esqueci minha senha"* e tratamento de lockout/rate limit (`429`) |
| `/register` | Pública | Criação de conta com checklist de requisitos em tempo real e botão de olho |
| `/forgot-password` | Pública | Etapa 1 da recuperação de senha (e-mail pré-preenchido do login, feedback anti-enumeração, cooldown de 60s e tratamento de `429`/`503`) |
| `/reset-password/verify` | Pública | Etapa 2 — verificação de código OTP de 6 dígitos e reenvio com cooldown de 60s |
| `/reset-password/new` | Protegida (`resetTokenGuard`) | Etapa 3 — definição e confirmação de nova senha com `resetToken` mantido apenas em memória |

## Arquitetura de UI (4 camadas)

- `src/tokens.css` & `src/styles.css` — Tokens semânticos **Obsidian Clarity**
- `src/app/ui/primitives/` — Primitivos (`ob-button`, `ob-badge`, `ob-checkbox`, `ob-currency-input`, `ob-password-input`, `ob-otp-input`, `ob-money`, `ob-date`, `ob-dot`, `ob-icon-box`, `ob-marker`)
- `src/app/ui/components/` — Moléculas (`ob-card`, `ob-modal`, `ob-toast`, `ob-password-checklist`, `ob-projection-chart`, `ob-safe-bar`, `ob-segmented-control`, `ob-ledger-row`, etc.)
- `src/app/ui/patterns/` — Organismos (`ob-app-header`, `ob-auth-shell`, `ob-decision-hero`, `ob-ledger`, `ob-day-details`, `ob-recurrences-panel`, `ob-mobile-bottom-nav`, etc.)
- `src/app/pages/` — Páginas de rota (`home`, `login`, `register`, `forgot-password`, `verify-reset-code`, `reset-password`)

## Comandos

```bash
# Servidor de desenvolvimento (http://localhost:4200)
npm start

# Testes unitários (Vitest)
npx ng test --watch=false

# Build de produção
npm run build
```

> Configure `.env` a partir de `.env.example` (`API_URL`, padrão `http://localhost:8080/`). Os scripts `start`, `build` e `test` sincronizam automaticamente os arquivos de ambiente via `scripts/set-env.mjs`.
