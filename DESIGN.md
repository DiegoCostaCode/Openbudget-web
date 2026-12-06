# DESIGN.md — OpenBudget 2.0 · Obsidian Clarity

> Especificação normativa de design do frontend OpenBudget (Angular 21 + Tailwind CSS v4).
> Escrita para orientar pessoas **e agentes de IA** sem ambiguidade. Evolução da v1 (*Technical Brutalism*) para **Obsidian Clarity**: tema escuro profundo com clareza financeira imediata, micro-raios arquitetônicos (`4px–8px`), tipografia híbrida humana e cor semântica contida.

---

## 0. Como usar este documento

1. **Fonte da verdade:** este arquivo. O protótipo interativo de referência é [`prototype.html`](./prototype.html), e os arquivos [`tokens.css`](./tokens.css) e [`styles.css`](./styles.css) espelham diretamente a §3.
2. **Hierarquia obrigatória:** `Tokens → Primitivos → Componentes → Padrões → Layouts`. Cada nível só consome níveis abaixo dele.
3. **Zero tokens improvisados:** não use `bg-zinc-*`, `rounded-2xl`, hex soltos ou opacidades arbitrárias em componentes. Use apenas os tokens semânticos da §2 e §3.
4. **Classes canônicas:** as classes descritas aqui representam o contrato visual. Preserve proporções, contrastes e estados interativos.
5. Antes de entregar qualquer tela ou componente, valide todos os itens do **checklist da §11**.

---

## 1. Princípios

| # | Princípio | Regra prática |
|---|---|---|
| P1 | **Profundidade em Obsidiana** | Separação de planos por escada de superfícies (`#08080A → #111115 → #191920`) com bordas sutis (`white/8` a `white/14`), em vez de caixas pretas recortadas por bordas duras. |
| P2 | **Micro-raios arquitetônicos (4–8px)** | Geometria precisa e acolhedora: `4px` em badges/barras, `6px` em botões/inputs/itens, `8px` em cards/painéis/modais. Proibido `0px` rígido generalizado e proibido pílula/arredondamento excessivo (`16px–24px`). |
| P3 | **Cor semântica contida** | Base neutra escura + **esmeralda** (entradas, folga, meta atingida), **âmbar** (vencimentos próximos, menor saldo projetado, atenção) e **coral** (saldo negativo, risco crítico, erro). Saídas comuns permanecem neutras claras para evitar fadiga visual. |
| P4 | **Tipografia híbrida e tabular** | `Plus Jakarta Sans` em *sentence case* para leitura humana (títulos, descrições, botões, rótulos) + `JetBrains Mono` com `tabular-nums` **exclusivamente** para valores monetários, datas, horizontes (`30D/90D/12M`) e eixos de gráfico. |
| P5 | **Hierarquia orientada a decisão** | O usuário vê de imediato **onde está e quanto pode gastar hoje** (Hero de Decisão + Curva de Projeção), antes de mergulhar no detalhamento do extrato. |
| P6 | **Linguagem humana e direta** | Português natural e objetivo (*"Sair"*, *"Novo lançamento"*, *"Pode gastar hoje"*, *"Só dias com movimento"*). Proibido colchetes de terminal (`[ SAIR ]`), barras de comentário (`// SEM MOVIMENTAÇÕES`) ou jargão técnico. |
| P7 | **Igualdade Desktop e Mobile** | Desktop e Mobile têm a mesma inteligência financeira (projeção `30D/90D/12M`, gasto seguro, contas futuras e extrato filtrável), reorganizados para mouse/teclado ou polegar sem controles duplicados. |

---

## 2. Tokens

### 2.1 Paleta primitiva (referência — não usar diretamente em componentes)

| Primitivo | Hex | Papel |
|---|---|---|
| `obsidian-950` | `#08080A` | Canvas principal da aplicação |
| `obsidian-925` | `#0B0B0E` | Superfície rebaixada (inputs, trilhas, gavetas) |
| `obsidian-900` | `#111115` | Superfície primária de cards e painéis |
| `obsidian-850` | `#191920` | Superfície elevada, hover e destaque |
| `obsidian-800` | `#23232D` | Thumb de scrollbar / estado pressionado |
| `slate-100` | `#F4F4F7` | Branco quente principal (evita ofuscamento puro) |
| `slate-200` | `#C8C8D2` | Texto secundário e saídas regulares |
| `slate-300` | `#9494A3` | Rótulos, metadados e eixos |
| `slate-400` | `#828293` | Metadados discretos (ainda ≥ 4,5:1 sobre `surface`) |
| `emerald-400` | `#34D399` | Semântico positivo / folga / entrada |
| `emerald-500` | `#10B981` | Borda e preenchimento forte positivo |
| `amber-500` | `#F59E0B` | Semântico de atenção / vencimento próximo / menor saldo |
| `coral-400` | `#F87171` | Semântico de risco crítico / saldo negativo / erro |
| `coral-500` | `#EF4444` | Borda e ação destrutiva forte |

### 2.2 Tokens semânticos de cor (**únicos permitidos em componentes**)

**Superfícies**

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `canvas` | `#08080A` | `bg-canvas` | Fundo global da página |
| `surface-sunken` | `#0B0B0E` | `bg-surface-sunken` | Campos de formulário, cabeçalho de tabela, trilhas de barra, gaveta interna |
| `surface` | `#111115` | `bg-surface` | Cards, painéis, modais, barra superior e navegação mobile |
| `surface-elevated` | `#191920` | `bg-surface-elevated` | Hover de cards/botões secundários, item ativo em segmented control, tooltips |

**Tints (sobreposição translúcida neutra)**

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `tint-hover` | `rgb(255 255 255 / 0.03)` | `hover:bg-tint-hover` | Hover sutil em linhas do extrato |
| `tint-selected` | `rgb(255 255 255 / 0.05)` | `bg-tint-selected` | Linha selecionada / fundo neutro suave |
| `tint-strong` | `rgb(255 255 255 / 0.09)` | `bg-tint-strong` | Chips neutros e hover de controle compacto |

**Linhas (bordas e divisores)**

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `line-faint` | `rgb(255 255 255 / 0.05)` | `border-line-faint` / `divide-line-faint` | Divisores internos de lista e grade do gráfico |
| `line` | `rgb(255 255 255 / 0.08)` | `border-line` | Borda padrão de cards, cabeçalho, painéis e barras |
| `line-strong` | `rgb(255 255 255 / 0.14)` | `border-line-strong` | Controles, botões secundários, inputs e cards elevados |
| `line-heavy` | `rgb(255 255 255 / 0.26)` | `border-line-heavy` | Foco de campo e divisores de ênfase |

**Texto (contraste auditado WCAG AA em modo escuro)**

| Token | Valor | Classe | Uso | Contraste em `surface` (`#111115`) |
|---|---|---|---|---|
| `fg` | `#F4F4F7` | `text-fg` | Títulos, saldo atual, valores em destaque, descrições principais | **17,4:1** |
| `fg-secondary` | `#C8C8D2` | `text-fg-secondary` | Texto corrido, valores de saída comuns, saldo projetado | **11,4:1** |
| `fg-muted` | `#9494A3` | `text-fg-muted` | Rótulos de KPI, datas de linha, legendas, eixos de gráfico | **6,3:1** |
| `fg-subtle` | `#828293` | `text-fg-subtle` | Metadados auxiliares, traço de ausência (`—`), dias sem movimento | **5,0:1** (≥ 4,5:1 em `surface-elevated`) |

**Ação primária**

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `accent` | `#F4F4F7` | `bg-accent` / `border-accent` | Botão primário (`Novo lançamento`, salvar) |
| `accent-hover` | `#FFFFFF` | `hover:bg-accent-hover` | Hover do botão primário |
| `on-accent` | `#08080A` | `text-on-accent` | Texto e ícone sobre `accent` (contraste 18,4:1) |

**Semântica financeira (uso estritamente orientado a estado)**

| Papel | Texto / Traço | Fundo sutil | Borda | Uso |
|---|---|---|---|---|
| **Positivo** | `positive` `#34D399` (10,4:1) | `positive-dim` `rgb(52 211 153 / 0.12)` | `positive-border` `rgb(52 211 153 / 0.30)` | Entradas (`+ R$`), fluxo saudável, gasto seguro disponível, curva futura saudável |
| **Atenção** | `warning` `#F59E0B` (8,8:1) | `warning-dim` `rgb(245 158 11 / 0.12)` | `warning-border` `rgb(245 158 11 / 0.30)` | Contas vencendo em ≤ 3 dias, menor saldo projetado, aproximação da meta |
| **Risco / Erro** | `danger` `#F87171` (6,8:1) | `danger-dim` `rgb(248 113 113 / 0.12)` | `danger-border` `rgb(248 113 113 / 0.30)` | Saldo negativo projetado, estouro do limite diário, validação de formulário, exclusão |

> **Regra de cor:** nunca use cor como único indicador. Entradas e saídas sempre combinam **sinal (`+` / `-`) + ícone direcional + cor**; selos de saúde sempre combinam **texto explícito + ponto/ícone + cor**.

### 2.3 Tipografia híbrida

| Token | Família | Pesos carregados | Uso exclusivo |
|---|---|---|---|
| `font-sans` (**padrão do `body`**) | `"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif` | 400, 500, 600, 700, 800 | Títulos, descrições, botões, abas, rótulos, mensagens, modais |
| `font-mono` | `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace` | 400, 500, 600, 700 | Valores monetários, datas, percentuais, eixos de gráfico, seletor `30D/90D/12M` |

**Escala tipográfica**

| Classe | Tamanho / altura de linha | Uso |
|---|---|---|
| `text-micro` | `11px` / `15px` | Badges compactos, rótulos de eixo de gráfico, legenda de barra inferior mobile |
| `text-xs` | `12px` / `16px` | Metadados, cabeçalhos de coluna, rótulos de KPI, datas auxiliares |
| `text-sm` | `14px` / `20px` | **Base operacional** (botões, linhas de extrato, próximas contas, categorias) |
| `text-base` | `16px` / `24px` | **Base de leitura e inputs** (evita zoom automático no iOS em formulários) |
| `text-lg` | `18px` / `26px` | Títulos de modal e cabeçalhos de seção |
| `text-2xl` | `24px` / `32px` | Saldo mobile / KPIs secundários de destaque |
| `text-3xl` | `30px` / `36px` | Saldo principal e Gasto Seguro Hoje (Hero desktop) |

**Regras de caixa e números:**
- **Sentence case** por padrão em toda a interface (`"Novo lançamento"`, `"Extrato diário"`, `"Próximas contas"`).
- `uppercase` restrito apenas a cabeçalhos de coluna de tabela (`11px`, `tracking-wider`) e siglas curtas (`OB`, `30D`, `90D`, `12M`).
- Todo valor monetário, percentual e data usa `font-mono tabular-nums` e `whitespace-nowrap`.

### 2.4 Espaçamento

Grade de **4px** (`0.25rem`). Valores permitidos: `1 · 1.5 · 2 · 2.5 · 3 · 4 · 5 · 6 · 8` (`4px`–`32px`). Proibido valores arbitrários.

| Papel | Valor | Classe |
|---|---|---|
| Container máximo (desktop) | `1280px` | `max-w-7xl mx-auto` |
| Margem lateral — desktop / mobile | `24px` / `16px` | `px-6` / `px-4` |
| Gap entre blocos principais — desktop / mobile | `16px` / `12px` | `gap-4` / `gap-3` |
| Padding interno de cards — desktop / mobile | `20px` / `16px` | `p-5` / `p-4` |
| Padding de cabeçalho/rodapé de painel | `12px 20px` | `px-5 py-3` |
| Padding de linha do extrato | `12px 20px` | `px-5 py-3` |
| Gap ícone ↔ texto / grupo de botões | `8px` | `gap-2` |
| Área mínima de toque (mobile) | `44px × 44px` | `min-h-11 min-w-11` |

### 2.5 Micro-raios, bordas e profundidade

| Token | Valor | Classe | Uso |
|---|---|---|---|
| `radius-xs` | `2px` | `rounded-xs` | Indicador quadrado de seção / segmentos finos |
| `radius-sm` | `4px` | `rounded-sm` | Badges, pills de status, barras de progresso e gráfico, item do segmented control |
| `radius-md` | `6px` | `rounded-md` | Botões, inputs, selects, container do segmented control, itens de transação |
| `radius-lg` | `8px` | `rounded-lg` | Cards, painéis, extrato, modais, tooltips |
| `radius-full` | `9999px` | `rounded-full` | Exclusivo para pontos de status (`7px`) |

**Sombras:**
- Cards e painéis em fluxo normal: **`shadow-none`** (hierarquia por cor de superfície e borda).
- Camadas sobrepostas (modais, tooltips e toasts): `shadow-overlay` (`0 20px 48px rgb(0 0 0 / 0.55)`).
- Removida permanentemente a sombra `shadow-brutal-step` da v1.

**Camadas (`z-index`):**
- Cabeçalho de colunas fixo do extrato: `z-10`
- Header da aplicação / barra inferior mobile: `z-30`
- Tooltip de gráfico: `z-40`
- Modal (`<dialog>` nativo): `top-layer` nativo do navegador
- Toast de feedback: `z-50`

### 2.6 Movimento

| Contexto | Duração / curva | Propriedades permitidas |
|---|---|---|
| Hover / seleção / toggle | `150ms ease-out` | `background-color`, `border-color`, `color`, `opacity` |
| Abertura de modal / toast | `180ms ease-out` (saída `120ms ease-in`) | `opacity`, `transform` |
| Preenchimento de barra | `240ms ease-out` | `transform` (`scaleX`) ou largura controlada |
| `prefers-reduced-motion: reduce` | `0ms` | Desliga transições e animações não essenciais |

### 2.7 Breakpoints

| Faixa | Layout |
|---|---|
| `< 768px` (375px–767px) | **Mobile dedicado:** barra superior com seletor `30D/90D/12M`, conteúdo em abas (`Início`, `Extrato`, `Fixas`), barra inferior fixa com ação primária única `+`. |
| `768px–1023px` | **Tablet:** header compacto, Hero em 2 colunas, Projeção acima de Próximas Contas + Categorias em 2 colunas, Extrato abaixo. |
| `≥ 1024px` (1024px–1440px+) | **Desktop completo:** Hero em 2 colunas, grade 2 colunas (`1.65fr / 1fr`) com Curva de Projeção + coluna lateral (Próximas contas e Principais saídas), e Extrato Diário Inteligente abaixo. |

### 2.8 Iconografia

- Biblioteca única: **Lucide** (`lucide-angular`), traço consistente `stroke-width="2"` (e `2.25` dentro do botão primário `+`), `stroke-linecap="round"`, `stroke-linejoin="round"`.
- Ícones funcionais inline sempre usam o contrato `.od-icon` (`inline-size: var(--od-icon-size, 1em); block-size: var(--od-icon-size, 1em); flex: none;`) sem estilização global de `svg` (SVGs de gráfico mantêm `viewBox` e dimensões próprias).
- Proibido usar emojis como ícones funcionais.

| Significado | Ícone Lucide |
|---|---|
| Entrada | `arrow-down-left` |
| Saída | `arrow-up-right` |
| Novo lançamento | `plus` |
| Recorrências / Fixas | `repeat` |
| Filtro ativo | `check` / `filter` |
| Busca | `search` |
| Calendário / Hoje | `calendar` |
| Meta / Escudo | `shield-check` / `target` |
| Alerta / Atenção | `alert-triangle` |
| Excluir | `trash-2` |
| Fechar | `x` |
| Expandir linha | `chevron-down` |

---

## 3. Implementação dos tokens (Tailwind CSS v4)

Conteúdo canônico de `tokens.css` e `styles.css`:

```css
/* tokens.css */
@theme {
  --color-*: initial;
  --radius-*: initial;
  --shadow-*: initial;

  --color-transparent: transparent;
  --color-current: currentColor;

  /* Tipografia */
  --font-sans: "Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
  --text-micro: 0.6875rem;
  --text-micro--line-height: 0.9375rem;

  /* Micro-raios (4–8px) */
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-full: 9999px;

  /* Superfícies Obsidian */
  --color-canvas: #08080A;
  --color-surface-sunken: #0B0B0E;
  --color-surface: #111115;
  --color-surface-elevated: #191920;

  /* Tints neutros */
  --color-tint-hover: rgb(255 255 255 / 0.03);
  --color-tint-selected: rgb(255 255 255 / 0.05);
  --color-tint-strong: rgb(255 255 255 / 0.09);

  /* Linhas */
  --color-line-faint: rgb(255 255 255 / 0.05);
  --color-line: rgb(255 255 255 / 0.08);
  --color-line-strong: rgb(255 255 255 / 0.14);
  --color-line-heavy: rgb(255 255 255 / 0.26);

  /* Texto */
  --color-fg: #F4F4F7;
  --color-fg-secondary: #C8C8D2;
  --color-fg-muted: #9494A3;
  --color-fg-subtle: #828293;

  /* Ação primária */
  --color-accent: #F4F4F7;
  --color-accent-hover: #FFFFFF;
  --color-on-accent: #08080A;

  /* Semântica financeira */
  --color-positive: #34D399;
  --color-positive-strong: #10B981;
  --color-positive-dim: rgb(52 211 153 / 0.12);
  --color-positive-border: rgb(52 211 153 / 0.30);

  --color-warning: #F59E0B;
  --color-warning-dim: rgb(245 158 11 / 0.12);
  --color-warning-border: rgb(245 158 11 / 0.30);

  --color-danger: #F87171;
  --color-danger-strong: #EF4444;
  --color-danger-dim: rgb(248 113 113 / 0.12);
  --color-danger-border: rgb(248 113 113 / 0.30);

  /* Utilitários */
  --color-scroll-thumb: #23232D;
  --color-scroll-thumb-hover: #3B3B4B;
  --shadow-overlay: 0 20px 48px rgb(0 0 0 / 0.55);
}
```

**Fontes em `src/index.html`:**

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
```

---

## 4. Primitivos (nível 1)

### 4.1 `ob-dot` — ponto de status
- `inline-block size-2 shrink-0 rounded-full` + cor semântica (`bg-positive`, `bg-warning`, `bg-danger`, `bg-fg-muted`).

### 4.2 `ob-icon-box` — caixa de ícone direcional
- Base: `flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors`
- **Entrada (`INCOME`):** `border-positive-border bg-positive-dim text-positive` (`arrow-down-left`).
- **Saída (`EXPENSE`):** `border-line-strong bg-surface-elevated text-fg-secondary` (`arrow-up-right`).

### 4.3 `ob-badge` — selo de estado ou tipo
- Base: `inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-micro font-semibold whitespace-nowrap`
- Variantes:
  - `positive`: `border-positive-border bg-positive-dim text-positive` (*Fluxo saudável*, *Meta protegida*)
  - `warning`: `border-warning-border bg-warning-dim text-warning` (*Vence logo*, *Recorrente*, *Atenção*)
  - `danger`: `border-danger-border bg-danger-dim text-danger` (*Saldo negativo*, *Acima do limite*)
  - `neutral`: `border-line-strong bg-tint-strong text-fg-secondary` (*Fatura*, *Meta R$ 5k ativa*)

### 4.4 `ob-money` — valor monetário
- Formato `pt-BR`: `R$ 15.630,71`. Sinal separado por espaço: `+ R$ 850,00` / `- R$ 64,49`. Sem valor: `—`.
- Sempre `font-mono tabular-nums whitespace-nowrap`.

| Variante | Prefixo | Classes |
|---|---|---|
| `balance` (realizado) | — | `font-bold text-fg` |
| `balance` (projetado) | — | `font-semibold text-fg-secondary` |
| `balance-danger` (< 0) | `- ` | `font-bold text-danger` |
| `income` | `+ ` | `font-semibold text-positive` |
| `expense` | `- ` | `font-medium text-fg-secondary` |
| `empty` | `—` | `text-fg-subtle` |

### 4.5 `ob-date` — data
- Sempre em `font-mono tabular-nums whitespace-nowrap`.
- Formatos: `Qui · 16/10` (linha desktop), `Hoje · 18/10` (em `text-fg font-bold`), `18 out 2026` (cabeçalho de KPI), `DD/MM/YYYY` (formulário e modal).

### 4.6 `ob-button` — botão

**Base:**
```
inline-flex items-center justify-center gap-2 rounded-md border font-semibold whitespace-nowrap
cursor-pointer transition-colors duration-150
focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg
disabled:pointer-events-none disabled:opacity-40
```

**Variantes:**
- `primary`: `border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover` (máx. 1 por região)
- `secondary`: `border-line-strong bg-surface-elevated text-fg hover:border-line-heavy hover:bg-tint-strong`
- `ghost`: `border-line bg-surface text-fg-secondary hover:border-line-strong hover:text-fg hover:bg-surface-elevated`
- `danger`: `border-danger-border bg-danger-dim text-danger hover:bg-danger-strong hover:text-on-accent`

**Tamanhos:**
- `sm`: `h-8 px-3 text-xs`
- `md`: `h-9 px-3.5 text-sm`
- `lg`: `h-11 px-4 text-sm` (padrão mobile para garantir alvo ≥ 44px)

### 4.7 `ob-field` — campo de formulário
- Rótulo sempre visível acima do campo (`text-xs font-semibold text-fg-secondary mb-1.5 block`). Nunca usar `placeholder` como substituto de rótulo.
- Input/Select: `w-full rounded-md border border-line-strong bg-surface-sunken px-3 py-2.5 text-base text-fg placeholder:text-fg-subtle focus:border-line-heavy focus:outline-none`.
- Erro: borda `border-danger` + mensagem explicativa logo abaixo (`mt-1.5 text-xs text-danger`).

### 4.8 `ob-password-input` — campo de senha com botão de olho
- Implementa `ControlValueAccessor` para integração direta com Reactive Forms (`formControlName`).
- Input altura `44px` (`h-11`, `pr-12`) acompanhado de botão de alternância (`eye` / `eye-off`) à direita com alvo tocável `44×44px` (`size-11`), `aria-label` dinâmico (`Mostrar senha` / `Ocultar senha`) e `aria-pressed`.

### 4.9 `ob-otp-input` — entrada de código numérico (OTP)
- Grade de 6 campos individuais (`grid-cols-6 gap-1.5 sm:gap-2.5`, altura `50–54px`) em `JetBrains Mono` (`tabular-nums`, `inputmode="numeric"`, `autocomplete="one-time-code"` no primeiro dígito).
- Suporta digitação com auto-avanço, `Backspace`, setas direcionais, seleção ao focar e colagem de 6 dígitos de uma só vez; estado inválido usa `border-danger bg-danger-dim`.

---

## 5. Componentes (nível 2)

1. **`ob-segmented-control` (`30D` · `90D` · `12M` · `Mês`):** container `inline-flex rounded-md border border-line-strong bg-surface-sunken p-0.5`; item ativo `rounded-sm bg-surface-elevated text-fg font-semibold`; inativo `text-fg-muted hover:text-fg`. ARIA `role="radiogroup"` / `role="radio"`. No desktop (`≥ 768px`), fica acoplado à barra de ações do **Extrato diário** junto da tabela (e no mobile `< 768px` permanece acessível no cabeçalho superior). Quando **`Mês`** está ativo, exibe a barra contextual `ob-custom-period-bar` logo abaixo do seletor com navegação rápida de mês (`‹` / seletor de mês / `›`), resumo do intervalo (`DD/MM/YYYY → DD/MM/YYYY`) e botão **`Personalizar datas`** para definir qualquer data inicial e final (ex.: ciclo do salário `05/10 → 04/11`).
2. **`ob-card`:** `rounded-lg border border-line bg-surface p-5` (mobile: `p-4`).
3. **`ob-safe-bar`:** trilha `h-2 w-full overflow-hidden rounded-sm bg-surface-sunken border border-line-faint`; preenchimento colorido conforme percentual usado (`positive` ≤ 75%, `warning` 76–100%, `danger` > 100%).
4. **`ob-projection-chart`:** `<svg viewBox>` dinâmico a partir do saldo diário calculado, exibindo:
   - linha sólida (`#F4F4F7`) para dias passados até hoje;
   - linha tracejada (`#34D399`, ou `#F59E0B`/`#F87171` se cair abaixo da meta/zero) para projeção futura;
   - linha vertical marcada em **Hoje**;
   - linha horizontal tracejada da **Meta de reserva**;
   - destaque automático no ponto de **menor saldo** do horizonte;
   - tooltip interativo por hover/foco no desktop e faixa dedicada de leitura por toque acima do gráfico no mobile (`≥ 280px` de altura, rótulos do eixo Y inline para aproveitar toda a largura do card e tipografia legível de `11.5–12px`).
5. **`ob-upcoming-list`:** lista das próximas saídas futuras (até 4 visíveis), com contagem natural (*"Hoje"*, *"Amanhã"*, *"Em 2 dias"*), destaque âmbar para contas em ≤ 3 dias e acesso para abrir o painel de Recorrências.
6. **`ob-category-bars`:** top categorias de saída no horizonte selecionado em barras horizontais proporcionais com percentual e total em `font-mono`.
7. **`ob-ledger-row` (desktop):** grid de 5 colunas (`DATA`, `LANÇAMENTOS`, `ENTRADAS`, `SAÍDAS`, `SALDO`), borda esquerda de `3px` em `positive` na linha de Hoje, expansão em acordeão (1 dia aberto por vez) com lista vertical de transações e botão `+ Incluir neste dia`.
8. **`ob-day-card` (mobile):** card compacto tocável com data, resumo, saldo acumulado e variação do dia; toque expande os detalhes inline.
9. **`ob-modal`:** `<dialog>` nativo com `showModal()`, `rounded-lg border border-line-strong bg-surface shadow-overlay`, foco inicial no primeiro controle útil e retorno de foco ao gatilho no fechamento.
10. **`ob-toast`:** notificação discreta no canto inferior direito (`positive`, `warning`, `danger` ou `neutral`) com barra de progresso e `role="status"`.
11. **`ob-password-checklist`:** lista reativa dos 4 requisitos de senha do OpenBudget (mínimo 6 caracteres, 1 maiúscula, 1 minúscula, 1 número) compondo `<ob-checkbox [readonly]="true" size="sm">` e exportando `OB_PASSWORD_PATTERN`.

---

## 6. Padrões (nível 3)

- **`ob-app-header`:** barra superior fixa e limpa (`sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm`), contendo no desktop apenas a marca `OB OpenBudget` à esquerda e o identificador discreto da conta (`diego@openbudget.com` + `Sair`) à direita. No mobile (`< 768px`), mantém o seletor compacto `30D / 90D / 12M / Mês` à direita para ficar acessível em todas as abas.
- **`ob-custom-period-bar` (condicional quando `Mês` está ativo):** aparece diretamente abaixo do seletor `Mês` — integrada dentro do painel `ob-ledger` no desktop (`px-5 py-2.5 border-b border-line bg-surface-sunken`) e logo abaixo do header no mobile (`rounded-lg border border-line-strong bg-surface px-4 py-3`, oculta na aba `Fixas`). Contém stepper de mês (`‹` · seletor de mês · `›`), badge tabular do intervalo ativo e botão **`Personalizar datas`** (abre `<dialog>` nativo com `Data inicial`, `Data final` e atalhos rápidos).
- **`ob-overview-mini` (versão miniatura do resumo financeiro):** o bloco superior completo (`ob-decision-hero` + `ob-projection-section`) pode ser recolhido em 1 clique pelo botão **`Miniatura`** na barra discreta superior (`Resumo financeiro · <período>`), compactando o painel para uma **faixa horizontal única (`~76px` no desktop)** logo acima do extrato e ampliando a área útil de rolagem da tabela. A versão miniatura preserva os 4 sinais essenciais:
  1. **Saldo atual** + selo de saúde + entradas/saídas compactas do período;
  2. **Gasto seguro hoje** + mini barra de progresso + botão compacto de **Meta**;
  3. **Sparkline SVG real da projeção** (passado sólido, futuro tracejado semântico, linha de Meta e ponto de menor saldo) clicável para expandir;
  4. **Próxima conta a vencer** + categoria líder de saída (em larguras amplas) + botão **`Expandir`** para restaurar o resumo completo.
  A preferência (`overviewCompact`) é salva em `localStorage`.
- **`ob-decision-hero`:** grade de 2 colunas no desktop (`1.2fr / 1fr`) sempre visível no topo (ou resumida em `ob-overview-mini` quando o usuário ativa a versão miniatura):
  - **Esquerda:** Saldo atual + selo dinâmico de saúde (*Fluxo saudável*, *Atenção na reserva* ou *Risco de saldo negativo*) + 3 indicadores inline (`Entradas`, `Saídas`, `Menor saldo`).
  - **Direita:** **Gasto seguro hoje** (valor livre hoje / teto diário), controle rápido para ajustar a **Meta de reserva**, barra de consumo do dia e status da reserva.
- **`ob-projection-section`:** grade `1.65fr / 1fr` (desktop) combinando `ob-projection-chart` à esquerda e coluna empilhada (`Próximas contas` + `Principais saídas`) à direita. Quando o período personalizado não contém Hoje (mês totalmente passado ou futuro), o gráfico omite o marcador vertical de Hoje e renderiza a curva contínua (sólida para passado, tracejada semântica para futuro).
- **`ob-ledger`:** extrato diário inteligente com barra superior em dois níveis no desktop, reunindo todas as ações operacionais ao alcance direto da tabela:
  - **Nível 1 (barra de ações da tabela):** título *Extrato diário* à esquerda e, à direita, seletor `30D / 90D / 12M / Mês`, `Ir para hoje`, `Recorrências` e CTA primário `+ Novo lançamento` (seguida pela barra contextual de mês quando `Mês` estiver selecionado);
  - **Nível 2 (barra de busca e filtro):** busca rápida por descrição ou categoria à esquerda e toggle switch (`role="switch"`, `aria-checked`) com rótulo fixo **"Só dias com movimento"** à direita — ligado por padrão e **persistido em `localStorage`** (desligá-lo exibe todos os dias do período, sem trocar o texto do controle);
  - rolagem suave até **Hoje** (se Hoje estiver fora de um mês personalizado, alterna para `30D` antes de focar Hoje);
  - **carregamento progressivo automático (scroll infinito):** listas longas (ex.: `90D` ou `12M`) carregam em lotes contínuos sem botão manual de *"Mostrar mais"*; ao se aproximar do fim da lista (no contêiner rolável do desktop ou na rolagem da página no mobile), exibe o indicador discreto **`Carregando registros...`** (`role="status"`, `aria-live="polite"`) com spinner contido respeitando `prefers-reduced-motion`, anexando o próximo lote preservando a posição de rolagem;
  - expansão inline por dia com **edição**, remoção de lançamento e inclusão rápida naquela data, **preservando a data ativa e a posição de rolagem** após qualquer salvamento, atualização ou recarregamento.
- **`ob-recurrences-panel`:** gestão de lançamentos fixos/recorrentes (modal no desktop, aba **Fixas** no mobile) permitindo criar, pausar/reativar ou excluir recorrências com recálculo imediato da projeção.
- **`ob-auth-shell`:** shell centralizado das telas de autenticação e recuperação de senha (`min-h-dvh`, `max-w-[420px]`), agrupando a marca `OB OpenBudget` e o `<ob-card>` principal (reutilizado em `login`, `register`, `forgot-password`, `verify-reset-code` e `reset-password`).

---

## 7. Árvore de hierarquia

```
Tokens (§2–3)
└─ Primitivos (§4): dot, icon-box, badge, money, date, button, field, checkbox, currency-input, password-input, otp-input
   └─ Componentes (§5): segmented-control, card, safe-bar, projection-chart,
      upcoming-list, category-bars, ledger-row, transaction-item, day-card, modal, toast, password-checklist
      └─ Padrões (§6): app-header, auth-shell, decision-hero, projection-section,
         ledger, day-details, recurrences-panel, mobile-shell
         └─ Layouts (§8): Desktop (≥1024px) · Tablet (768–1023px) · Mobile (<768px)
```

---

## 8. Layouts (nível 4)

### 8.1 Desktop (`≥ 1024px`)

```
┌ ob-app-header ──────────────────────────────────────────────────────────────────┐
│ [OB] OpenBudget                                      diego@openbudget.com  Sair │
└─────────────────────────────────────────────────────────────────────────────────┘
main (max-w-7xl mx-auto p-6 flex flex-col gap-4)
┌ ob-decision-hero (grid 1.2fr / 1fr) ────────────────────────────────────────────┐
│ [ Saldo atual + Selo de saúde + Entradas / Saídas / Menor ] │ [ Gasto seguro ] │
└─────────────────────────────────────────────────────────────────────────────────┘
┌ ob-projection-section (grid 1.65fr / 1fr) ──────────────────────────────────────┐
│                                                  │ [ Próximas contas ]          │
│ [ Gráfico de Projeção SVG interativo ]           │                              │
│                                                  │ [ Principais saídas ]        │
└──────────────────────────────────────────────────┴──────────────────────────────┘
┌ ob-ledger ──────────────────────────────────────────────────────────────────────┐
│ Extrato diário       [30D|90D|12M|Mês]  Ir para hoje  Recorrências  [+ Novo]   │
│ (condicional Mês: ‹ Outubro 2026 ›  01/10 → 31/10          [Personalizar datas])│
│ [Buscar descrição ou categoria...]                  [Só dias com movimento (●)] │
│ DATA          LANÇAMENTOS                     ENTRADAS      SAÍDAS        SALDO │
│ Qui · 16/10   Supermercado Dia                      —   - R$ 320,50  R$ 14.845  │
│ ┃ Hoje · 18/10  2 lançamentos                + R$ 850    - R$ 64,49  R$ 15.630  │
│   └─ gaveta expandida com itens verticais + [+ Incluir neste dia]               │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### 8.2 Mobile (`< 768px`)

```
┌ ob-mobile-header (sticky top) ────────────────────────────────────┐
│ [OB] OpenBudget                                 [ 30D | 90D | 12M ]│
└───────────────────────────────────────────────────────────────────┘
main (p-4 pb-24 flex flex-col gap-3)
  • Aba "Início":  Saldo (cabeçalho em 2 linhas + painel compacto em 3 linhas alinhadas para Entradas/Saídas/Menor saldo)
                   → Gasto Seguro (badge de Meta sem quebra) → Projeção ampliada (288px, eixo Y inline full-width, badge Meta acima da linha tracejada e faixa de leitura ao tocar)
                   → Próximas contas → Categorias em 2 linhas (rótulo/valor + barra 100%)
  • Aba "Extrato": Toggle "Só dias com movimento" + busca → Cards de dias expansíveis
                   (itens internos empilhados em 2 linhas: descrição + rodapé valor/ações)
  • Aba "Fixas":   Resumo mensal em 3 linhas alinhadas → Lista com rodapé valor à esquerda e ações à direita
┌ ob-mobile-bottom-nav (fixed bottom, altura segura + áreas ≥44px) ─┐
│   [Início]        [Extrato]        [Fixas]            [ + ]       │
└───────────────────────────────────────────────────────────────────┘
```

---

## 9. Comportamentos globais

1. **Cursor nativo preservado:** o cursor inversor customizado da v1 foi removido. Todo elemento clicável usa `cursor: pointer`, e campos de texto mantêm o caret nativo (`text`).
2. **Scrollbar discreta:** `6px` com `border-radius: 4px`, trilho transparente/canvas e thumb `scroll-thumb` (`#23232D`).
3. **Foco e teclado:** `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg` obrigatório em botões, abas, linhas expansíveis e controles de gráfico.
4. **Estados vazios honestos:** filtros ou buscas sem resultados exibem causa clara e ação de recuperação (*"Limpar filtros"* / *"Ver todos os dias do período"*), nunca tabela em branco ou percentuais inventados.
5. **Preservação da data em edição (`activeDate`):** ao expandir uma data, criar um lançamento, editar ou excluir uma transação, a aplicação **salva a data ativa** (`activeDate`) em estado + `localStorage` e mantém o usuário exatamente naquela data (linha expandida, foco restaurado na linha do dia e posição de rolagem preservada) — **nunca** voltando silenciosamente para **Hoje** ou para o topo após re-renderização ou recarregamento da página. Enquanto uma data estiver expandida em edição, ela permanece visível no extrato mesmo que o filtro *"Só dias com movimento"* esteja ligado e o último lançamento daquele dia seja removido.
6. **Persistência de filtros e período (`localStorage`):** preferências operacionais do usuário — `onlyActiveDays` (toggle *"Só dias com movimento"*), `overviewCompact` (resumo completo vs. versão miniatura), `horizon` (`30D | 90D | 12M | CUSTOM`), `customPeriod` (`mode`, `month`, `startDate`, `endDate`), `activeDate` e `mobileTab` — são salvas imediatamente em `localStorage` (chave dedicada, ex.: `openbudget:preferences:v1`, com fallback seguro em memória) e restauradas automaticamente na inicialização. A busca textual permanece efêmera para não ocultar dados sem o usuário perceber.

---

## 10. Mapeamento para Angular 21 + Tailwind CSS v4

```
src/
├─ styles.css                    # @import "tailwindcss"; @import "./tokens.css"; + base
├─ tokens.css                    # @theme Obsidian Clarity (§3)
└─ app/
   ├─ ui/
   │  ├─ primitives/             # dot, icon-box, badge, money, date, button, checkbox,
   │  │                          # currency-input, password-input, otp-input
   │  ├─ components/             # card, segmented-control, safe-bar, projection-chart,
   │  │                          # upcoming-list, category-bars, ledger-row, toast, password-checklist
   │  └─ patterns/               # app-header, auth-shell, decision-hero, ledger, day-details, recurrences
   └─ pages/                     # home, login, register, forgot-password, verify-reset-code, reset-password
```

- Configure `LOCALE_ID = 'pt-BR'`, `DEFAULT_CURRENCY_CODE = 'BRL'` e `registerLocaleData(localePt)` para formatação nativa de moeda e datas.
- Componentes standalone com `ChangeDetectionStrategy.OnPush` e `input()` / `computed()` signals.
- Exemplo canônico de `ObButton`:

```ts
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-md border font-semibold whitespace-nowrap ' +
  'cursor-pointer transition-colors duration-150 ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg ' +
  'disabled:pointer-events-none disabled:opacity-40';

const VARIANTS = {
  primary: 'border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover',
  secondary: 'border-line-strong bg-surface-elevated text-fg hover:border-line-heavy hover:bg-tint-strong',
  ghost: 'border-line bg-surface text-fg-secondary hover:border-line-strong hover:bg-surface-elevated hover:text-fg',
  danger: 'border-danger-border bg-danger-dim text-danger hover:bg-danger-strong hover:text-on-accent',
} as const;

const SIZES = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-3.5 text-sm',
  lg: 'h-11 px-4 text-sm',
} as const;

@Component({
  selector: 'button[obButton], a[obButton]',
  standalone: true,
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
})
export class ObButton {
  variant = input<keyof typeof VARIANTS>('secondary');
  size = input<keyof typeof SIZES>('md');
  block = input(false, { transform: booleanAttribute });

  protected classes = computed(() =>
    [BASE, VARIANTS[this.variant()], SIZES[this.size()], this.block() ? 'w-full' : ''].join(' '),
  );
}
```

---

## 11. Checklist de revisão (antes de entregar UI)

- [ ] Superfícies seguem a escada Obsidian (`canvas` → `surface` → `surface-elevated`) sem hex solto.
- [ ] Cantos respeitam exclusivamente micro-raios (`4px` badges/barras, `6px` botões/inputs, `8px` cards/modais).
- [ ] Contraste de texto ≥ 4,5:1 sobre o fundo real; ícones e gráficos essenciais ≥ 3:1.
- [ ] Cor semântica usada com parcimônia (saídas normais neutras; positivo/atenção/risco sempre acompanhados de texto, sinal ou ícone).
- [ ] `Plus Jakarta Sans` em *sentence case* para UI; `JetBrains Mono` com `tabular-nums` apenas em dinheiro, datas, percentuais e horizontes.
- [ ] Hero de Decisão (Saldo + Gasto Seguro Hoje) visível de imediato sem precisar expandir painel.
- [ ] Seletor `30D / 90D / 12M / Mês` atualiza em sincronia Hero, Gráfico, Próximas Contas, Categorias e Extrato (com barra contextual de mês + modal de intervalo personalizado quando `Mês` está ativo).
- [ ] Extrato nasce com o toggle switch **"Só dias com movimento"** ligado por padrão (rótulo fixo + `role="switch"`/`aria-checked`) e **persiste a escolha do usuário em `localStorage`** junto com o período selecionado.
- [ ] Um único dia expandido por vez no extrato (acordeão), com itens verticais (editar + excluir) e CTA `+ Incluir neste dia` abaixo da lista, **preservando a data em edição (`activeDate`), o foco e a rolagem** após criar, atualizar, excluir ou recarregar a página (sem voltar para Hoje).
- [ ] Zero ruído de terminal (`[ SAIR ]`, `// SEM MOVIMENTAÇÕES`) e zero ocultação do cursor nativo.
- [ ] Mobile (`375px`) sem rolagem horizontal, alvos tocáveis ≥ 44×44px, navegação inferior (`Início · Extrato · Fixas`) e ação primária única `+`.
- [ ] Modais com `<dialog>` nativo, rótulos visíveis em todos os inputs, validação clara próxima ao campo e retorno de foco ao fechar.
- [ ] Transições curtas (`150–200ms`) respeitando `prefers-reduced-motion: reduce`.
- [ ] Sem controles artificiais de apresentação (seletor Desktop/Mobile, badges de protótipo) dentro do produto final.
