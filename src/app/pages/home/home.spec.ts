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
  LayoutGrid,
  List,
  Pencil,
  Trash2,
  Check,
} from 'lucide-angular';
import { of } from 'rxjs';
import { Home } from './home';
import { Transactions } from '../../services/transactions';
import { Recurrences } from '../../services/recurrences';
import { Categories } from '../../services/categories';
import { Auth } from '../../services/auth';
import { addDaysIso, getTodayIso } from '../../ui/utils/formatters';

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;

  const generateViewCalls: number[] = [];
  const todayIso = getTodayIso();

  // Simula um backend retornando histórico passado + 365 dias futuros
  const buildFullSnapshot = () => {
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
    return { days };
  };

  const transactionsMock = {
    generateView: (days: number) => {
      generateViewCalls.push(days);
      return of(buildFullSnapshot());
    },
    deleteTransaction: () => of('ok'),
  };

  const recurrencesMock = {
    findAll: () => of([]),
  };

  beforeEach(async () => {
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

  it('should recalculate hero, safe-to-spend, chart, categories and ledger across 30D, 90D and 12M', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const getHero = () => (component as any).heroData();
    const getChartDays = () => (component as any).chartDays();

    // Estado inicial 30D: ignora entrada antiga (-8d) e lançamentos além de +30d
    expect(generateViewCalls).toEqual([30]);
    expect(getHero().periodInflow).toBe(1000);
    expect(getHero().periodOutflow).toBe(400);
    expect(getHero().minFutureBalance).toBe(9600);
    expect(getChartDays().length).toBe(36); // -5 até +30

    const radioButtons: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('button[role="radio"]')
    );
    const btn90 = radioButtons.find((b) => b.textContent?.trim() === '90D')!;
    const btn12m = radioButtons.find((b) => b.textContent?.trim() === '12M')!;

    // Troca para 90D
    btn90.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.activePeriod()).toBe('90D');
    expect(generateViewCalls).toEqual([30, 90]);
    expect(getHero().periodInflow).toBe(4000);
    expect(getHero().periodOutflow).toBe(2400);
    expect(getHero().minFutureBalance).toBe(7500);
    expect(getChartDays().length).toBe(96); // -5 até +90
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
    expect(getHero().dailyAllowance).toBe(0); // abaixo da meta de R$ 5.000
    expect(getChartDays().length).toBe(371); // -5 até +365
    expect(fixture.nativeElement.textContent).toContain('Entradas (12M)');
    expect(fixture.nativeElement.textContent).toContain('próximos 12 meses');
  });
});
