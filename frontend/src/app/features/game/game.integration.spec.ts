import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GamePage } from './game.page';

describe('GamePage (Integration)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [GamePage],
      providers: [provideRouter([])]
    });
  });

  it('GamePage_AlMontar_RenderizaCorazonesCuentaRegresivaYOcultaFpsPorDefecto', () => {
    // Arrange & Act
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();

    // Assert
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('canvas')).not.toBeNull();
    expect(el.textContent).toContain('20:00');
    expect(el.textContent).toContain('Revólver');
    expect(el.textContent).toContain('♥');
    expect(el.textContent).not.toContain('FPS');

    // Act: F3 muestra el indicador debug de FPS
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F3' }));
    fixture.detectChanges();
    expect(el.textContent).toContain('FPS');
    fixture.destroy();
  });

  it('windowKeyDown_TeclaEscape_MuestraPausaYReanudaAlClick', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();

    // Act
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    // Assert
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('PAUSA');

    const resumeBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('REANUDAR')
    );
    resumeBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.presenter.phase()).toBe('playing');
    fixture.destroy();
  });

  it('pausaYControlesTactiles_CambiarAFijoInvertirYAbrirEditor_FuncionaEnDom', () => {
    // Arrange
    localStorage.clear();
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();

    // Act: abrir pausa -> Controles Táctiles -> Fijo -> Invertir -> Editor visual -> Listo
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const findBtn = (text: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text));

    findBtn('CONTROLES TÁCTILES')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('CONFIGURACIÓN MÓVIL');

    findBtn('FIJO')?.click();
    findBtn('IZQ: MOVER')?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.presenter.touchSettings().mode).toBe('fixed');
    expect(fixture.componentInstance.presenter.touchSettings().swapped).toBe(true);

    findBtn('UBICAR EN PANTALLA')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('ARRASTRÁ CADA CONTROL');

    findBtn('LISTO')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('CONFIGURACIÓN MÓVIL');

    localStorage.clear();
    fixture.destroy();
  });

  it('pausaYGuiaDeBuild_AbrirCodexYCambiarPestanas_MuestraArmaRamasYSinergiasEnDom', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const findBtn = (text: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text));

    // Act: abrir Pausa -> Mi Build y Ramas -> pestaña Árboles -> pestaña Sinergias
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    findBtn('MI BUILD Y RAMAS')?.click();
    fixture.detectChanges();

    // Assert: muestra arma + pasiva
    expect(el.textContent).toContain('As bajo la Manga');

    findBtn('ÁRBOLES')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('BALÍSTICA');
    expect(el.textContent).toContain('Calibre Pesado');

    findBtn('SINERGIAS')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Mini-Cargador');
    expect(el.textContent).toContain('Cargador Fresco');

    fixture.destroy();
  });
});
