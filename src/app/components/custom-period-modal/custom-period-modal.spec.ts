import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';
import { CustomPeriodModal } from './custom-period-modal';
import { CustomPeriodState } from '../../services/preferences';

describe('CustomPeriodModal', () => {
  let component: CustomPeriodModal;
  let fixture: ComponentFixture<CustomPeriodModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomPeriodModal],
      providers: [importProvidersFrom(LucideAngularModule.pick({ X }))],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomPeriodModal);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('initialPeriod', {
      mode: 'month',
      month: '2026-11',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
    fixture.componentRef.setInput('todayIso', '2026-11-15');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should reject endDate earlier than startDate', () => {
    let emitted: CustomPeriodState | undefined;
    component.applied.subscribe((v) => (emitted = v));

    (component as any).onStartChange('2026-11-20');
    (component as any).onEndChange('2026-11-10');
    (component as any).submit();
    fixture.detectChanges();

    expect(emitted).toBeUndefined();
    expect((component as any).endError()).toContain('igual ou posterior');
  });

  it('should reject intervals longer than 366 days', () => {
    let emitted: CustomPeriodState | undefined;
    component.applied.subscribe((v) => (emitted = v));

    (component as any).onStartChange('2026-01-01');
    (component as any).onEndChange('2027-02-01');
    (component as any).submit();
    fixture.detectChanges();

    expect(emitted).toBeUndefined();
    expect((component as any).endError()).toContain('366 dias');
  });

  it('should emit valid custom range and detect full month automatically', () => {
    let emitted: CustomPeriodState | undefined;
    component.applied.subscribe((v) => (emitted = v));

    (component as any).applyPreset('salary-cycle');
    (component as any).submit();

    expect(emitted).toEqual({
      mode: 'range',
      month: '2026-11',
      startDate: '2026-11-05',
      endDate: '2026-12-04',
    });
  });
});
