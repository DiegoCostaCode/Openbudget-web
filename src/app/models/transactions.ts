import { Category } from './categories';

export type HealthStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL';

export interface TransactionDTO {
  id: string;
  amount: number;
  description: string;
  type: string;
  transactionDate: string;
  category?: Category | string | null;
  recurrenceId?: string | null;
  recurrence?: { id?: string } | null;
  tag?: string | null;
  isRecurring?: boolean;
}

export interface DaySnapshotDTO {
  date: string;
  balance: number;
  transactions: TransactionDTO[];
}

export interface ProjectionCategoryDTO {
  name: string;
  total: number;
  pct: number;
}

export interface ProjectionUpcomingDTO {
  id?: string;
  description: string;
  date: string;
  amount: number;
  daysUntil: number;
  category?: string;
  tag?: string;
}

export interface ProjectionSummaryDTO {
  totalMonthlyIncome?: number;
  targetSavingsPercentage?: number;
  targetSavingsAmount?: number;
  projectedEndBalance?: number;
  projectedSavingsPercentage?: number;
  discretionaryPoolRemaining?: number;
  daysRemainingInMonth?: number;
  safeDailyAllowance?: number;
  spentToday?: number;
  remainingToday?: number;
  healthStatus?: HealthStatus;
  periodStartDate?: string;
  periodEndDate?: string;
  isCustomPeriod?: boolean;
  todayBalance?: number;
  periodInflow?: number;
  periodOutflow?: number;
  minBalance?: number;
  minBalanceDate?: string;
  categories?: ProjectionCategoryDTO[];
  upcoming?: ProjectionUpcomingDTO[];
}

export interface ProjectionSnapshotDTO {
  days: DaySnapshotDTO[];
  summary?: ProjectionSummaryDTO | null;
}

export function resolveTransactionCategoryName(tx: Pick<TransactionDTO, 'category'>): string {
  if (!tx.category) return 'Outros';
  if (typeof tx.category === 'string') {
    const trimmed = tx.category.trim();
    return trimmed || 'Outros';
  }
  return tx.category.name?.trim() || 'Outros';
}

export function isRecurringTransaction(tx: TransactionDTO): boolean {
  return Boolean(tx.isRecurring || tx.recurrenceId || tx.recurrence?.id);
}
