import { CategoryDTO } from './categories';
import { TransactionDTO } from './transactions';

export type TransactionFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RecurrenceDTO {
  id: string;
  amount: number;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  frequency: TransactionFrequency;
  startDate: string;
  endDate?: string | null;
  occurrences?: number | null;
  dayOfMonth?: number | null;
  active?: boolean;
  tag?: 'Recorrente' | 'Fatura' | string | null;
  category?: CategoryDTO | string | null;
  transactions?: TransactionDTO[];
}

export interface RecurrenceRequestDTO {
  amount: number;
  description: string;
  type: 'INCOME' | 'EXPENSE';
  frequency: TransactionFrequency;
  startDate: string;
  occurrences?: number | null;
  dayOfMonth?: number | null;
  active?: boolean;
  tag?: string | null;
  category?: string | null;
}

export interface RecurrencePatchDTO {
  active?: boolean;
  amount?: number;
  description?: string;
  type?: 'INCOME' | 'EXPENSE';
  frequency?: TransactionFrequency;
  startDate?: string;
  occurrences?: number | null;
  dayOfMonth?: number | null;
  tag?: string | null;
  category?: string | null;
}

export function resolveRecurrenceCategoryName(rec: Pick<RecurrenceDTO, 'category'>): string {
  if (!rec.category) return '';
  if (typeof rec.category === 'string') return rec.category.trim();
  return rec.category.name?.trim() || '';
}
