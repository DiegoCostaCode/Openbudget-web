import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ObCard } from '../../components/ob-card/ob-card';

@Component({
  selector: 'ob-auth-shell',
  standalone: true,
  imports: [ObCard],
  templateUrl: './ob-auth-shell.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ObAuthShell {}
