import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { RecurrenceDTO } from '../../models/recurrences';
import { ObModal } from '../../ui/components/ob-modal/ob-modal';
import { ObButton } from '../../ui/primitives/ob-button/ob-button';
import { ObRecurrencesPanel } from '../../ui/patterns/ob-recurrences-panel/ob-recurrences-panel';

@Component({
  selector: 'app-recurrence-modal',
  standalone: true,
  imports: [LucideAngularModule, ObModal, ObButton, ObRecurrencesPanel],
  templateUrl: './recurrence-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecurrenceModal {
  recurrences = input<RecurrenceDTO[] | null>(null);

  closed = output<void>();
  createNewRecurrence = output<void>();
  changed = output<void>();
}
