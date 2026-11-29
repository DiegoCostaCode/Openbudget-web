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
});
