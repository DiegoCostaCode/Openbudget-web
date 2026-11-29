import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { importProvidersFrom } from '@angular/core';
import {
  LucideAngularModule,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Repeat,
  Calendar,
  LogOut,
  Shield,
  Search,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Minimize2,
  Maximize2,
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  Check,
} from 'lucide-angular';
import { of } from 'rxjs';
import { Home } from './home';
import { GenerateViewParams, Transactions } from '../../services/transactions';
import { Recurrences } from '../../services/recurrences';
import { Categories } from '../../services/categories';
import { Auth } from '../../services/auth';
import { PREFS_STORAGE_KEY } from '../../services/preferences';
import { addDaysIso, getMonthRange, getTodayIso, shiftMonth } from '../../ui/utils/formatters';

describe('Home (OpenBudget 2.0 · Obsidian Clarity)', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  const generateViewCalls: Array<number | GenerateViewParams> = [];
  const todayIso = getTodayIso();

  // Simula um backend retornando histórico passado + 365 dias futuros + summary oficial
  const buildFullSnapshot = (params?: number | GenerateViewParams) => {
    const days = [];
    for (let offset = -10; offset <= 365; offset++) {
      const iso = addDaysIso(todayIso, offset);
      const txs = [];
      if (offset === -8) {
        txs.push({
          id: 'past-1',
          amount: 5000,
          description: 'Entrada antiga',
          type: 'INCOME',
          transactionDate: iso,
        });
      }
      if (offset === 5) {
        txs.push({
          id: 'd5-in',
          amount: 1000,
          description: 'Freelance 30D',
          type: 'INCOME',
          transactionDate: iso,
        });
      }
      if (offset === 10) {
        txs.push({
          id: 'd10-out',
          amount: 400,
          description: 'Aluguel 30D',
          type: 'EXPENSE',
          transactionDate: iso,
          category: { id: 'c1', name: 'Moradia' },
        });
      }
      if (offset === 50) {
        txs.push({
          id: 'd50-in',
          amount: 3000,
          description: 'Projeto 90D',
          type: 'INCOME',
          transactionDate: iso,
        });
      }
      if (offset === 60) {
        txs.push({
          id: 'd60-out',
          amount: 2000,
          description: 'Viagem 90D',
          type: 'EXPENSE',
          transactionDate: iso,
          category: { id: 'c2', name: 'Lazer' },
        });
      }
      if (offset === 200) {
        txs.push({
          id: 'd200-out',
          amount: 6000,
          description: 'IPVA 12M',
          type: 'EXPENSE',
          transactionDate: iso,
          category: { id: 'c3', name: 'Transporte' },
        });
      }

      let balance = 10000;
      if (offset >= 10) balance = 9600;
      if (offset >= 60) balance = 7500;
      if (offset >= 200) balance = 2000;

      days.push({ date: iso, balance, transactions: txs });
    }

    const baseMonthlySummary = {
      totalMonthlyIncome: 6000,
      targetSavingsPercentage: 50,
      targetSavingsAmount: 3000,
      projectedEndBalance: 9600,
      projectedSavingsPercentage: 160,
      discretionaryPoolRemaining: 6600,
      daysRemainingInMonth: 15,
      safeDailyAllowance: 440,
      spentToday: 0,
      remainingToday: 440,
      healthStatus: 'HEALTHY' as const,
      todayBalance: 10000,
    };

    if (params && typeof params === 'object' && params.startDate && params.endDate) {
      const sliced = days.filter((d) => d.date >= params.startDate! && d.date <= params.endDate!);
      return {
        days: sliced,
        summary: {
          ...baseMonthlySummary,
          isCustomPeriod: true,
          periodStartDate: params.startDate,
          periodEndDate: params.endDate,
          periodInflow: 0,
          periodOutflow: 0,
          minBalance: sliced[0]?.balance ?? 10000,
          minBalanceDate: sliced[0]?.date ?? params.startDate,
        },
      };
    }

    const horizonDays = typeof params === 'number' ? params : params?.days ?? 30;
    const endIso = addDaysIso(todayIso, horizonDays);
    const periodDays = days.filter((d) => d.date >= todayIso && d.date <= endIso);
    const periodInflow = periodDays.reduce(
      (acc, d) =>
        acc +
        d.transactions
          .filter((t) => t.type === 'INCOME')
          .reduce((s, t) => s + t.amount, 0),
      0
    );
    const periodOutflow = periodDays.reduce(
      (acc, d) =>
        acc +
        d.transactions
          .filter((t) => t.type === 'EXPENSE')
          .reduce((s, t) => s + t.amount, 0),
      0
    );
    const minDay = periodDays.reduce(
      (min, d) => (d.balance < min.balance ? d : min),
      periodDays[0]
    );

    return {
      days,
      summary: {
        ...baseMonthlySummary,
        periodInflow,
        periodOutflow,
        minBalance: minDay.balance,
        minBalanceDate: minDay.date,
      },
    };
  };

  const transactionsMock = {
    generateView: (params: number | GenerateViewParams = 30) => {
      generateViewCalls.push(params);
      return of(buildFullSnapshot(params));
    },
    deleteTransaction: () => of('ok'),
  };

  const recurrencesMock = {
    findAll: () => of([]),
  };

  beforeEach(async () => {
    try {
      localStorage.removeItem(PREFS_STORAGE_KEY);
      localStorage.removeItem('openbudget_reserve_goal_amount');
    } catch {
      // ignore
    }
    generateViewCalls.length = 0;

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: Transactions, useValue: transactionsMock },
        { provide: Recurrences, useValue: recurrencesMock },
        { provide: Categories, useValue: { findAll: () => of([]) } },
        {
          provide: Auth,
          useValue: { getProfile: () => of({ name: 'Teste', email: 'teste@openbudget.com' }) },
        },
        importProvidersFrom(
          LucideAngularModule.pick({
            Plus,
            ArrowDownLeft,
            ArrowUpRight,
            Repeat,
            Calendar,
            LogOut,
            Shield,
            Search,
            X,
            ChevronDown,
            ChevronLeft,
            ChevronRight,
            Minimize2,
            Maximize2,
            LayoutGrid,
            List,
            Pencil,
            Trash2,
            Check,
          })
        ),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should keep desktop header clean and place operational controls inside ledger', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const headerEl: HTMLElement = fixture.nativeElement.querySelector('header');
    const ledgerEl: HTMLElement = fixture.nativeElement.querySelector('ob-ledger');

    expect(headerEl.textContent).not.toContain('Novo lançamento');
    expect(headerEl.textContent).not.toContain('Ir para hoje');
    expect(ledgerEl.textContent).toContain('Novo lançamento');
    expect(ledgerEl.textContent).toContain('Ir para hoje');
    expect(ledgerEl.textContent).toContain('Recorrências');
    expect(ledgerEl.textContent).toContain('Mês');
  });

  it('should recalculate hero, chart, categories and ledger across 30D, 90D and 12M while preserving 30D safe-to-spend baseline', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const getHero = () => (component as any).heroData();
    const getChartDays = () => (component as any).chartDays();

    // Estado inicial 30D
    expect(generateViewCalls).toEqual([30]);
    expect(getHero().periodInflow).toBe(1000);
    expect(getHero().periodOutflow).toBe(400);
    expect(getHero().minFutureBalance).toBe(9600);
    expect(getChartDays().length).toBe(36); // -5 até +30
    const baselineDailyAllowance = getHero().dailyAllowance;
    expect(baselineDailyAllowance).toBeGreaterThan(0);

    const ledgerRadioButtons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('ob-ledger button[role="radio"]')
    );
    const btn90 = ledgerRadioButtons.find((b) => b.textContent?.trim() === '90D')!;
    const btn12m = ledgerRadioButtons.find((b) => b.textContent?.trim() === '12M')!;

    // Troca para 90D
    btn90.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.activePeriod()).toBe('90D');
    expect(generateViewCalls).toEqual([30, 90]);
    expect(getHero().periodInflow).toBe(4000);
    expect(getHero().periodOutflow).toBe(2400);
    expect(getHero().minFutureBalance).toBe(7500);
    expect(getHero().dailyAllowance).toBe(baselineDailyAllowance);
    expect(getChartDays().length).toBe(96);
    expect(fixture.nativeElement.textContent).toContain('Entradas (90D)');
    expect(fixture.nativeElement.textContent).toContain('próximos 90 dias');

    // Troca para 12M
    btn12m.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.activePeriod()).toBe('12M');
    expect(generateViewCalls).toEqual([30, 90, 365]);
    expect(getHero().periodInflow).toBe(4000);
    expect(getHero().periodOutflow).toBe(8400);
    expect(getHero().minFutureBalance).toBe(2000);
    // Handoff §2.2.4: Gasto seguro hoje permanece ancorado em hoje (30D)
    expect(getHero().dailyAllowance).toBe(baselineDailyAllowance);
    expect(getChartDays().length).toBe(371);
    expect(fixture.nativeElement.textContent).toContain('Entradas (12M)');
    expect(fixture.nativeElement.textContent).toContain('próximos 12 meses');
  });

  it('should toggle miniature mode and persist preference in localStorage', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('ob-overview-mini')).toBeFalsy();
    expect(fixture.nativeElement.querySelector('ob-decision-hero')).toBeTruthy();

    component.setOverviewCompact(true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('ob-overview-mini')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('ob-decision-hero')).toBeFalsy();

    const saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}');
    expect(saved.overviewCompact).toBe(true);
  });

  it('should support CUSTOM period (Mês), request startDate/endDate, and persist preferences', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const nextYm = shiftMonth(todayIso.slice(0, 7), 1);
    const { startISO, endISO } = getMonthRange(nextYm);

    component.onSelectMonth(nextYm);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.activePeriod()).toBe('CUSTOM');
    expect(generateViewCalls[generateViewCalls.length - 1]).toEqual({
      startDate: startISO,
      endDate: endISO,
    });
    expect(fixture.nativeElement.querySelector('ob-custom-period-bar')).toBeTruthy();

    const saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}');
    expect(saved.horizon).toBe('CUSTOM');
    expect(saved.customPeriod.month).toBe(nextYm);
  });

  it('should preserve activeDate across transaction save without jumping back to Today and keep empty activeDate visible', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const futureDate = addDaysIso(todayIso, 12);
    component.onTransactionSaved(futureDate);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.activeDate()).toBe(futureDate);
    // Mesmo sem transações em +12d e com onlyActiveDays ligado, a data ativa permanece visível no extrato
    const activeRow = fixture.nativeElement.querySelector(`[data-toggle-day="${futureDate}"]`);
    expect(activeRow).toBeTruthy();
    expect(activeRow.getAttribute('aria-expanded')).toBe('true');

    const saved = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY) || '{}');
    expect(saved.activeDate).toBe(futureDate);
  });

  it('should render continuous infinite scroll loader instead of manual pagination button', async () => {
    component.onlyActiveDays.set(false);
    component.activePeriod.set('90D');
    fixture.detectChanges();
    await fixture.whenStable();

    const ledgerText = fixture.nativeElement.querySelector('ob-ledger').textContent;
    expect(ledgerText).not.toContain('Mostrar mais');
    const loader = fixture.nativeElement.querySelector('ob-ledger [role="status"]');
    expect(loader).toBeTruthy();
    expect(loader.textContent).toContain('Carregando registros...');
  });

  it('should NOT trigger API calls when toggling day expansion, miniature mode, active-days filter, or mobile tab', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(generateViewCalls).toEqual([30]);

    // 1. Abrir e fechar dia no extrato
    component.activeDate.set(addDaysIso(todayIso, 5));
    fixture.detectChanges();
    await fixture.whenStable();

    component.activeDate.set(null);
    fixture.detectChanges();
    await fixture.whenStable();

    // 2. Alternar Miniatura / Expandir
    component.setOverviewCompact(true);
    fixture.detectChanges();
    await fixture.whenStable();

    component.setOverviewCompact(false);
    fixture.detectChanges();
    await fixture.whenStable();

    // 3. Alternar "Só dias com movimento"
    component.onlyActiveDays.set(false);
    fixture.detectChanges();
    await fixture.whenStable();

    // 4. Alternar aba mobile
    component.activeMobileTab.set('extrato');
    fixture.detectChanges();
    await fixture.whenStable();

    // Nenhuma requisição extra deve ter sido disparada
    expect(generateViewCalls).toEqual([30]);
  });

  it('should serve revisited periods from memory cache and invalidate cache on mutations', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(generateViewCalls).toEqual([30]);

    // Troca para 90D -> busca no servidor
    component.activePeriod.set('90D');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(generateViewCalls).toEqual([30, 90]);

    // Volta para 30D -> vem instantâneo do cache (sem nova chamada)
    component.activePeriod.set('30D');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(generateViewCalls).toEqual([30, 90]);

    // Mutação (salvar transação) invalida cache e refaz chamada
    component.onTransactionSaved(todayIso);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(generateViewCalls).toEqual([30, 90, 30]);
  });

  it('Handoff 2.1: should render official summary surplus (+188.08) and HEALTHY status even when minBalance is negative (-79.90) on next month reset', async () => {
    component.days.set([
      {
        date: '2026-11-29',
        balance: 68.21,
        transactions: [
          {
            id: 'tx-today',
            amount: 893.78,
            description: 'Despesas do dia',
            type: 'EXPENSE',
            transactionDate: '2026-11-29',
            category: { id: 'c1', name: 'Serviços' },
          },
        ],
      },
      {
        date: '2026-11-30',
        balance: 3188.21,
        transactions: [
          {
            id: 'tx-sal',
            amount: 3120.0,
            description: 'Salário',
            type: 'INCOME',
            transactionDate: '2026-11-30',
          },
        ],
      },
      {
        date: '2026-12-01',
        balance: 0,
        transactions: [],
      },
      {
        date: '2026-12-05',
        balance: -79.9,
        transactions: [
          {
            id: 'tx-dec',
            amount: 79.9,
            description: 'Internet',
            type: 'EXPENSE',
            transactionDate: '2026-12-05',
            category: { id: 'c2', name: 'Serviços' },
          },
        ],
      },
    ]);

    component.summary.set({
      totalMonthlyIncome: 5721.07,
      targetSavingsPercentage: 52.44,
      targetSavingsAmount: 3000.13,
      projectedEndBalance: 3188.21,
      projectedSavingsPercentage: 55.73,
      discretionaryPoolRemaining: 188.08,
      daysRemainingInMonth: 2,
      safeDailyAllowance: 540.93,
      spentToday: 893.78,
      remainingToday: 0.0,
      healthStatus: 'HEALTHY',
      todayBalance: 68.21,
      periodInflow: 5721.07,
      periodOutflow: 2532.86,
      minBalance: -79.9,
      minBalanceDate: '2026-12-05',
      categories: [],
      upcoming: [],
    });

    fixture.detectChanges();
    await fixture.whenStable();

    const hero = (component as any).heroData();
    expect(hero.healthStatus).toBe('HEALTHY');
    expect(hero.remainingToday).toBe(0);
    expect(hero.dailyAllowance).toBe(540.93);
    expect(hero.todayExpenses).toBe(893.78);
    expect(hero.discretionaryPoolRemaining).toBe(188.08);
    expect(hero.projectedEndBalance).toBe(3188.21);
    expect(hero.minFutureBalance).toBe(-79.9);
    expect(hero.minFutureDate).toBe('2026-12-05');
    expect(hero.usedPct).toBe(100);

    // Respeita arrays vazios oficiais do backend sem cair no recálculo local
    expect((component as any).topCategories()).toEqual([]);
    expect((component as any).upcomingBills()).toEqual([]);

    const heroText: string = fixture.nativeElement.querySelector('ob-decision-hero').textContent;
    expect(heroText).toContain('Fluxo saudável');
    expect(heroText).not.toContain('Saldo negativo');
    expect(heroText).not.toContain('3.080,03');
    expect(heroText).not.toContain('Déficit');
    expect(heroText).toContain('Folga de');
    expect(heroText).toContain('188,08');
    expect(heroText).toContain('acima da meta');
    expect(heroText).toContain('540,93');
    expect(heroText).toContain('893,78');
    expect(heroText).toContain('352,85 acima da cota diária');
    expect(heroText).toContain('3.188,21');
    expect(heroText).toContain('05/12');
    expect(heroText).toContain('79,90');

    // Valida também no modo Miniatura
    component.setOverviewCompact(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const miniText: string = fixture.nativeElement.querySelector('ob-overview-mini').textContent;
    expect(miniText).toContain('Fluxo saudável');
    expect(miniText).not.toContain('Negativo');
    expect(miniText).toContain('68,21');
  });

  it('Handoff 2.1: should render WARNING and CRITICAL states strictly from backend summary', async () => {
    // Cenário WARNING: consumindo a meta (projectedEndBalance >= 0, discretionaryPoolRemaining < 0)
    component.summary.set({
      totalMonthlyIncome: 5000,
      targetSavingsPercentage: 60,
      targetSavingsAmount: 3000,
      projectedEndBalance: 2200,
      projectedSavingsPercentage: 44,
      discretionaryPoolRemaining: -800,
      daysRemainingInMonth: 5,
      safeDailyAllowance: 0,
      spentToday: 0,
      remainingToday: 0,
      healthStatus: 'WARNING',
      todayBalance: 2500,
      periodInflow: 5000,
      periodOutflow: 2800,
      minBalance: 2200,
      minBalanceDate: todayIso,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    const heroEl: HTMLElement = fixture.nativeElement.querySelector('ob-decision-hero');
    expect(heroEl.textContent).toContain('Atenção na meta');
    expect(heroEl.textContent).toContain('Déficit de');
    expect(heroEl.textContent).toContain('800,00');
    expect(heroEl.textContent).toContain('abaixo da meta');
    expect(heroEl.querySelector('.text-warning')).toBeTruthy();

    // Cenário CRITICAL: mês no vermelho (projectedEndBalance < 0)
    component.summary.set({
      totalMonthlyIncome: 5000,
      targetSavingsPercentage: 60,
      targetSavingsAmount: 3000,
      projectedEndBalance: -450,
      projectedSavingsPercentage: -9,
      discretionaryPoolRemaining: -3450,
      daysRemainingInMonth: 5,
      safeDailyAllowance: 0,
      spentToday: 120,
      remainingToday: 0,
      healthStatus: 'CRITICAL',
      todayBalance: 100,
      periodInflow: 5000,
      periodOutflow: 5450,
      minBalance: -450,
      minBalanceDate: todayIso,
    });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(heroEl.textContent).toContain('Mês no vermelho');
    expect(heroEl.textContent).toContain('3.450,00');
    expect(heroEl.textContent).toContain('-R$');
    expect(heroEl.textContent).toContain('450,00');
    expect(heroEl.querySelector('.text-danger')).toBeTruthy();
  });
});
