import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ChiptuneSoundService } from '../audio/chiptune-sound.service';
import { GamePresenter, MODAL_INPUT_GUARD_MS } from './game.presenter';

describe('GamePresenter', () => {
  let presenter: GamePresenter;
  let soundService: ChiptuneSoundService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [GamePresenter, ChiptuneSoundService]
    });
    presenter = TestBed.inject(GamePresenter);
    soundService = TestBed.inject(ChiptuneSoundService);
  });

  afterEach(() => {
    presenter.stop();
    vi.restoreAllMocks();
  });

  it('startYControlesMouse_DisparaYRecargaConTeclaR', () => {
    // Arrange
    const fakeCanvas = { width: 960, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act: apunta, dispara y solicita recarga manual con R
    presenter.handleMouseMove(700, 300);
    presenter.handleMouseDown(0);
    presenter.stepOnceForTesting(0.02);
    presenter.handleMouseUp(0);
    const ammoAfterShot = presenter.ammo();

    presenter.handleKeyDown('r');
    presenter.stepOnceForTesting(0.02);

    // Assert
    expect(ammoAfterShot).toBe(5);
    expect(presenter.isReloading()).toBe(true);
    expect(presenter.formattedCountdown()).toBe('20:00');
    expect(presenter.heartIcons()).toEqual([true, true, true, true]);
  });

  it('handleKeyDown_TeclasFyEscapeYBlur_ControlanAutofirePausaYLimpieza', () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'shotgun');

    // Act
    presenter.handleKeyDown('f');
    const autoOn = presenter.autoFire();
    presenter.handleKeyDown('w');
    presenter.handleKeyUp('w');
    presenter.handleBlur();
    presenter.handleKeyDown('Escape');
    const pausedPhase = presenter.phase();
    presenter.togglePause();

    // Assert
    expect(autoOn).toBe(true);
    expect(pausedPhase).toBe('paused');
    expect(presenter.phase()).toBe('playing');
    expect(presenter.weaponName()).toBe('Escopeta Ceniza');
  });

  it('toggleMuteYRestart_ActualizaAudioYReiniciaEstado', () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'smg');
    presenter.toggleMute();

    // Act
    presenter.restart('crossbow');

    // Assert
    expect(soundService.muted()).toBe(true);
    expect(presenter.weaponName()).toBe('Ballesta del Vacío');
    expect(presenter.maxAmmo()).toBe(2);
  });

  it('handleKeyDown_EnLevelUpYChest_BloqueaMisclickDurante400msYPermiteElegirDespues', () => {
    // Arrange: reloj determinista (sin setTimeout)
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');
    const engine = (presenter as unknown as { engine: { getState: () => { phase: string; pendingUpgrades: unknown[]; lastChestReward: unknown } } }).engine;
    const state = engine.getState();

    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:chain_lightning',
        kind: 'upgrade',
        upgradeId: 'chain_lightning',
        title: 'Rayo en Cadena',
        tag: 'RAYO',
        levelLabel: 'T1 · RAYO',
        description: '',
        accent: 'cream'
      }
    ];
    presenter.stepOnceForTesting(0);

    // Act 1: intento accidental a los +150ms debe bloquearse (OPEN-01)
    nowMs += 150;
    const rerollsBefore = presenter.rerollsLeft();
    presenter.handleKeyDown('1');
    presenter.handleKeyDown('r');
    expect(presenter.phase()).toBe('level_up');
    expect(presenter.modalInputLocked()).toBe(true);
    expect(presenter.rerollsLeft()).toBe(rerollsBefore);

    // Act 2: tras pasar 400ms se desbloquea reroll y selección
    nowMs += MODAL_INPUT_GUARD_MS;
    presenter.handleKeyDown('r');
    expect(presenter.rerollsLeft()).toBe(rerollsBefore - 1);

    presenter.handleKeyDown('1');
    const activeCount = presenter.activeUpgrades().length;

    // Act 3: mismo periodo de gracia en modal Chest
    state.phase = 'chest';
    state.lastChestReward = { title: 'TOMO', subtitle: 'Desc', highlight: 'RAYO', goldBonus: 40 };
    presenter.stepOnceForTesting(0);
    nowMs += 100;
    presenter.handleKeyDown('Enter');
    expect(presenter.phase()).toBe('chest');

    nowMs += MODAL_INPUT_GUARD_MS;
    presenter.handleKeyDown('Enter');

    // Assert
    expect(activeCount).toBe(1);
    expect(presenter.phase()).toBe('playing');
    expect(presenter.lastChestReward()).toBeNull();
  });

  it('chooseUpgrade_TeclaPresionadaAntesODuranteLevelUp_MueveAlInstanteSinAtascarse', () => {
    // Arrange: regresión de OPEN-02 (teclas presionadas durante level_up antes se descartaban)
    let nowMs = 2000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');
    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingUpgrades: unknown[]; player: { x: number } } };
    }).engine;

    const state = engine.getState();
    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:swift_steps',
        kind: 'upgrade',
        upgradeId: 'swift_steps',
        title: 'Pasos de Sombra',
        tag: 'VEL+',
        levelLabel: 'T1 · SUPERVIVENCIA',
        description: '',
        accent: 'sage'
      }
    ];
    presenter.stepOnceForTesting(0);

    // Act: presionar D + ArrowRight DURANTE el modal level_up, soltar ArrowRight manteniendo KeyD
    presenter.handleKeyDown('d', 'KeyD');
    presenter.handleKeyDown('ArrowRight', 'ArrowRight');
    presenter.handleKeyUp('ArrowRight', 'ArrowRight');

    nowMs += MODAL_INPUT_GUARD_MS + 10;
    presenter.chooseUpgrade('upgrade:swift_steps');
    presenter.stepOnceForTesting(0.05);

    // Assert: el héroe avanza inmediatamente hacia +X porque KeyD sigue físicamente presionada
    expect(engine.getState().player.x).toBeGreaterThan(0);
  });

  it('handleTouchStartYRequestReload_ActivaModoTactilAutoFireYRecarga', () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act: toca mitad izquierda (mueve) y dispara con autoFire activado automáticamente
    presenter.handleTouchStart(1, 140, 300);
    presenter.handleTouchMove(1, 195, 300);
    presenter.stepOnceForTesting(0.03);
    const ammoAfterTouchShot = presenter.ammo();

    presenter.requestReload();
    presenter.stepOnceForTesting(0.02);
    presenter.handleTouchEnd(1);

    // Assert
    expect(presenter.isTouchMode()).toBe(true);
    expect(presenter.autoFire()).toBe(true);
    expect(ammoAfterTouchShot).toBe(5);
    expect(presenter.isReloading()).toBe(true);
  });

  it('toggleOrientation_AlAlternar_ActualizaEstadoDeOrientacionSinRomperJuego', async () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act
    await presenter.toggleOrientation();

    // Assert
    expect(['landscape', 'portrait']).toContain(presenter.orientationMode());
  });

  it('configuracionTactil_CambiarModoInvertirYPersonalizar_ActualizaSettings', () => {
    // Arrange
    localStorage.clear();
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act
    presenter.setTouchMode('fixed');
    presenter.toggleSwapTouchSides();
    presenter.openPauseSubView('layout_editor');
    presenter.moveCustomControlFromClientPoint('moveStick', 240, 420);

    // Assert
    expect(presenter.touchSettings().mode).toBe('custom');
    expect(presenter.touchSettings().swapped).toBe(true);
    expect(presenter.pauseSubView()).toBe('layout_editor');

    presenter.resetCurrentOrientationLayout();
    localStorage.clear();
  });

  it('stepFrameForTesting_ADiezFpsYCientoVeinteFpsYPausa_MantieneRelojEnTiempoRealExacto', () => {
    // Arrange: regresión de FIXED-12 (antes <20 FPS descartaba tiempo real y mezclaba performance.now con rAF)
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act 1: 10 FPS durante 1.000s real (10 frames de 100ms; antes se truncaba a 0.50s!)
    let t = 1000;
    presenter.stepFrameForTesting(t);
    for (let i = 0; i < 10; i++) {
      t += 100;
      presenter.stepFrameForTesting(t);
    }
    const remainingAfterLowFps = presenter.remainingSeconds();
    const countdownAfter1s = presenter.formattedCountdown();
    const measuredLowFps = presenter.fps();

    // Act 2: 120 FPS durante 1.000s real (120 frames de 8.333ms)
    for (let i = 0; i < 120; i++) {
      t += 1000 / 120;
      presenter.stepFrameForTesting(t);
    }
    const remainingAfterHighFps = presenter.remainingSeconds();
    const measuredHighFps = presenter.fps();

    // Act 3: pausa de 5 segundos reales no debe descontar tiempo del reloj
    presenter.togglePause();
    t += 5000;
    presenter.stepFrameForTesting(t);
    presenter.togglePause();
    presenter.stepFrameForTesting(t + 16);
    const remainingRightAfterResume = presenter.remainingSeconds();

    // Act 4: cambio de pestaña de 10s se acota a MAX_FRAME_DELTA_SECONDS (0.25s) sin teletransporte
    const engine = (presenter as unknown as {
      engine: { getState: () => { elapsedSeconds: number; remainingSeconds: number } };
    }).engine;
    const elapsedBeforeTabSwitch = engine.getState().elapsedSeconds;
    presenter.stepFrameForTesting(t + 10_016);
    const elapsedDeltaTabSwitch = engine.getState().elapsedSeconds - elapsedBeforeTabSwitch;

    // Assert
    expect(remainingAfterLowFps).toBeCloseTo(1199, 1);
    expect(countdownAfter1s).toBe('19:59');
    expect(measuredLowFps).toBe(10);
    expect(remainingAfterHighFps).toBeCloseTo(1198, 1);
    expect(measuredHighFps).toBeGreaterThanOrEqual(115);
    expect(remainingRightAfterResume).toBeCloseTo(remainingAfterHighFps, 2);
    expect(elapsedDeltaTabSwitch).toBeLessThanOrEqual(0.26);
    expect(elapsedDeltaTabSwitch).toBeGreaterThanOrEqual(0.24);
  });

  it('chooseUpgrade_TrasPausaEnLevelUpYDisparoContinuo_NoReconstruyeCodiceNiDesplomaFps', () => {
    // Arrange: regresión de FIXED-13 (baja de FPS tras elegir mejora)
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'smg');

    // Correr 30 frames a 60 FPS antes del Level-Up
    for (let i = 0; i <= 30; i++) {
      presenter.stepFrameForTesting(nowMs);
      nowMs += 1000 / 60;
    }

    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingUpgrades: unknown[] } };
    }).engine;
    const state = engine.getState();
    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:chain_lightning',
        kind: 'upgrade',
        upgradeId: 'chain_lightning',
        title: 'Rayo en Cadena',
        tag: 'RAYO',
        levelLabel: 'T1 · RAYO',
        description: '',
        accent: 'cream'
      }
    ];
    presenter.stepOnceForTesting(0);

    // Simular 4 segundos eligiendo mejora (antes dividía 30 frames entre 4500ms -> 7 FPS!)
    nowMs += 4000;
    presenter.stepFrameForTesting(nowMs);
    presenter.chooseUpgrade('upgrade:chain_lightning');

    const chipsRef = presenter.activeUpgrades();
    const treesRef = presenter.branchTrees();
    const guideRef = presenter.synergyGuide();
    const ownedRef = presenter.ownedUpgradesDetail();

    // Act: disparar continuamente durante 1 segundo a 60 FPS (ammo/tiempo cambian muchas veces)
    presenter.handleMouseDown(0);
    for (let i = 0; i <= 60; i++) {
      presenter.stepFrameForTesting(nowMs);
      nowMs += 1000 / 60;
    }
    presenter.handleMouseUp(0);

    // Assert: las referencias del códice/chips NO se reconstruyeron durante combate y los FPS siguen ~60
    expect(presenter.activeUpgrades()).toBe(chipsRef);
    expect(presenter.branchTrees()).toBe(treesRef);
    expect(presenter.synergyGuide()).toBe(guideRef);
    expect(presenter.ownedUpgradesDetail()).toBe(ownedRef);
    expect(presenter.fps()).toBeGreaterThanOrEqual(55);
  });

  it('handleKeyDown_EnModalChestConTresOpciones_Respeta400msYEligeConTecla1ActualizandoCodice', () => {
    // Arrange
    let nowMs = 3000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingChestOptions: unknown[] } };
    }).engine;
    const state = engine.getState();
    state.phase = 'chest';
    state.pendingChestOptions = [
      {
        id: 'tome:strategist_tome',
        tomeId: 'strategist_tome',
        category: 'tactical',
        categoryLabel: 'TOMO TÁCTICO',
        title: 'Tomo del Estratega',
        tag: 'CTRL+',
        upside: '+4 Rerolls',
        description: 'Control del azar',
        accent: 'sage',
        goldBonus: 50
      }
    ];
    presenter.stepOnceForTesting(0);

    // Act 1: antes de 400ms se bloquea tecla 1
    nowMs += 150;
    presenter.handleKeyDown('1');
    expect(presenter.phase()).toBe('chest');

    // Act 2: tras 400ms tecla 1 elige el Tomo y actualiza ownedBossTomes + rerolls
    nowMs += MODAL_INPUT_GUARD_MS;
    presenter.handleKeyDown('1');

    // Assert
    expect(presenter.phase()).toBe('playing');
    expect(presenter.ownedBossTomes().length).toBe(1);
    expect(presenter.ownedBossTomes()[0].id).toBe('strategist_tome');
    expect(presenter.rerollsLeft()).toBe(8);
  });

  it('handleKeyDownYKeyUp_DesfaseCodeRepeatYMeta_NuncaDejaTeclasTrabadasNiGastaRerolls', () => {
    // Arrange: regresión de FIXED-15 (teclas trabadas por desfase key/code, repeat del SO y Meta)
    let nowMs = 5000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    const engine = (presenter as unknown as {
      engine: {
        getState: () => {
          phase: string;
          pendingUpgrades: unknown[];
          player: { x: number; vx: number };
        };
      };
    }).engine;

    // Act 1: presionar con code 'KeyD' y soltar con 'D' sin code (ej. Shift/CapsLock) NO deja 'keyd' trabada
    presenter.handleKeyDown('d', 'KeyD');
    presenter.handleKeyUp('D');
    presenter.stepOnceForTesting(0.05);
    expect(engine.getState().player.x).toBe(0);

    // Act 2: tecla Meta limpia direcciones retenidas (evita caminata infinita si SO roba keyup)
    presenter.handleKeyDown('w', 'KeyW');
    presenter.handleKeyDown('Meta', 'MetaLeft');
    presenter.stepOnceForTesting(0.05);
    expect(engine.getState().player.vx).toBe(0);

    // Act 3: en level_up, auto-repeat (repeat=true) en 'r' y '1' NO gasta rerolls ni elige carta;
    // pero Shift+1 ('!' con code 'Digit1', repeat=false) sí selecciona tras 400ms
    const state = engine.getState();
    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:heavy_caliber',
        kind: 'upgrade',
        upgradeId: 'heavy_caliber',
        title: 'Calibre Pesado',
        tag: 'DMG+',
        levelLabel: 'T1',
        description: '',
        accent: 'crimson'
      }
    ];
    presenter.stepOnceForTesting(0);
    nowMs += MODAL_INPUT_GUARD_MS + 50;

    const rerollsBefore = presenter.rerollsLeft();
    presenter.handleKeyDown('r', 'KeyR', true);
    presenter.handleKeyDown('1', 'Digit1', true);
    expect(presenter.rerollsLeft()).toBe(rerollsBefore);
    expect(presenter.phase()).toBe('level_up');

    presenter.handleKeyDown('!', 'Digit1', false);

    // Assert
    expect(presenter.phase()).toBe('playing');
    expect(presenter.activeUpgrades().length).toBe(1);
  });

  it('modalLevelUp_PunteroYTouchAlAparecerYReanudar_LimpiaAlEntrarYSincronizaMouseButtons', () => {
    // Arrange: regresión de FIXED-15 (touch trabado al abrir modal y click mantenido tras elegir con teclado)
    let nowMs = 8000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingUpgrades: unknown[] } };
    }).engine;

    // Act 1: entrar a level_up ignora nuevos mousedown/touchstart mientras el modal está abierto
    const state = engine.getState();
    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:quick_hands',
        kind: 'upgrade',
        upgradeId: 'quick_hands',
        title: 'Manos Rápidas',
        tag: 'REC-',
        levelLabel: 'T1',
        description: '',
        accent: 'cream'
      }
    ];
    presenter.stepOnceForTesting(0);
    presenter.handleMouseDown(0);

    // Act 2: elegir carta con teclado [1] y mover mouse manteniendo botón izquierdo (buttons = 1)
    nowMs += MODAL_INPUT_GUARD_MS + 20;
    presenter.handleKeyDown('1', 'Digit1', false);
    presenter.handleMouseMove(700, 300, 1);
    presenter.stepOnceForTesting(0.02);

    // Assert: volvió a disparar inmediatamente sin necesidad de soltar y volver a hacer click
    expect(presenter.phase()).toBe('playing');
    expect(presenter.ammo()).toBe(5);
  });

  it('handleKeyDown_EscapeEnSubvistasDePausa_RetrocedeJerarquicamenteAntesDeReanudar', () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act & Assert: playing -> paused(menu) -> layout_editor -> Escape -> controls -> Escape -> menu -> Escape -> playing
    presenter.handleKeyDown('Escape');
    expect(presenter.phase()).toBe('paused');
    expect(presenter.pauseSubView()).toBe('menu');

    presenter.openPauseSubView('layout_editor');
    presenter.handleKeyDown('Escape');
    expect(presenter.phase()).toBe('paused');
    expect(presenter.pauseSubView()).toBe('controls');

    presenter.handleKeyDown('Escape');
    expect(presenter.phase()).toBe('paused');
    expect(presenter.pauseSubView()).toBe('menu');

    presenter.openPauseSubView('patch_notes');
    presenter.handleKeyDown('Escape');
    expect(presenter.phase()).toBe('paused');
    expect(presenter.pauseSubView()).toBe('menu');

    presenter.handleKeyDown('Escape');
    expect(presenter.phase()).toBe('playing');
  });

  it('stepFrameForTesting_ConJitterVsync60HzYCambioARendimiento30Fps_MideFpsRealesSinSaltarFrames', () => {
    // Arrange: regresión de FIXED-16 (ticks de 16.3ms < 16.67ms antes salteaban frames en 60Hz y el FPS tardaba 1s)
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');

    // Act 1: 64 frames con jitter típico de VSync Windows 60Hz (16.3ms por frame ~1.04s)
    let t = 2000;
    presenter.stepFrameForTesting(t);
    for (let i = 0; i < 64; i++) {
      t += 16.3;
      presenter.stepFrameForTesting(t);
    }
    const fpsAt60HzJitter = presenter.fps();
    const remainingAfterJitter = presenter.remainingSeconds();

    // Act 2: caída real a 30 FPS durante 1.0s (30 frames de 33.33ms) debe reflejarse rápido en el marcador
    for (let i = 0; i < 30; i++) {
      t += 1000 / 30;
      presenter.stepFrameForTesting(t);
    }
    const fpsAt30 = presenter.fps();

    // Assert: sin saltos ni caídas falsas a 60Hz y medición fiel a 30 FPS en ventana de 500ms
    expect(fpsAt60HzJitter).toBeGreaterThanOrEqual(58);
    expect(fpsAt60HzJitter).toBeLessThanOrEqual(63);
    expect(remainingAfterJitter).toBeLessThan(1199.1);
    expect(fpsAt30).toBeGreaterThanOrEqual(28);
    expect(fpsAt30).toBeLessThanOrEqual(32);
  });

  it('startYStop_BloqueaScrollYTouchMoveEnCombateYPermiteScrollEnModales', () => {
    // Arrange: regresión de FIXED-17 (pantalla móvil moviéndose/scrolleando al caminar o apuntar)
    const fakeCanvas = document.createElement('canvas');
    fakeCanvas.width = 800;
    fakeCanvas.height = 600;
    vi.spyOn(fakeCanvas, 'getContext').mockReturnValue(null);

    // Act 1: iniciar partida bloquea scroll global y previene touchmove en combate activo
    presenter.start(fakeCanvas, 'revolver');
    const playingTouchMove = new Event('touchmove', { cancelable: true });
    document.dispatchEvent(playingTouchMove);

    // Act 2: en Pausa / Códice el scroll táctil del documento vuelve a estar permitido
    presenter.togglePause();
    const pausedTouchMove = new Event('touchmove', { cancelable: true });
    document.dispatchEvent(pausedTouchMove);

    // Assert 1 & 2
    expect(document.documentElement.classList.contains('dawn-arena-lock')).toBe(true);
    expect(document.body.classList.contains('dawn-arena-lock')).toBe(true);
    expect(playingTouchMove.defaultPrevented).toBe(true);
    expect(pausedTouchMove.defaultPrevented).toBe(false);

    // Act 3: al salir de la arena libera el bloqueo de scroll para Home
    presenter.stop();
    expect(document.documentElement.classList.contains('dawn-arena-lock')).toBe(false);
    expect(document.body.classList.contains('dawn-arena-lock')).toBe(false);
  });

  it('visibleHudUpgrades_EnModoTactilYEscritorioConMuchasMejoras_LimitaVisiblesYMuestraDesborde', () => {
    // Arrange: regresión de FIXED-18 (barra izquierda llena de mejoras bloqueando el joystick táctil)
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');
    const engine = (presenter as unknown as {
      engine: { getState: () => { player: { upgrades: Record<string, number> } } };
    }).engine;
    engine.getState().player.upgrades = {
      heavy_caliber: 1,
      splinter: 1,
      double_shot: 1,
      quick_hands: 1,
      chain_lightning: 1,
      crimson_flame: 1,
      night_frost: 1,
      ghost_summon: 1,
      swift_steps: 1,
      crystal_edge: 1
    };
    presenter.stepOnceForTesting(0.01);

    // Assert 1: en escritorio limita a 7 íconos + "+3" (total 8 ranuras)
    expect(presenter.activeUpgrades().length).toBe(10);
    expect(presenter.visibleHudUpgrades().length).toBe(7);
    expect(presenter.overflowHudUpgradesCount()).toBe(3);

    // Act 2: activar modo táctil (móvil) -> 1 sola fila compacta de máx. 2 íconos recientes + "+8"
    presenter.handleTouchStart(1, 120, 400);

    // Assert 2: nunca supera 3 ranuras horizontales en móvil sin importar cuántas mejoras se acumulen
    expect(presenter.isTouchMode()).toBe(true);
    expect(presenter.visibleHudUpgrades().length).toBe(2);
    expect(presenter.overflowHudUpgradesCount()).toBe(8);
    expect(presenter.visibleHudUpgrades().map((c) => c.id)).toEqual(['swift_steps', 'crystal_edge']);
  });

  it('reloadYContextMenuConTecladoYRaton_MientrasSeMantieneWASD_NuncaFrenaAlPersonaje', () => {
    // Arrange: regresión de FIXED-19 (personaje quieto al recargar o hacer clic derecho con teclado y ratón)
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    presenter.start(canvas, 'revolver');

    const engine = (presenter as unknown as {
      engine: { getState: () => { player: { x: number; ammo: number; isReloading: boolean } } };
    }).engine;

    // Act 1: caminar a la derecha con D, disparar 1 bala y presionar R + clic derecho (contextmenu)
    presenter.handleKeyDown('d', 'KeyD');
    presenter.handleMouseDown(0);
    presenter.stepOnceForTesting(0.04);
    presenter.handleMouseUp(0);
    const xBeforeReload = engine.getState().player.x;

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', code: 'KeyR', cancelable: true }));
    const ctxEvt = new MouseEvent('contextmenu', { cancelable: true });
    window.dispatchEvent(ctxEvt);

    presenter.stepOnceForTesting(0.05);
    presenter.stepOnceForTesting(0.05);

    // Assert: contextmenu prevenido sin borrar WASD; el héroe sigue recargando y avanzando hacia +X
    expect(ctxEvt.defaultPrevented).toBe(true);
    expect(engine.getState().player.isReloading).toBe(true);
    expect(engine.getState().player.x).toBeGreaterThan(xBeforeReload + 8);
  });

  it('levelUpCodex_BloqueaAtajosYCierraConEscapeSinPerderOpciones', () => {
    // Arrange
    let nowMs = 2000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 600;
    presenter.start(canvas, 'revolver');

    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingUpgrades: unknown[] } };
    }).engine;
    const state = engine.getState();
    state.phase = 'level_up';
    state.pendingUpgrades = [
      {
        id: 'upgrade:heavy_caliber',
        kind: 'upgrade',
        upgradeId: 'heavy_caliber',
        title: 'Calibre Pesado',
        tag: 'DMG+',
        levelLabel: 'T1 · Balística',
        description: '+daño por disparo',
        accent: 'cream'
      }
    ];
    presenter.stepOnceForTesting(0);
    nowMs += MODAL_INPUT_GUARD_MS + 50;

    // Act 1: abrir codex durante level_up e intentar elegir [1] o reroll [r]
    presenter.openLevelUpCodex();
    presenter.handleKeyDown('1', 'Digit1');
    presenter.handleKeyDown('r', 'KeyR');

    // Assert 1: sigue en level_up con codex abierto y sin gastar rerolls ni elegir carta
    expect(presenter.levelUpCodexOpen()).toBe(true);
    expect(presenter.phase()).toBe('level_up');
    expect(presenter.rerollsLeft()).toBe(4);
    expect(presenter.pendingUpgrades().length).toBe(1);

    // Act 2: Escape cierra el codex y vuelve a las cartas (no pausa)
    presenter.handleKeyDown('Escape', 'Escape');

    // Assert 2
    expect(presenter.levelUpCodexOpen()).toBe(false);
    expect(presenter.phase()).toBe('level_up');
    expect(presenter.levelUpCardInsights()['heavy_caliber']?.branchProgressLabel).toBe('0/4');
  });

  it('pollGamepadForTesting_ConMandoConectado_MueveApuntaDisparaPausaYNavegaLevelUp', () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');
    const makeButtons = (pressed: number[], values: Record<number, number> = {}) =>
      Array.from({ length: 16 }, (_, idx) => ({
        pressed: pressed.includes(idx),
        value: values[idx] ?? (pressed.includes(idx) ? 1 : 0)
      }));

    // Act 1: mover stick izquierdo derecha + apuntar abajo + disparar con stick derecho
    presenter.pollGamepadForTesting([
      {
        connected: true,
        index: 0,
        id: 'Xbox Wireless Controller (STANDARD)',
        axes: [1, 0, 0, 0.9],
        buttons: makeButtons([])
      }
    ]);
    presenter.stepOnceForTesting(0.05);

    // Assert 1: activa modo mando, mueve hacia +X, apunta hacia +Y y dispara
    expect(presenter.gamepadConnected()).toBe(true);
    expect(presenter.isGamepadMode()).toBe(true);
    const engineState = (presenter as unknown as {
      engine: {
        getState: () => {
          phase: string;
          player: { x: number; aimAngle: number; ammo: number };
          pendingUpgrades: unknown[];
        };
      };
    }).engine.getState();
    expect(engineState.player.x).toBeGreaterThan(2);
    expect(engineState.player.aimAngle).toBeCloseTo(Math.PI / 2, 2);
    expect(engineState.player.ammo).toBeLessThan(6);

    // Act 2: mover mouse vuelve a modo PC
    presenter.handleMouseMove(500, 300);
    expect(presenter.isGamepadMode()).toBe(false);

    // Act 3: botón Start pausa y botón B reanuda
    presenter.pollGamepadForTesting([
      {
        connected: true,
        index: 0,
        id: 'Xbox Wireless Controller (STANDARD)',
        axes: [0, 0, 0, 0],
        buttons: makeButtons([9])
      }
    ]);
    expect(presenter.phase()).toBe('paused');
    presenter.pollGamepadForTesting([
      {
        connected: true,
        index: 0,
        id: 'Xbox Wireless Controller (STANDARD)',
        axes: [0, 0, 0, 0],
        buttons: makeButtons([1])
      }
    ]);
    expect(presenter.phase()).toBe('playing');

    // Act 4: en Level-Up, D-Pad derecha cambia carta inspeccionada y A confirma
    const origNow = performance.now;
    let nowMs = 50000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    engineState.phase = 'level_up';
    engineState.pendingUpgrades = [
      {
        id: 'opt_1',
        kind: 'upgrade',
        upgradeId: 'heavy_caliber',
        title: 'Calibre Pesado',
        tag: 'DMG+',
        levelLabel: 'T1',
        description: '+daño',
        accent: 'cream'
      },
      {
        id: 'opt_2',
        kind: 'upgrade',
        upgradeId: 'quick_hands',
        title: 'Manos Rápidas',
        tag: 'REC-',
        levelLabel: 'T1',
        description: '-recarga',
        accent: 'sage'
      }
    ];
    presenter.stepOnceForTesting(0);
    nowMs += MODAL_INPUT_GUARD_MS + 50;

    presenter.pollGamepadForTesting([
      {
        connected: true,
        index: 0,
        id: 'Xbox Wireless Controller (STANDARD)',
        axes: [0, 0, 0, 0],
        buttons: makeButtons([15])
      }
    ]);
    expect(presenter.inspectedLevelUpUpgradeId()).toBe('quick_hands');

    presenter.pollGamepadForTesting([
      {
        connected: true,
        index: 0,
        id: 'Xbox Wireless Controller (STANDARD)',
        axes: [0, 0, 0, 0],
        buttons: makeButtons([0])
      }
    ]);
    expect(presenter.phase()).toBe('playing');
    expect(presenter.activeUpgrades().some((u) => u.id === 'quick_hands')).toBe(true);
    vi.spyOn(performance, 'now').mockImplementation(origNow);
  });
});
