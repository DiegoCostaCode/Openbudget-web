import { ComponentFixture, TestBed } from '@angular/core/testing';
import { importProvidersFrom } from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';
import { SavingsTargetModal } from './savings-target-modal';

describe('SavingsTargetModal', () => {
  let component: SavingsTargetModal;
  let fixture: ComponentFixture<SavingsTargetModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SavingsTargetModal],
      providers: [importProvidersFrom(LucideAngularModule.pick({ X }))],
    }).compileComponents();

    fixture = TestBed.createComponent(SavingsTargetModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should update goal value when applying a preset', () => {
    component.applyPreset(8000);
    expect((component as any).goalValue()).toBe(8000);
  });

  it('should emit saved goal on confirm', () => {
    let savedVal: number | undefined;
    component.saved.subscribe((v) => (savedVal = v));
    component.applyPreset(3000);
    component.confirm();
    expect(savedVal).toBe(3000);
  });

  it('should use official currentDailyAllowance when goal is unchanged and project from projectedEndBalance when modified', () => {
    fixture.componentRef.setInput('initialGoal', 3000.13);
    fixture.componentRef.setInput('projectedEndBalance', 3188.21);
    fixture.componentRef.setInput('spentToday', 893.78);
    fixture.componentRef.setInput('daysRemainingInMonth', 2);
    fixture.componentRef.setInput('currentDailyAllowance', 540.93);
    fixture.componentRef.setInput('totalMonthlyIncome', 5721.07);
    component.ngOnInit();
    fixture.detectChanges();

    expect((component as any).estimatedDailyAllowance()).toBe(540.93);

    // Simula alterar a meta para R$ 2.500,00: (3188.21 - 2500 + 893.78) / 2 = 790.995 -> 791.00
    component.applyPreset(2500);
    fixture.detectChanges();
    expect((component as any).estimatedDailyAllowance()).toBe(791);
  });
});
