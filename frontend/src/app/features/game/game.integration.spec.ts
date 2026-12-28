import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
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

  it('subirDeNivel_VerRamasYSinergias_MuestraProgresoInlineYPermiteVolverALasMismasCartas', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const presenter = fixture.componentInstance.presenter;
    const engine = (presenter as unknown as {
      engine: {
        getState: () => {
          phase: string;
          pendingUpgrades: unknown[];
          player: { upgrades: Record<string, number> };
        };
      };
    }).engine;
    const state = engine.getState();
    state.player.upgrades = { heavy_caliber: 1 };
    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:splinter',
        kind: 'upgrade',
        upgradeId: 'splinter',
        title: 'Bala Fragmentada',
        tag: 'FRAG',
        levelLabel: 'T2 · Balística',
        description: 'Las balas se dividen en esquirlas.',
        accent: 'cream'
      },
      {
        id: 'upgrade:chain_lightning',
        kind: 'upgrade',
        upgradeId: 'chain_lightning',
        title: 'Descarga en Cadena',
        tag: 'RAYO',
        levelLabel: 'T1 · Tormenta',
        description: 'Disparos encadenan rayos.',
        accent: 'sage'
      }
    ];
    presenter.stepOnceForTesting(0);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const findBtn = (text: string) =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text));

    // Assert 1: el panel visual tipo 20 Minutes Till Dawn ya se muestra debajo SIN cambiar pestañas
    expect(el.querySelector('app-level-up-branch-preview')).not.toBeNull();
    expect(el.textContent).toContain('CAMINO DE BALÍSTICA');
    expect(el.textContent).toContain('1/4');
    expect(el.textContent).toContain('ESTA CARTA');
    expect(el.textContent).toContain('Lluvia de Astillas');

    // Act 1: pasar el cursor por la segunda carta actualiza la vista previa en vivo
    findBtn('Descarga en Cadena')?.dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(el.textContent).toContain('CAMINO DE RAYO');

    // Act 2: abrir guía completa (13 ramas) desde TODAS
    findBtn('TODAS')?.click();
    fixture.detectChanges();

    // Assert 2: muestra BuildCodexPanel en la pestaña RAMAS con botones de regreso
    expect(el.querySelector('app-build-codex-panel')).not.toBeNull();
    expect(el.textContent).toContain('RAMAS Y COMBINACIONES');
    expect(el.textContent).toContain('BALÍSTICA');

    // Act 3: volver a las mejoras conserva exactamente las mismas cartas pendientes
    findBtn('VOLVER A MEJORAS')?.click();
    fixture.detectChanges();

    // Assert 3: vuelve al selector sin perder las cartas
    expect(el.querySelector('app-build-codex-panel')).toBeNull();
    expect(el.querySelector('app-level-up-branch-preview')).not.toBeNull();
    expect(el.textContent).toContain('Bala Fragmentada');
    expect(presenter.phase()).toBe('level_up');

    // Act 4: vista móvil (VER RAMA) abre hoja dedicada con botón ELEGIR
    const verBtn = el.querySelector('.up-ver-btn') as HTMLElement | null;
    verBtn?.click();
    fixture.detectChanges();
    expect(presenter.mobilePreviewOpen()).toBe(true);
    expect(el.textContent).toContain('ELEGIR: Bala Fragmentada');

    // Act 5: Escape cierra la hoja móvil sin abandonar level_up
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(presenter.mobilePreviewOpen()).toBe(false);
    expect(presenter.phase()).toBe('level_up');

    fixture.destroy();
  });

  it('pausa_AjustarVolumenSfxYMusica_ActualizaControlesYPorcentajesEnDom', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Act: abrir pausa y bajar volumen de SFX y Música
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    const sfxSlider = el.querySelector<HTMLInputElement>('input[aria-label="Volumen de efectos"]');
    const musicSlider = el.querySelector<HTMLInputElement>('input[aria-label="Volumen de música"]');
    expect(sfxSlider).not.toBeNull();
    expect(musicSlider).not.toBeNull();

    sfxSlider!.value = '25';
    sfxSlider!.dispatchEvent(new Event('input'));
    musicSlider!.value = '40';
    musicSlider!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Assert
    expect(fixture.componentInstance.presenter.sfxVolumePercent()).toBe(25);
    expect(fixture.componentInstance.presenter.musicVolumePercent()).toBe(40);
    expect(el.textContent).toContain('25%');
    expect(el.textContent).toContain('40%');

    fixture.destroy();
  });

  it('simulacroFlujoPausa_RecorreTodosLosSubmenusYReanuda_MantieneEstadoSinErrores', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const findBtn = (text: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
        b.textContent?.includes(text)
      );

    // Act 1: abrir Pausa
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.phase()).toBe('paused');
    expect(fixture.componentInstance.presenter.pauseSubView()).toBe('menu');

    // Act 2: Mi Build y Ramas -> volver a Pausa
    findBtn('MI BUILD Y RAMAS')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-build-codex-panel')).not.toBeNull();
    findBtn('← PAUSA')?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.pauseSubView()).toBe('menu');

    // Act 3: Controles Táctiles -> volver a Pausa
    findBtn('CONTROLES TÁCTILES')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('CONFIGURACIÓN MÓVIL');
    findBtn('← VOLVER A PAUSA')?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.pauseSubView()).toBe('menu');

    // Act 4: Controles Mando -> volver a Pausa
    findBtn('CONTROLES MANDO')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-gamepad-mapping-panel')).not.toBeNull();
    findBtn('← VOLVER A PAUSA')?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.pauseSubView()).toBe('menu');

    // Act 5: Notas de Parche -> cerrar -> Reanudar
    findBtn('NOTAS DE PARCHE')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-patch-notes-modal')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('.patch-close-btn')?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.presenter.pauseSubView()).toBe('menu');

    findBtn('REANUDAR')?.click();
    fixture.detectChanges();

    // Assert
    expect(fixture.componentInstance.presenter.phase()).toBe('playing');
    fixture.destroy();
  });

  it('GamePage_EditorDeControlesRestartYGoHome_EjecutaArrastreYAccionesDeNavegacion', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamePage);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const moveSpy = vi.spyOn(component.presenter, 'moveCustomControlFromClientPoint');
    const restartSpy = vi.spyOn(component.presenter, 'restart');
    fixture.detectChanges();

    const fakeEvent = {
      pointerId: 1,
      clientX: 120,
      clientY: 260,
      currentTarget: document.createElement('button'),
      preventDefault: vi.fn(),
      stopPropagation: vi.fn()
    } as unknown as PointerEvent;

    // Act 1: arrastrar control personalizado y moverlo (y sin target activo no dispara movimiento)
    component.onEditorPointerMove(fakeEvent);
    expect(moveSpy).not.toHaveBeenCalled();

    component.startDraggingControl('moveStick', fakeEvent);
    component.onEditorPointerMove(fakeEvent);
    component.stopDraggingControl();

    // Act 2: reiniciar y volver al inicio
    component.restart();
    component.goHome();

    // Assert
    expect(moveSpy).toHaveBeenCalledTimes(2);
    expect(component.draggingTarget()).toBeNull();
    expect(restartSpy).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/']);
    fixture.destroy();
  });
});
