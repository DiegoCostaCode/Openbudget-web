// openbudget/telemetry/health.models.ts
// Fonte da verdade: Screen 09 & 10 // Opendesign Atelier Brutaliste

export type AllowanceStatus = 
  | 'HEALTHY_BOOST' 
  | 'OVERDRAFT' 
  | 'LOCKED_ZERO';

export type GoalStatus =
  | 'HEALTHY'
  | 'WARNING'
  | 'CRITICAL';

export interface DailyAllowanceState {
  readonly calculatedCeiling: number;
  readonly consumedToday: number;
  readonly remainingSafeToday: number;
  readonly daysRemainingInCycle: number;
  readonly status: AllowanceStatus;
  readonly dynamicBoostRate?: number;
  readonly dailyCompensationPenalty?: number;
}

export interface FinancialHealthTelemetry {
  readonly currentBalance: number;
  readonly projectedFinalBalance: number;
  readonly savingsGoalAmount: number;
  readonly savingsGoalPercentage: number;
  readonly freeSurplusAmount: number;
  readonly dailyAllowance: DailyAllowanceState;
  readonly watermarkBreached: boolean;
  readonly timestamp: string;
}
