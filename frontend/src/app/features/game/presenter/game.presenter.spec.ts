import { TestBed } from '@angular/core/testing';
import { ChiptuneSoundService } from '../audio/chiptune-sound.service';
import { GamePresenter } from './game.presenter';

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

  it('handleKeyDown_EnLevelUpYChest_EligeMejoraYCierraModal', () => {
    // Arrange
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

    // Act: probar reroll con tecla R y luego elegir opción 1
    const rerollsBefore = presenter.rerollsLeft();
    presenter.handleKeyDown('r');
    expect(presenter.rerollsLeft()).toBe(rerollsBefore - 1);

    presenter.handleKeyDown('1');
    const activeCount = presenter.activeUpgrades().length;

    state.phase = 'chest';
    state.lastChestReward = { title: 'TOMO', subtitle: 'Desc', highlight: 'RAYO', goldBonus: 40 };
    presenter.stepOnceForTesting(0);
    presenter.handleKeyDown('Enter');

    // Assert
    expect(activeCount).toBe(1);
    expect(presenter.phase()).toBe('playing');
    expect(presenter.lastChestReward()).toBeNull();
  });

  it('chooseUpgrade_ConTeclaMovimientoMantenida_NoFrenaAlJugadorYReanudaFluido', () => {
    // Arrange
    const fakeCanvas = { width: 800, height: 600, getContext: () => null } as unknown as HTMLCanvasElement;
    presenter.start(fakeCanvas, 'revolver');
    const engine = (presenter as unknown as {
      engine: { getState: () => { phase: string; pendingUpgrades: unknown[]; player: { x: number } } };
    }).engine;

    presenter.handleKeyDown('d');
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

    // Act
    presenter.chooseUpgrade('upgrade:swift_steps');
    presenter.stepOnceForTesting(0.05);

    // Assert: el héroe sigue avanzando hacia la derecha sin trabarse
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
});
