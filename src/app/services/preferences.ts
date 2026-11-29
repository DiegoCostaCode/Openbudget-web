import { Injectable, signal, untracked } from '@angular/core';
import {
  getMonthRange,
  getTodayIso,
  isValidIsoDate,
  isValidYearMonth,
} from '../ui/utils/formatters';

export const PREFS_STORAGE_KEY = 'openbudget:preferences:v1';

export type HorizonKey = '30D' | '90D' | '12M' | 'CUSTOM';
export type MobileTab = 'inicio' | 'extrato' | 'fixas';

export interface CustomPeriodState {
  mode: 'month' | 'range';
  month: string; // YYYY-MM
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export interface UserPreferences {
  onlyActiveDays: boolean;
  overviewCompact: boolean;
  horizon: HorizonKey;
  customPeriod: CustomPeriodState;
  activeDate: string | null;
  mobileTab: MobileTab;
}

const VALID_HORIZONS: readonly HorizonKey[] = ['30D', '90D', '12M', 'CUSTOM'];
const VALID_MOBILE_TABS: readonly MobileTab[] = ['inicio', 'extrato', 'fixas'];

export function createDefaultCustomPeriod(todayIso: string = getTodayIso()): CustomPeriodState {
  const ym = todayIso.slice(0, 7);
  const { startISO, endISO } = getMonthRange(ym);
  return {
    mode: 'month',
    month: ym,
    startDate: startISO,
    endDate: endISO,
  };
}

@Injectable({
  providedIn: 'root',
})
export class PreferencesService {
  private readonly initialToday = getTodayIso();
  private readonly initial = this.loadFromStorage();

  readonly onlyActiveDays = signal<boolean>(this.initial.onlyActiveDays);
  readonly overviewCompact = signal<boolean>(this.initial.overviewCompact);
  readonly horizon = signal<HorizonKey>(this.initial.horizon);
  readonly customPeriod = signal<CustomPeriodState>(this.initial.customPeriod);
  readonly activeDate = signal<string | null>(this.initial.activeDate);
  readonly mobileTab = signal<MobileTab>(this.initial.mobileTab);

  setOnlyActiveDays(value: boolean): void {
    this.onlyActiveDays.set(Boolean(value));
    this.persist();
  }

  setOverviewCompact(value: boolean): void {
    this.overviewCompact.set(Boolean(value));
    this.persist();
  }

  setHorizon(value: HorizonKey): void {
    if (!VALID_HORIZONS.includes(value)) return;
    this.horizon.set(value);
    this.persist();
  }

  setCustomPeriod(period: CustomPeriodState): void {
    const mode = period.mode === 'range' ? 'range' : 'month';
    const fallback = createDefaultCustomPeriod(this.initialToday);
    const month = isValidYearMonth(period.month) ? period.month : fallback.month;
    const startDate = isValidIsoDate(period.startDate) ? period.startDate : fallback.startDate;
    const endDate =
      isValidIsoDate(period.endDate) && period.endDate >= startDate ? period.endDate : startDate;

    this.customPeriod.set({ mode, month, startDate, endDate });
    this.persist();
  }

  setActiveDate(dateIso: string | null): void {
    if (dateIso !== null && !isValidIsoDate(dateIso)) return;
    this.activeDate.set(dateIso);
    this.persist();
  }

  setMobileTab(tab: MobileTab): void {
    if (!VALID_MOBILE_TABS.includes(tab)) return;
    this.mobileTab.set(tab);
    this.persist();
  }

  private createDefaults(): UserPreferences {
    return {
      onlyActiveDays: true,
      overviewCompact: false,
      horizon: '30D',
      customPeriod: createDefaultCustomPeriod(this.initialToday),
      activeDate: this.initialToday,
      mobileTab: 'inicio',
    };
  }

  private loadFromStorage(): UserPreferences {
    const defaults = this.createDefaults();
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return defaults;
      }
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) return defaults;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults;

      if (typeof parsed.onlyActiveDays === 'boolean') {
        defaults.onlyActiveDays = parsed.onlyActiveDays;
      }
      if (typeof parsed.overviewCompact === 'boolean') {
        defaults.overviewCompact = parsed.overviewCompact;
      }
      if (VALID_HORIZONS.includes(parsed.horizon)) {
        defaults.horizon = parsed.horizon;
      }
      if (parsed.customPeriod && typeof parsed.customPeriod === 'object') {
        const cp = parsed.customPeriod;
        const mode = cp.mode === 'range' ? 'range' : 'month';
        const month = isValidYearMonth(cp.month) ? cp.month : defaults.customPeriod.month;
        const { startISO: monthStart, endISO: monthEnd } = getMonthRange(month);
        const startDate = isValidIsoDate(cp.startDate) ? cp.startDate : monthStart;
        const endDate =
          isValidIsoDate(cp.endDate) && cp.endDate >= startDate ? cp.endDate : monthEnd;
        defaults.customPeriod = { mode, month, startDate, endDate };
      }
      if (parsed.activeDate === null || isValidIsoDate(parsed.activeDate)) {
        defaults.activeDate = parsed.activeDate;
      }
      if (VALID_MOBILE_TABS.includes(parsed.mobileTab)) {
        defaults.mobileTab = parsed.mobileTab;
      }
    } catch {
      // Fallback seguro em memória se localStorage estiver indisponível ou corrompido
    }
    return defaults;
  }

  private persist(): void {
    untracked(() => {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return;
        const payload: UserPreferences = {
          onlyActiveDays: this.onlyActiveDays(),
          overviewCompact: this.overviewCompact(),
          horizon: this.horizon(),
          customPeriod: this.customPeriod(),
          activeDate: this.activeDate(),
          mobileTab: this.mobileTab(),
        };
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage errors silently
      }
    });
  }
}
