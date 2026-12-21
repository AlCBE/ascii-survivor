import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { PATCH_NOTES, PatchNoteEntry } from '../../../core/patch-notes';
import { DawnIconComponent } from '../dawn-icon/dawn-icon.component';

@Component({
  selector: 'app-patch-notes-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DawnIconComponent],
  templateUrl: './patch-notes-modal.component.html',
  styleUrl: './patch-notes-modal.component.scss'
})
export class PatchNotesModalComponent {
  readonly notes = input<readonly PatchNoteEntry[]>(PATCH_NOTES);
  readonly closed = output<void>();

  @HostListener('window:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.closed.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.closed.emit();
    }
  }
}
