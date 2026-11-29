import { TestBed } from '@angular/core/testing';
import { TelemetryService } from './telemetry';
import { DaySnapshotDTO } from '../models/transactions';

describe('TelemetryService', () => {
  let service: TelemetryService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [TelemetryService],
    });
    service = TestBed.inject(TelemetryService);
    // Limpa localStorage para testes limpos
    localStorage.clear();
    service.resetSavingsGoalPercentage(50.0);
  });

  it('should be created with default 50% savings goal', () => {
    expect(service).toBeTruthy();
    expect(service.savingsGoalPercentage()).toBe(50.0);
  });

  it('should clamp savings goal percentage between 10 and 90', () => {
    service.setSavingsGoalPercentage(5);
    expect(service.savingsGoalPercentage()).toBe(10);

    service.setSavingsGoalPercentage(95);
    expect(service.savingsGoalPercentage()).toBe(90);

    service.setSavingsGoalPercentage(35.5);
    expect(service.savingsGoalPercentage()).toBe(35.5);
  });

  it('should compute healthy telemetry when projected balance is above goal', () => {
    // Cenário de Screen 10 / Screen 09:
    // Receita: R$ 10.000 (Meta 50% = R$ 5.000)
    // Projeção Final: R$ 6.700 -> Caixa livre = R$ 1.700
    // Dias restantes = 17 -> Teto = 1700 / 17 = 100
    // Consumido hoje = 25 -> Restante = 75
    const days: DaySnapshotDTO[] = [
      {
        date: '2026-10-18',
        balance: 15630.71,
        transactions: [
          {
            id: '1',
            description: 'Salário',
            amount: 10000,
            type: 'INCOME',
            transactionDate: '2026-10-18',
          },
          {
            id: '2',
            description: 'Almoço',
            amount: 25,
            type: 'EXPENSE',
            transactionDate: '2026-10-18',
          },
        ],
      },
      ...Array.from({ length: 16 }, (_, i) => ({
        date: `2026-10-${19 + i}`,
        balance: 6700,
        transactions: [],
      })),
    ];

    const telemetry = service.computeTelemetry(days, '2026-10-18', 50.0);

    expect(telemetry.currentBalance).toBe(15630.71);
    expect(telemetry.projectedFinalBalance).toBe(6700);
    expect(telemetry.savingsGoalAmount).toBe(5000);
    expect(telemetry.freeSurplusAmount).toBe(1700);
    expect(telemetry.dailyAllowance.status).toBe('HEALTHY_BOOST');
    expect(telemetry.dailyAllowance.calculatedCeiling).toBe(100);
    expect(telemetry.dailyAllowance.consumedToday).toBe(25);
    expect(telemetry.dailyAllowance.remainingSafeToday).toBe(75);
    expect(telemetry.dailyAllowance.dynamicBoostRate).toBeCloseTo(4.6875, 2);
    expect(service.getGoalStatus(telemetry)).toBe('HEALTHY');
  });

  it('should compute overdraft telemetry when spending exceeds ceiling', () => {
    const days: DaySnapshotDTO[] = [
      {
        date: '2026-10-18',
        balance: 15630.71,
        transactions: [
          {
            id: '1',
            description: 'Salário',
            amount: 10000,
            type: 'INCOME',
            transactionDate: '2026-10-18',
          },
          {
            id: '2',
            description: 'Almoço caro',
            amount: 150,
            type: 'EXPENSE',
            transactionDate: '2026-10-18',
          },
        ],
      },
      ...Array.from({ length: 16 }, (_, i) => ({
        date: `2026-10-${19 + i}`,
        balance: 6700,
        transactions: [],
      })),
    ];

    const telemetry = service.computeTelemetry(days, '2026-10-18', 50.0);

    expect(telemetry.dailyAllowance.status).toBe('OVERDRAFT');
    expect(telemetry.dailyAllowance.calculatedCeiling).toBe(100);
    expect(telemetry.dailyAllowance.consumedToday).toBe(150);
    expect(telemetry.dailyAllowance.remainingSafeToday).toBe(-50);
    expect(telemetry.dailyAllowance.dailyCompensationPenalty).toBeCloseTo(3.125, 2);
  });

  it('should activate locked zero when projected balance is <= savings goal', () => {
    const days: DaySnapshotDTO[] = [
      {
        date: '2026-10-18',
        balance: 4000,
        transactions: [
          {
            id: '1',
            description: 'Receita',
            amount: 10000,
            type: 'INCOME',
            transactionDate: '2026-10-18',
          },
        ],
      },
      {
        date: '2026-10-19',
        balance: 4800, // Menor que a meta de 5000
        transactions: [],
      },
    ];

    const telemetry = service.computeTelemetry(days, '2026-10-18', 50.0);

    expect(telemetry.dailyAllowance.status).toBe('LOCKED_ZERO');
    expect(telemetry.dailyAllowance.calculatedCeiling).toBe(0);
    expect(telemetry.dailyAllowance.remainingSafeToday).toBe(0);
    expect(service.getGoalStatus(telemetry)).toBe('WARNING');
  });
});
