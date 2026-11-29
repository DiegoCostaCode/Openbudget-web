import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';
import { Api } from './api';
import { DaySnapshotDTO } from '../models/transactions';
import {
  AllowanceStatus,
  DailyAllowanceState,
  FinancialHealthTelemetry,
  GoalStatus,
} from '../models/telemetry';

const STORAGE_KEY = 'openbudget_savings_goal_percent';
const RESERVE_GOAL_KEY = 'openbudget_reserve_goal_amount';
const DEFAULT_SAVINGS_PERCENT = 50.0;
const DEFAULT_RESERVE_GOAL_AMOUNT = 5000;

export interface SavingsTargetResponseDTO {
  savingsTargetPercentage?: number;
  targetSavingsPercentage?: number;
  targetSavingsAmount?: number;
}

@Injectable({
  providedIn: 'root',
})
export class TelemetryService {
  private api = inject(Api, { optional: true });

  readonly savingsGoalPercentage = signal<number>(this.loadSavedGoal());
  readonly reserveGoalAmount = signal<number>(this.loadSavedReserveGoal());

  private loadSavedGoal(): number {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        const val = parseFloat(saved);
        if (!isNaN(val) && val >= 0 && val <= 100) {
          return val;
        }
      }
    } catch {
      // LocalStorage pode estar desabilitado
    }
    return DEFAULT_SAVINGS_PERCENT;
  }

  private loadSavedReserveGoal(): number {
    try {
      const saved = localStorage.getItem(RESERVE_GOAL_KEY);
      if (saved !== null) {
        const val = parseFloat(saved);
        if (!isNaN(val) && val >= 0) {
          return Math.round(val * 100) / 100;
        }
      }
    } catch {
      // LocalStorage pode estar desabilitado
    }
    return DEFAULT_RESERVE_GOAL_AMOUNT;
  }

  setReserveGoalAmount(amount: number): void {
    const sanitized = Math.max(0, Math.round(amount * 100) / 100);
    this.reserveGoalAmount.set(sanitized);
    try {
      localStorage.setItem(RESERVE_GOAL_KEY, sanitized.toString());
    } catch {
      // ignore
    }
  }

  setSavingsGoalPercentage(percent: number): void {
    const clamped = Math.min(90, Math.max(10, Math.round(percent * 100) / 100));
    this.savingsGoalPercentage.set(clamped);
    try {
      localStorage.setItem(STORAGE_KEY, clamped.toString());
    } catch {
      // ignore
    }
  }

  syncSavingsTargetFromBackend(
    percentage?: number | null,
    targetAmount?: number | null
  ): void {
    if (typeof percentage === 'number' && Number.isFinite(percentage) && percentage >= 0 && percentage <= 100) {
      this.savingsGoalPercentage.set(Math.round(percentage * 100) / 100);
      try {
        localStorage.setItem(STORAGE_KEY, String(Math.round(percentage * 100) / 100));
      } catch {
        // ignore
      }
    }
    if (typeof targetAmount === 'number' && Number.isFinite(targetAmount) && targetAmount >= 0) {
      this.setReserveGoalAmount(targetAmount);
    }
  }

  saveSavingsTargetPercentage(percentage: number): Observable<SavingsTargetResponseDTO | null> {
    const clamped = Math.min(100, Math.max(0, Math.round(percentage * 100) / 100));
    this.savingsGoalPercentage.set(clamped);
    try {
      localStorage.setItem(STORAGE_KEY, clamped.toString());
    } catch {
      // ignore
    }

    if (!this.api) {
      return of(null);
    }

    return this.api
      .put<SavingsTargetResponseDTO>({ savingsTargetPercentage: clamped }, 'users/savings-target/')
      .pipe(
        tap((res) => {
          if (res?.targetSavingsAmount !== undefined) {
            this.setReserveGoalAmount(res.targetSavingsAmount);
          }
        }),
        catchError(() => of(null))
      );
  }

  resetSavingsGoalPercentage(defaultVal = 30.0): void {
    this.setSavingsGoalPercentage(defaultVal);
  }

  computeTelemetry(
    days: DaySnapshotDTO[],
    todayStr: string,
    goalPercentage: number = this.savingsGoalPercentage()
  ): FinancialHealthTelemetry {
    if (!days || days.length === 0) {
      return this.getEmptyTelemetry(goalPercentage);
    }

    const todayIndex = days.findIndex((d) => d.date === todayStr);
    const todayDay = todayIndex !== -1 ? days[todayIndex] : days[0];
    const currentBalance = todayDay?.balance ?? 0;

    const lastDay = days[days.length - 1];
    const projectedFinalBalance = lastDay?.balance ?? currentBalance;

    const activeTodayIndex = todayIndex !== -1 ? todayIndex : 0;
    const daysRemainingInCycle = Math.max(1, days.length - activeTodayIndex);

    const consumedToday = (todayDay?.transactions || [])
      .filter((t) => t.type?.toUpperCase() === 'EXPENSE')
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    const totalCycleIncome = days.reduce((sum, d) => {
      const inc = (d.transactions || [])
        .filter((t) => t.type?.toUpperCase() === 'INCOME')
        .reduce((s, t) => s + (t.amount || 0), 0);
      return sum + inc;
    }, 0);

    const revenueBase = totalCycleIncome > 0 ? totalCycleIncome : Math.max(0, currentBalance);
    const savingsGoalAmount = Math.max(0, revenueBase * (goalPercentage / 100));
    const freeSurplusAmount = projectedFinalBalance - savingsGoalAmount;

    let status: AllowanceStatus = 'HEALTHY_BOOST';
    let calculatedCeiling = 0;
    let remainingSafeToday = 0;
    let dynamicBoostRate: number | undefined;
    let dailyCompensationPenalty: number | undefined;

    if (projectedFinalBalance <= savingsGoalAmount || freeSurplusAmount <= 0) {
      status = 'LOCKED_ZERO';
      calculatedCeiling = 0;
      remainingSafeToday = 0;
    } else {
      calculatedCeiling = freeSurplusAmount / daysRemainingInCycle;
      remainingSafeToday = calculatedCeiling - consumedToday;

      if (consumedToday > calculatedCeiling) {
        status = 'OVERDRAFT';
        const daysToAmortize = Math.max(1, daysRemainingInCycle - 1);
        dailyCompensationPenalty = Math.abs(consumedToday - calculatedCeiling) / daysToAmortize;
      } else {
        status = 'HEALTHY_BOOST';
        const daysToDissolve = Math.max(1, daysRemainingInCycle - 1);
        dynamicBoostRate = (calculatedCeiling - consumedToday) / daysToDissolve;
      }
    }

    const futureDays = days.filter((d) => d.date >= todayStr);
    const watermarkBreached = futureDays.some((d) => d.balance < savingsGoalAmount);

    const dailyAllowance: DailyAllowanceState = {
      calculatedCeiling,
      consumedToday,
      remainingSafeToday,
      daysRemainingInCycle,
      status,
      dynamicBoostRate,
      dailyCompensationPenalty,
    };

    return {
      currentBalance,
      projectedFinalBalance,
      savingsGoalAmount,
      savingsGoalPercentage: goalPercentage,
      freeSurplusAmount,
      dailyAllowance,
      watermarkBreached,
      timestamp: new Date().toISOString(),
    };
  }

  getGoalStatus(telemetry: FinancialHealthTelemetry): GoalStatus {
    if (telemetry.projectedFinalBalance >= telemetry.savingsGoalAmount) {
      return 'HEALTHY';
    }
    if (telemetry.projectedFinalBalance > 0) {
      return 'WARNING';
    }
    return 'CRITICAL';
  }

  private getEmptyTelemetry(goalPercentage: number): FinancialHealthTelemetry {
    return {
      currentBalance: 0,
      projectedFinalBalance: 0,
      savingsGoalAmount: 0,
      savingsGoalPercentage: goalPercentage,
      freeSurplusAmount: 0,
      dailyAllowance: {
        calculatedCeiling: 0,
        consumedToday: 0,
        remainingSafeToday: 0,
        daysRemainingInCycle: 30,
        status: 'LOCKED_ZERO',
      },
      watermarkBreached: false,
      timestamp: new Date().toISOString(),
    };
  }
}
