import { TestBed } from '@angular/core/testing';
import { APP_VERSION } from '../../../core/app-version';
import { PATCH_NOTES } from '../../../core/patch-notes';
import { PatchNotesModalComponent } from './patch-notes-modal.component';

describe('PatchNotesModalComponent', () => {
  it('render_NotasDeParche_MuestraVersionActualYCierraConBotonYEscape', () => {
    // Arrange
    TestBed.configureTestingModule({ imports: [PatchNotesModalComponent] });
    const fixture = TestBed.createComponent(PatchNotesModalComponent);
    let closeCount = 0;
    fixture.componentInstance.closed.subscribe(() => {
      closeCount += 1;
    });

    // Act
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Assert: primera entrada coincide con APP_VERSION actual
    expect(PATCH_NOTES[0].version).toBe(APP_VERSION);
    expect(el.textContent).toContain('NOTAS DE PARCHE');
    expect(el.textContent).toContain(APP_VERSION);
    expect(el.textContent).toContain('v0.6.1');
    expect(el.textContent).toContain('v0.6.0');

    // Act 2: cerrar con botón, con tecla Escape y haciendo click fuera del modal (backdrop)
    const closeBtn = el.querySelector<HTMLButtonElement>('.patch-close-btn');
    closeBtn?.click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    const modalCard = el.querySelector<HTMLElement>('.patch-modal');
    modalCard?.click(); // click interno no cierra
    const backdrop = el.querySelector<HTMLElement>('.patch-overlay');
    backdrop?.click(); // click en backdrop sí cierra

    expect(closeCount).toBe(3);
  });
});
