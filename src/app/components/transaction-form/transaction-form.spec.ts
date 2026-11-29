import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { importProvidersFrom } from '@angular/core';
import {
  LucideAngularModule,
  ArrowDownLeft,
  ArrowUpRight,
  X,
  Trash2,
  Check,
} from 'lucide-angular';
import { of } from 'rxjs';
import { TransactionForm } from './transaction-form';
import { Categories } from '../../services/categories';

describe('TransactionForm', () => {
  let component: TransactionForm;
  let fixture: ComponentFixture<TransactionForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionForm],
      providers: [
        provideHttpClient(),
        { provide: Categories, useValue: { findAll: () => of([]) } },
        importProvidersFrom(
          LucideAngularModule.pick({
            ArrowDownLeft,
            ArrowUpRight,
            X,
            Trash2,
            Check,
          })
        ),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
