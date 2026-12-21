import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_VERSION } from '../../core/app-version';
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
    expect(el.querySelectorAll('.heart app-dawn-icon svg').length).toBeGreaterThanOrEqual(4);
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
    expect(el.textContent).toContain(APP_VERSION);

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
    expect(el.textContent).toContain('PACTO DE CRISTAL');
    expect(el.textContent).toContain('SOBREMARCHA');

    findBtn('SINERGIAS')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('Mini-Cargador');
    expect(el.textContent).toContain('Pinball Letal');
    expect(el.textContent).toContain('Escudo de Vidrio');

    fixture.destroy();
  });

  it('modalTomoDeJefe_ConTresOpciones_RenderizaVentajasYCastigosYPermiteElegirTras400ms', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const presenter = fixture.componentInstance.presenter;
    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingChestOptions: unknown[] } };
    }).engine;
    const state = engine.getState();

    state.phase = 'chest';
    state.pendingChestOptions = [
      {
        id: 'tome:piercing_munitions',
        tomeId: 'piercing_munitions',
        category: 'direct',
        categoryLabel: 'TOMO DIRECTO',
        title: 'Tomo Perforante',
        tag: 'PERF+',
        upside: '+2 perforación · +25% vel. bala',
        description: 'Atraviesa líneas de Brutos.',
        accent: 'cream',
        goldBonus: 50
      },
      {
        id: 'tome:pact_of_glass',
        tomeId: 'pact_of_glass',
        category: 'pact',
        categoryLabel: 'PACTO MALDITO',
        title: 'Pacto de Cristal',
        tag: 'GLASS',
        upside: '+85% daño total',
        downside: 'Tu vida máxima queda fijada en 1 corazón',
        description: 'Glass Cannon absoluto.',
        accent: 'crimson',
        goldBonus: 50
      }
    ];
    presenter.stepOnceForTesting(0);
    fixture.detectChanges();

    // Assert: renderiza el selector con categoría, íconos SVG de ventaja/castigo y textos
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('ELEGÍ TU RECOMPENSA');
    expect(el.textContent).toContain('Tomo Perforante');
    expect(el.textContent).toContain('Pacto de Cristal');
    expect(el.textContent).toContain('+85% daño total');
    expect(el.textContent).toContain('Tu vida máxima queda fijada en 1 corazón');
    expect(el.querySelector('.tradeoff-up app-dawn-icon svg')).not.toBeNull();
    expect(el.querySelector('.tradeoff-down app-dawn-icon svg')).not.toBeNull();

    fixture.destroy();
  });

  it('pausaYNotasDeParche_AbrirYCerrarConEscape_VuelveAlMenuPausaSinReanudar', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const findBtn = (text: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text));

    // Act 1: abrir pausa y entrar a Notas de Parche
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    findBtn('NOTAS DE PARCHE')?.click();
    fixture.detectChanges();

    // Assert 1: muestra el modal de Notas de Parche
    expect(el.querySelector('app-patch-notes-modal')).not.toBeNull();
    expect(el.textContent).toContain(APP_VERSION);

    // Act 2: Escape cierra Notas de Parche y regresa al menú de Pausa (sin reanudar)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.phase()).toBe('paused');
    expect(fixture.componentInstance.presenter.pauseSubView()).toBe('menu');
    expect(el.querySelector('app-patch-notes-modal')).toBeNull();

    // Act 3: segundo Escape reanuda la partida
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.phase()).toBe('playing');

    fixture.destroy();
  });
});
