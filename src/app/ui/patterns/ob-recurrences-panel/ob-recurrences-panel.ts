import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { Recurrences } from '../../../services/recurrences';
import { Categories } from '../../../services/categories';
import { Toast } from '../../../services/toast';
import {
  RecurrenceDTO,
  TransactionFrequency,
  resolveRecurrenceCategoryName,
} from '../../../models/recurrences';
import { CategoryDTO } from '../../../models/categories';
import { ObButton } from '../../primitives/ob-button/ob-button';
import { ObBadge } from '../../primitives/ob-badge/ob-badge';
import { ObMoney } from '../../primitives/ob-money/ob-money';
import { ObIconBox } from '../../primitives/ob-icon-box/ob-icon-box';
import { ObCurrencyInput } from '../../primitives/ob-currency-input/ob-currency-input';
import { CategoryForm } from '../../../components/category-form/category-form';
import { formatBRL, formatBRLAbs, formatFullDate } from '../../utils/formatters';

export const FREQUENCY_LABELS: Record<string, string> = {
  DAILY: 'Diária',
  WEEKLY: 'Semanal',
  MONTHLY: 'Mensal',
  YEARLY: 'Anual',
};

const MONTHLY_MULTIPLIER: Record<string, number> = {
  DAILY: 30,
  WEEKLY: 4.33,
  MONTHLY: 1,
  YEARLY: 1 / 12,
};

@Component({
  selector: 'ob-recurrences-panel',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    ObButton,
    ObBadge,
    ObMoney,
    ObIconBox,
    ObCurrencyInput,
    CategoryForm,
  ],
  templateUrl: './ob-recurrences-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObRecurrencesPanel implements OnInit {
  private fb = inject(FormBuilder);
  private recurrencesService = inject(Recurrences);
  private categoriesService = inject(Categories);
  private toast = inject(Toast);

  recurrencesInput = input<RecurrenceDTO[] | null>(null);
  showHeader = input<boolean>(false);

  createNewRecurrence = output<void>();
  changed = output<void>();
  countChanged = output<number>();

  protected activeView = signal<'LIST' | 'EDIT'>('LIST');
  protected internalRecurrences = signal<RecurrenceDTO[]>([]);
  protected selectedRecurrence = signal<RecurrenceDTO | null>(null);
  protected categories = signal<CategoryDTO[]>([]);

  protected showCategoryModal = signal<boolean>(false);
  protected isLoading = signal<boolean>(false);
  protected isSubmitting = signal<boolean>(false);
  protected errorMessage = signal<string | null>(null);
  protected confirmingDeleteId = signal<string | null>(null);
  protected togglingId = signal<string | null>(null);
  protected selectedEditType = signal<'INCOME' | 'EXPENSE'>('EXPENSE');

  protected editForm!: FormGroup;

  protected recurrences = computed(() => {
    const ext = this.recurrencesInput();
    const list = ext ?? this.internalRecurrences();
    return list.map((rec) => ({
      ...rec,
      active: rec.active !== false,
      frequency: this.resolveFrequency(rec),
      occurrences: this.resolveOccurrences(rec),
    }));
  });

  protected monthlyIncome = computed(() =>
    this.recurrences()
      .filter((r) => r.active !== false && r.type === 'INCOME')
      .reduce((sum, r) => sum + r.amount * (MONTHLY_MULTIPLIER[r.frequency] ?? 1), 0)
  );

  protected monthlyExpense = computed(() =>
    this.recurrences()
      .filter((r) => r.active !== false && r.type === 'EXPENSE')
      .reduce((sum, r) => sum + r.amount * (MONTHLY_MULTIPLIER[r.frequency] ?? 1), 0)
  );

  protected monthlyNet = computed(
    () => Math.round((this.monthlyIncome() - this.monthlyExpense()) * 100) / 100
  );

  protected formattedMonthlyIn = computed(() => `+ ${formatBRLAbs(this.monthlyIncome())}`);
  protected formattedMonthlyOut = computed(() => `- ${formatBRLAbs(this.monthlyExpense())}`);
  protected formattedMonthlyNet = computed(() => {
    const net = this.monthlyNet();
    return net >= 0 ? `+ ${formatBRL(net)}` : formatBRL(net);
  });

  ngOnInit(): void {
    this.editForm = this.fb.group({
      description: ['', [Validators.required, Validators.maxLength(255)]],
      amount: [null, [Validators.required, Validators.min(0.01)]],
      startDate: ['', [Validators.required]],
      frequency: ['MONTHLY', [Validators.required]],
      occurrences: [null, [Validators.min(2), Validators.max(999), Validators.pattern(/^\d+$/)]],
      category: [''],
    });

    if (this.recurrencesInput() === null) {
      this.loadRecurrences();
    }
    this.loadCategories();
  }

  loadRecurrences(): void {
    this.isLoading.set(true);
    this.recurrencesService.findAll().subscribe({
      next: (list) => {
        this.isLoading.set(false);
        this.internalRecurrences.set(list);
        this.countChanged.emit(list.length);
      },
      error: (err) => {
        this.isLoading.set(false);
        console.error('Erro ao carregar recorrências', err);
      },
    });
  }

  private loadCategories(): void {
    this.categoriesService.findAll().subscribe({
      next: (cats) => this.categories.set(cats),
      error: (err) => console.error('Erro ao carregar categorias', err),
    });
  }

  protected getFrequencyLabel(freq: string): string {
    return FREQUENCY_LABELS[freq] || freq;
  }

  protected formatDate(iso: string): string {
    return formatFullDate(iso);
  }

  protected getCategoryName(rec: RecurrenceDTO): string {
    return resolveRecurrenceCategoryName(rec);
  }

  protected toggleRecurrenceActive(rec: RecurrenceDTO): void {
    const nextActive = rec.active === false;
    this.togglingId.set(rec.id);
    this.errorMessage.set(null);

    this.recurrencesService.toggleActive(rec.id, nextActive).subscribe({
      next: () => {
        this.togglingId.set(null);
        this.toast.info(
          nextActive
            ? `Recorrência "${rec.description}" reativada na projeção.`
            : `Recorrência "${rec.description}" pausada.`,
          nextActive ? 'Recorrência ativa' : 'Recorrência pausada'
        );
        this.changed.emit();
        if (this.recurrencesInput() === null) {
          this.loadRecurrences();
        }
      },
      error: (err) => {
        this.togglingId.set(null);
        this.errorMessage.set('Não foi possível alterar o status da recorrência.');
        this.toast.error('Não foi possível alterar o status da recorrência.');
        console.error(err);
      },
    });
  }

  protected openEdit(rec: RecurrenceDTO): void {
    const freq = this.resolveFrequency(rec);
    const occ = this.resolveOccurrences(rec);

    this.activeView.set('EDIT');
    this.selectedRecurrence.set(rec);
    this.selectedEditType.set((rec.type?.toUpperCase() as 'INCOME' | 'EXPENSE') || 'EXPENSE');
    this.confirmingDeleteId.set(null);
    this.errorMessage.set(null);

    this.editForm.reset({
      description: rec.description,
      amount: rec.amount,
      startDate: rec.startDate,
      frequency: freq,
      occurrences: occ,
      category: resolveRecurrenceCategoryName(rec),
    });
  }

  protected backToList(): void {
    this.activeView.set('LIST');
    this.selectedRecurrence.set(null);
    this.confirmingDeleteId.set(null);
    this.errorMessage.set(null);
  }

  protected setEditType(type: 'INCOME' | 'EXPENSE'): void {
    this.selectedEditType.set(type);
  }

  protected openNewCategoryModal(): void {
    this.showCategoryModal.set(true);
  }

  protected onCategorySaved(created: CategoryDTO): void {
    this.categories.update((prev) => {
      if (prev.some((c) => c.name.toUpperCase() === created.name.toUpperCase())) {
        return prev;
      }
      return [...prev, created];
    });
    this.editForm.patchValue({ category: created.name });
    this.showCategoryModal.set(false);
  }

  protected onCategoryCancelled(): void {
    this.showCategoryModal.set(false);
  }

  protected askDelete(recId: string): void {
    this.confirmingDeleteId.set(recId);
  }

  protected cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmDelete(rec: RecurrenceDTO): void {
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.recurrencesService.delete(rec.id).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.confirmingDeleteId.set(null);
        this.toast.info(`Recorrência "${rec.description}" removida.`, 'Recorrência removida');
        this.changed.emit();
        if (this.recurrencesInput() === null) {
          this.loadRecurrences();
        }
        if (this.activeView() === 'EDIT') {
          this.backToList();
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.confirmingDeleteId.set(null);
        this.errorMessage.set('Não foi possível excluir a recorrência.');
        this.toast.error('Não foi possível excluir a recorrência.');
        console.error(err);
      },
    });
  }

  protected submitEdit(): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const rec = this.selectedRecurrence();
    if (!rec) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const val = this.editForm.value;
    const catName = val.category?.trim() ? val.category.trim() : null;
    const occ =
      val.occurrences !== null && val.occurrences !== '' && !isNaN(Number(val.occurrences))
        ? Number(val.occurrences)
        : null;

    this.recurrencesService
      .update(rec.id, {
        description: val.description.trim(),
        amount: Number(val.amount),
        type: this.selectedEditType(),
        startDate: val.startDate,
        frequency: val.frequency as TransactionFrequency,
        occurrences: occ,
        category: catName,
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.toast.success(
            `Recorrência "${val.description.trim()}" atualizada.`,
            'Recorrência atualizada'
          );
          this.changed.emit();
          if (this.recurrencesInput() === null) {
            this.loadRecurrences();
          }
          this.backToList();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set('Não foi possível atualizar a recorrência.');
          this.toast.error('Não foi possível atualizar a recorrência.');
          console.error(err);
        },
      });
  }

  private resolveFrequency(rec: RecurrenceDTO): TransactionFrequency {
    if (rec.frequency) {
      const upper = String(rec.frequency).toUpperCase();
      if (upper === 'DAILY' || upper === 'WEEKLY' || upper === 'MONTHLY' || upper === 'YEARLY') {
        return upper as TransactionFrequency;
      }
    }

    if (rec.transactions && rec.transactions.length >= 2) {
      const dates = Array.from(
        new Set(rec.transactions.map((t) => t.transactionDate).filter(Boolean))
      ).sort();

      if (dates.length >= 2) {
        const d1 = new Date(dates[0]);
        const d2 = new Date(dates[1]);
        const diffDays = Math.round(
          Math.abs(d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDays <= 2) return 'DAILY';
        if (diffDays >= 6 && diffDays <= 8) return 'WEEKLY';
        if (diffDays >= 27 && diffDays <= 32) return 'MONTHLY';
        if (diffDays >= 350) return 'YEARLY';
      }
    }
    return 'MONTHLY';
  }

  private resolveOccurrences(rec: RecurrenceDTO): number | null {
    if (
      rec.occurrences !== undefined &&
      rec.occurrences !== null &&
      String(rec.occurrences) !== ''
    ) {
      return Number(rec.occurrences);
    }

    if (rec.startDate && rec.endDate) {
      const d1 = new Date(rec.startDate);
      const d2 = new Date(rec.endDate);
      const diffDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return null;

      const freq = this.resolveFrequency(rec);
      switch (freq) {
        case 'DAILY':
          return diffDays + 1;
        case 'WEEKLY':
          return Math.round(diffDays / 7) + 1;
        case 'MONTHLY': {
          const months =
            (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
          return months + 1;
        }
        case 'YEARLY':
          return d2.getFullYear() - d1.getFullYear() + 1;
      }
    }
    return null;
  }
}
