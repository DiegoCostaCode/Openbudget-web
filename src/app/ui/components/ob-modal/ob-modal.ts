import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  input,
  output,
} from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { ObButton } from '../../primitives/ob-button/ob-button';

@Component({
  selector: 'ob-modal',
  standalone: true,
  imports: [LucideAngularModule, ObButton],
  templateUrl: './ob-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObModal implements AfterViewInit, OnDestroy {
  title = input.required<string>();
  subtitle = input<string>('');
  size = input<'sm' | 'md' | 'wide'>('md');

  closed = output<void>();

  @ViewChild('dialogEl')
  dialogEl!: ElementRef<HTMLDialogElement>;

  private previousActiveElement: HTMLElement | null = null;
  private isClosing = false;

  protected dialogWidthClass = computed(() => {
    switch (this.size()) {
      case 'sm':
        return 'w-[min(400px,calc(100vw-24px))]';
      case 'wide':
        return 'w-[min(640px,calc(100vw-24px))]';
      case 'md':
      default:
        return 'w-[min(500px,calc(100vw-24px))]';
    }
  });

  ngAfterViewInit(): void {
    this.previousActiveElement =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const dialog = this.dialogEl?.nativeElement;
    if (dialog && typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal();
      }
      requestAnimationFrame(() => {
        const focusable = dialog.querySelector<HTMLElement>(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
        );
        focusable?.focus();
      });
    }
  }

  onBackdropClick(event: MouseEvent): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog && event.target === dialog) {
      this.requestClose();
    }
  }

  onNativeCancel(event: Event): void {
    event.preventDefault();
    this.requestClose();
  }

  requestClose(): void {
    if (this.isClosing) return;
    this.isClosing = true;
    const dialog = this.dialogEl?.nativeElement;
    if (dialog && dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
    this.restoreFocus();
    this.closed.emit();
  }

  ngOnDestroy(): void {
    const dialog = this.dialogEl?.nativeElement;
    if (dialog && dialog.open && typeof dialog.close === 'function') {
      dialog.close();
    }
    if (!this.isClosing) {
      this.restoreFocus();
    }
  }

  private restoreFocus(): void {
    if (
      this.previousActiveElement &&
      typeof document !== 'undefined' &&
      document.contains(this.previousActiveElement)
    ) {
      this.previousActiveElement.focus({ preventScroll: true });
    }
  }
}
