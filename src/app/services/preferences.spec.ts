import { TestBed } from '@angular/core/testing';
import { PREFS_STORAGE_KEY, PreferencesService } from './preferences';

describe('PreferencesService', () => {
  beforeEach(() => {
    try {
      localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // ignore
    }
    TestBed.configureTestingModule({});
  });

  it('should initialize with safe Obsidian Clarity defaults', () => {
    const service = TestBed.inject(PreferencesService);
    expect(service.onlyActiveDays()).toBe(true);
    expect(service.overviewCompact()).toBe(false);
    expect(service.horizon()).toBe('30D');
    expect(service.mobileTab()).toBe('inicio');
  });

  it('should persist and restore all preferences under openbudget:preferences:v1', () => {
    const service = TestBed.inject(PreferencesService);
    service.setOnlyActiveDays(false);
    service.setOverviewCompact(true);
    service.setHorizon('CUSTOM');
    service.setCustomPeriod({
      mode: 'range',
      month: '2026-11',
      startDate: '2026-11-05',
      endDate: '2026-12-04',
    });
    service.setActiveDate('2026-11-10');
    service.setMobileTab('extrato');

    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    expect(raw).toBeTruthy();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const reloaded = TestBed.inject(PreferencesService);

    expect(reloaded.onlyActiveDays()).toBe(false);
    expect(reloaded.overviewCompact()).toBe(true);
    expect(reloaded.horizon()).toBe('CUSTOM');
    expect(reloaded.customPeriod()).toEqual({
      mode: 'range',
      month: '2026-11',
      startDate: '2026-11-05',
      endDate: '2026-12-04',
    });
    expect(reloaded.activeDate()).toBe('2026-11-10');
    expect(reloaded.mobileTab()).toBe('extrato');
  });
});
