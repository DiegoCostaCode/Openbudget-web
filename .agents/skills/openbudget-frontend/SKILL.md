---
name: openbudget-frontend
description: >-
  Guia de arquitetura, padrões de código, componentização em 4 camadas, design tokens Obsidian Clarity 2.0 e fluxo de dados/autenticação do frontend OpenBudget (openbudget-app) — Angular 21 / Tailwind CSS v4 / Signals / RxJS / Cookie HttpOnly / Recuperação de Senha (Handoff 2.2).
  Use esta skill SEMPRE antes de criar, alterar, revisar ou depurar componentes, páginas, serviços, rotas e estilos neste repositório.
---

# OpenBudget App — Arquitetura & Padrões do Frontend

Aplicação SPA de finanças pessoais desenvolvida em **Angular 21 (Standalone)** consumindo a API REST do backend Spring Boot (`http://localhost:8080/`, todas as rotas com barra final `/`).

---

## 1. Stack Tecnológica

| Camada / Ferramenta | Detalhes |
|---|---|
| **Framework** | Angular **21.2.0** (Standalone Components, Control Flow `@if` / `@for`, Signals, `ChangeDetectionStrategy.OnPush`) |
| **Estilização** | **Tailwind CSS v4** (`@tailwindcss/postcss`, `@import "tailwindcss";` + `@import "./tokens.css";` em `src/styles.css` — `src/tokens.css` centraliza o `@theme` **Obsidian Clarity 2.0** com reset estrito) |
| **Tipografia** | `Plus Jakarta Sans` (interface em *sentence case*) + `JetBrains Mono` (`tabular-nums`, exclusivamente para valores monetários, datas, códigos OTP, horizontes `30D/90D/12M` e cronômetros) |
| **Iconografia** | **Lucide** (`lucide-angular`, `stroke-width="2"`), ícones registrados explicitamente em `LucideAngularModule.pick(...)` no `src/app/app.config.ts` |
| **Locale & Moeda** | `LOCALE_ID = 'pt-BR'` (`registerLocaleData(localePt)`) e `DEFAULT_CURRENCY_CODE = 'BRL'` em `app.config.ts` |
| **Gerenciamento de Estado** | Angular Signals (`signal`, `computed`, `input`, `output`, `model`) |
| **Comunicação HTTP** | `HttpClient` com `serverWarmupInterceptor` e `authInterceptor` (`withCredentials: true` + redirect `401`) |
| **Build / Testes** | `@angular/build` (esbuild/Vite), **Vitest** (`npx ng test --watch=false`) |

---

## 2. Estrutura do Projeto (`src/app/`)

Cada componente de UI em `src/app/ui/` reside em sua própria subpasta (`<camada>/<nome-do-componente>/`) com `.ts` e `.html` separados, unificando Desktop e Mobile via media queries responsivas:

```
src/
├── tokens.css                         # @theme Obsidian Clarity 2.0 (reset estrito de cores/raios/sombras)
├── styles.css                         # Tailwind v4 + tokens.css + base + dialog + scrollbar
└── app/
    ├── ui/                            # Design System em 4 camadas (ver DESIGN.md §4–§10)
    │   ├── primitives/                # Nível 1 — Átomos sem regra de negócio:
    │   │                              #   ob-badge, ob-button, ob-checkbox, ob-currency-input,
    │   │                              #   ob-date, ob-dot, ob-icon-box, ob-marker, ob-money,
    │   │                              #   ob-otp-input, ob-password-input
    │   ├── components/                # Nível 2 — Moléculas compostas de primitivos:
    │   │                              #   ob-card, ob-category-bars, ob-custom-period-bar,
    │   │                              #   ob-ledger-row, ob-metric-block, ob-modal, ob-overview-mini,
    │   │                              #   ob-panel, ob-panel-bar, ob-password-checklist,
    │   │                              #   ob-projection-chart, ob-safe-bar, ob-segmented-control,
    │   │                              #   ob-stat, ob-toast, ob-transaction-item, ob-upcoming-list
    │   ├── patterns/                  # Nível 3 — Organismos/shells reutilizáveis:
    │   │                              #   ob-app-header, ob-auth-shell, ob-daily-allowance-card,
    │   │                              #   ob-day-details, ob-decision-hero, ob-insights-panel,
    │   │                              #   ob-ledger, ob-mobile-bottom-nav, ob-monthly-goal-thermometer,
    │   │                              #   ob-projection-watermark-chart, ob-recurrences-panel, ob-toolbar
    │   └── utils/                     # formatters.ts (datas ISO, moeda BRL)
    ├── components/                    # Modais e formulários de domínio:
    │                                  #   transaction-form, category-form, recurrence-modal,
    │                                  #   custom-period-modal, savings-target-modal
    ├── pages/                         # Nível 4 — Rotas / páginas:
    │   ├── home/                      # Dashboard principal (protegido por authGuard)
    │   ├── login/                     # Autenticação + lockout/rate limit 429 + link "Esqueci minha senha"
    │   ├── register/                  # Criação de conta + checklist de senha + tratamento 429
    │   ├── forgot-password/           # Etapa 1 reset (e-mail pré-preenchido + feedback sucesso/falha)
    │   ├── verify-reset-code/         # Etapa 2 reset (OTP 6 dígitos + reenvio 60s)
    │   └── reset-password/            # Etapa 3 reset (nova senha + confirmação, protegido por resetTokenGuard)
    ├── guards/                        # auth-guard.ts, reset-token-guard.ts
    ├── interceptors/                  # auth-interceptor.ts, server-warmup-interceptor.ts
    ├── models/                        # categories.ts, recurrences.ts, telemetry.ts, transactions.ts
    ├── services/                      # api.ts, auth.ts, password-reset-state.ts, categories.ts,
    │                                  # preferences.ts, recurrences.ts, telemetry.ts, toast.ts, transactions.ts
    ├── utils/                         # http-error.ts (Retry-After + fallback, erros 400/429)
    ├── app.config.ts                  # Providers globais, LOCALE_ID pt-BR, LucideAngularModule.pick
    └── app.routes.ts                  # Rotas públicas (auth/reset) e rota protegida ("")
```

---

## 3. Fluxo de Autenticação, Recuperação de Senha e Rate Limit (Handoff 2.2)

1. **Sessão via Cookie HttpOnly (`acessToken`)**:
   - Todas as chamadas usam `withCredentials: true` via [`authInterceptor`](file:///C:/Users/diego/Projects/openbudget-app/src/app/interceptors/auth-interceptor.ts) e [`Api`](file:///C:/Users/diego/Projects/openbudget-app/src/app/services/api.ts).
   - Respostas `401 Unauthorized` redirecionam automaticamente para `/login`.
   - Todos os endpoints do backend exigem **barra final (`/`)**.

2. **Recuperação de Senha em 3 Etapas (rotas públicas)**:
   - **Etapa 1 (`/forgot-password`) → `POST auth/forgot-password/`**:
     - Pré-preenche o e-mail caso o usuário já tenha digitado na tela de Login (`PasswordResetState.prefillEmailFromLogin`).
     - **Anti-enumeração:** no `200 OK`, exibe tela intermediária neutra (*"Se o e-mail estiver cadastrado..."*), inicia cooldown de **60s** para reenvio e oferece CTA para `/reset-password/verify` e retorno a `/login`.
     - No `503 Service Unavailable` / erro de rede, exibe tela intermediária de falha preservando o e-mail ao tentar novamente.
   - **Etapa 2 (`/reset-password/verify`) → `POST auth/verify-reset-code/`**:
     - Usa `<ob-otp-input>` (6 dígitos numéricos, paste, teclado) e cronômetro de reenvio de 60s.
     - No `200 OK`, salva `{ resetToken, expiresInSeconds }` **exclusivamente em memória** em [`PasswordResetState`](file:///C:/Users/diego/Projects/openbudget-app/src/app/services/password-reset-state.ts) — **proibido** persistir `resetToken` em `localStorage` ou `sessionStorage`.
   - **Etapa 3 (`/reset-password/new`) → `POST auth/reset-password/`**:
     - Protegida por [`resetTokenGuard`](file:///C:/Users/diego/Projects/openbudget-app/src/app/guards/reset-token-guard.ts): recarregar a página ou expirar o token (10 min) redireciona para `/forgot-password`.
     - Espelha as regras de senha via `OB_PASSWORD_PATTERN` + `<ob-password-checklist>` (mín. 6 chars, 1 maiúscula, 1 minúscula, 1 número) e trata `400` de histórico de senha (`Password does not meet security requirements`) e token expirado (`Invalid or expired reset token`).
     - No `200 OK` (sem login automático), limpa todo o estado em memória (`clearAll()`), exibe confirmação e redireciona para `/login`.

3. **Lockout de Login & Rate Limit (`429 Too Many Requests`)**:
   - Usar sempre [`http-error.ts`](file:///C:/Users/diego/Projects/openbudget-app/src/app/utils/http-error.ts): `extractRetryAfterSeconds(err, fallback)` lê o header `Retry-After` com fallback via parsing de `err.error?.message` e valor default.
   - No Login (`POST auth/`), `429` após 5 erros sinaliza **lockout temporário** com cronômetro ao vivo e atalho direto para `/forgot-password` (redefinir a senha desbloqueia o lockout).

---

## 4. Design System Oficial (**OpenBudget 2.0 · Obsidian Clarity**)

> **FONTE DA VERDADE OBRIGATÓRIA:** Leia [`DESIGN.md`](file:///C:/Users/diego/Projects/openbudget-app/DESIGN.md) e [`src/tokens.css`](file:///C:/Users/diego/Projects/openbudget-app/src/tokens.css) antes de criar ou alterar qualquer elemento visual.

### 4.1. Princípios Essenciais
1. **Profundidade em Obsidiana:** Escada de superfícies `bg-canvas` (`#08080A`) → `bg-surface-sunken` (`#0B0B0E`) → `bg-surface` (`#111115`) → `bg-surface-elevated` (`#191920`) com bordas translúcidas (`border-line`, `border-line-strong`, `border-line-heavy`).
2. **Micro-raios Arquitetônicos (4–8px):** `rounded-sm` (`4px` badges/barras), `rounded-md` (`6px` botões/inputs/OTP), `rounded-lg` (`8px` cards/modais/ícones de status). Proibido `rounded-2xl`/pílulas excessivas e proibido hex solto ou `bg-zinc-*`.
3. **Cor Semântica Contida:** Base neutra escura + `positive` (`#34D399`), `warning` (`#F59E0B`) e `danger` (`#F87171`) sempre combinadas com texto, sinal ou ícone (nunca cor isolada).
4. **Tipografia Híbrida:** `Plus Jakarta Sans` em *sentence case* para UI humana; `JetBrains Mono` com `tabular-nums` (`.ob-num` / `font-mono tabular-nums`) apenas para moeda, datas, OTP, horizontes e contadores.
5. **Linguagem Humana & Acessibilidade:** Português direto sem jargão de terminal, cursor nativo preservado, `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg`, alvos tocáveis `≥ 44×44px` (`h-11` / `size-11`) e respeito a `prefers-reduced-motion`.

---

## 5. Regras Obrigatórias de Componentização & Código

1. **Angular 21 Standalone & Signals:**
   - Sempre `standalone: true` + `ChangeDetectionStrategy.OnPush`.
   - Use `input()`, `input.required()`, `output()`, `model()`, `signal()`, `computed()`.
2. **Disciplina de Componentização em 4 Níveis (`src/app/ui/`):**
   - **Nunca duplique entre páginas:** qualquer shell de layout repetido em 2+ páginas (ex.: `ob-auth-shell`), controle de formulário especializado (ex.: `ob-password-input`, `ob-otp-input`, `ob-currency-input`) ou bloco visual reutilizável (ex.: `ob-password-checklist`) **deve ser extraído imediatamente** para a camada correta (`primitives` → `components` → `patterns`).
   - Cada camada só importa camadas inferiores (`Pages → Patterns → Components → Primitives → Tokens`).
   - **Formulários sem `FormsModule`/`ReactiveFormsModule`:** nunca use `(ngSubmit)` sem importar o módulo correspondente; prefira `ReactiveFormsModule` ou `(submit)="onSubmit($event)"` com `event.preventDefault()`.
3. **Registro de Ícones Lucide:**
   - Todo novo ícone `<lucide-icon name="...">` precisa estar registrado em `LucideAngularModule.pick(...)` em [`app.config.ts`](file:///C:/Users/diego/Projects/openbudget-app/src/app/app.config.ts) e nos providers dos testes Vitest correspondentes.
4. **Checklist & Validação antes de concluir:**
   - Valide os itens do checklist de [`DESIGN.md §11`](file:///C:/Users/diego/Projects/openbudget-app/DESIGN.md#L538-L553).
   - Execute `npx ng test --watch=false` (cobrindo fluxos principais e erros `400`, `429`, `503`) e `npx ng build --configuration=development` antes de entregar.
