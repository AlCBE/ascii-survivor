import { describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import {
  DAWN_PALETTE,
  PrimaryWeaponId,
  TouchOverlayState,
  VirtualStickState
} from '../models/game.models';
import { drawMobileAimIndicator, resolveMobileAimSpec } from './mobile-aim-renderer';

const ALLOWED_HEX_COLORS = new Set<string>(Object.values(DAWN_PALETTE));

function isAllowedDawnColor(color: string): boolean {
  if (ALLOWED_HEX_COLORS.has(color)) return true;
  return (
    color.startsWith('rgba(243, 215, 191,') ||
    color.startsWith('rgba(242, 80, 110,') ||
    color.startsWith('rgba(87, 112, 93,')
  );
}

function createStick(overrides: Partial<VirtualStickState> = {}): VirtualStickState {
  return {
    active: false,
    originX: 100,
    originY: 400,
    currentX: 100,
    currentY: 400,
    dx: 0,
    dy: 0,
    maxRadius: 50,
    ...overrides
  };
}

function createTouchOverlay(aimOverrides: Partial<VirtualStickState> = {}): TouchOverlayState {
  return {
    moveStick: createStick(),
    aimStick: createStick(aimOverrides),
    alwaysVisible: false
  };
}

function createRecordedAimCtx() {
  const usedColors = new Set<string>();
  const lineDashes: number[][] = [];
  let currentFill = '';
  let currentStroke = '';

  const fill = vi.fn(() => {
    if (currentFill) usedColors.add(currentFill);
  });
  const fillRect = vi.fn(() => {
    if (currentFill) usedColors.add(currentFill);
  });
  const stroke = vi.fn(() => {
    if (currentStroke) usedColors.add(currentStroke);
  });
  const setLineDash = vi.fn((segments: number[]) => {
    lineDashes.push([...segments]);
  });
  const rotate = vi.fn();
  const translate = vi.fn();

  const ctx = {
    get fillStyle(): string {
      return currentFill;
    },
    set fillStyle(val: string) {
      currentFill = val;
    },
    get strokeStyle(): string {
      return currentStroke;
    },
    set strokeStyle(val: string) {
      currentStroke = val;
    },
    lineWidth: 1,
    globalAlpha: 1,
    save: vi.fn(),
    restore: vi.fn(),
    translate,
    rotate,
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill,
    fillRect,
    stroke,
    setLineDash
  } as unknown as CanvasRenderingContext2D;

  return { ctx, usedColors, lineDashes, fill, fillRect, stroke, rotate, translate };
}

describe('mobile-aim-renderer (Puntero estilo Brawl Stars)', () => {
  it('resolveMobileAimSpec_PorCadaArma_SeleccionaGeometriaYAlcanceAdecuados', () => {
    // Arrange & Act
    const shotgun = resolveMobileAimSpec('shotgun', 0.5, true, false, false);
    const smg = resolveMobileAimSpec('smg', 0.2, true, false, false);
    const crossbow = resolveMobileAimSpec('crossbow', undefined, true, false, false);
    const revolver = resolveMobileAimSpec('revolver', undefined, true, false, false);

    // Assert
    expect(shotgun.shape).toBe('cone');
    expect(shotgun.theme).toBe('tribal');
    expect(shotgun.halfAngleRad).toBeGreaterThan(smg.halfAngleRad);
    expect(smg.shape).toBe('cone');
    expect(smg.theme).toBe('divine');
    expect(crossbow.shape).toBe('pierce_lane');
    expect(crossbow.theme).toBe('eldritch');
    expect(crossbow.range).toBeGreaterThan(revolver.range);
    expect(revolver.shape).toBe('lane');
    expect(revolver.theme).toBe('demonic');
    expect(revolver.strokeColor).toBe(DAWN_PALETTE.cream);
    expect(revolver.shadowColor).toBe(DAWN_PALETTE.void);
  });

  it('resolveMobileAimSpec_EscopetaYSubfusilConSpreadExtremo_AcotaAnguloDelCono', () => {
    // Arrange & Act
    const tightShotgun = resolveMobileAimSpec('shotgun', 0.01, true, false, false);
    const wideShotgun = resolveMobileAimSpec('shotgun', 2.5, true, false, false);
    const tightSmg = resolveMobileAimSpec('smg', 0.01, true, false, false);
    const wideSmg = resolveMobileAimSpec('smg', 2.0, true, false, false);

    // Assert
    expect(tightShotgun.halfAngleRad).toBeCloseTo(0.22, 4);
    expect(wideShotgun.halfAngleRad).toBeCloseTo(0.68, 4);
    expect(tightSmg.halfAngleRad).toBeCloseTo(0.09, 4);
    expect(wideSmg.halfAngleRad).toBeCloseTo(0.45, 4);
  });

  it('resolveMobileAimSpec_ManualVsAutoAim_ReduceLongitudYOpacidadEnAutoAim', () => {
    // Arrange & Act
    const manual = resolveMobileAimSpec('revolver', 0.04, true, false, false);
    const auto = resolveMobileAimSpec('revolver', 0.04, false, false, false);

    // Assert
    expect(auto.range).toBeLessThan(manual.range);
    expect(auto.lineAlpha).toBeLessThan(manual.lineAlpha);
    expect(manual.isManual).toBe(true);
    expect(auto.isManual).toBe(false);
  });

  it('resolveMobileAimSpec_RevolverConAsBajoLaMangaYRecargando_CambiaColorSegunEstado', () => {
    // Arrange & Act
    const empoweredManual = resolveMobileAimSpec('revolver', 0.04, true, true, false);
    const empoweredAuto = resolveMobileAimSpec('revolver', 0.04, false, true, false);
    const empoweredShotgun = resolveMobileAimSpec('shotgun', 0.42, true, true, false);
    const reloadingManual = resolveMobileAimSpec('revolver', 0.04, true, true, true);
    const reloadingAuto = resolveMobileAimSpec('revolver', 0.04, false, false, true);

    // Assert
    expect(empoweredManual.strokeColor).toBe(DAWN_PALETTE.crimson);
    expect(empoweredAuto.strokeColor).toBe(DAWN_PALETTE.crimson);
    expect(empoweredAuto.lineAlpha).toBeLessThan(empoweredManual.lineAlpha);
    expect(empoweredShotgun.strokeColor).toBe(DAWN_PALETTE.cream);
    expect(reloadingManual.strokeColor).toBe(DAWN_PALETTE.sage);
    expect(reloadingAuto.strokeColor).toBe(DAWN_PALETTE.sage);
    expect(reloadingAuto.lineAlpha).toBeLessThan(reloadingManual.lineAlpha);
  });

  it('drawMobileAimIndicator_CuandoNoEstaJugando_NoDibujaNadaEnCanvas', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver');
    const pausedState = { ...engine.getState(), phase: 'paused' as const };
    const { ctx, stroke, fill, fillRect } = createRecordedAimCtx();

    // Act
    drawMobileAimIndicator(
      ctx,
      pausedState,
      0,
      0,
      createTouchOverlay({ active: true, dx: 1, dy: 0 }),
      0.04
    );

    // Assert
    expect(stroke).not.toHaveBeenCalled();
    expect(fill).not.toHaveBeenCalled();
    expect(fillRect).not.toHaveBeenCalled();
  });

  it('drawMobileAimIndicator_AlArrastrarJoystickDerecho_UsaAnguloInstantaneoDelStick', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver');
    const state = engine.getState();
    state.player.aimAngle = 0;
    const { ctx, rotate } = createRecordedAimCtx();
    const overlay = createTouchOverlay({ active: true, dx: 0, dy: 1 });

    // Act
    drawMobileAimIndicator(ctx, state, 0, 0, overlay, 0.04);

    // Assert: apunta instantáneamente hacia abajo (Math.PI / 2) sin esperar el próximo tick de simulación
    expect(rotate).toHaveBeenCalledWith(Math.PI / 2);
  });

  it('drawMobileAimIndicator_EnTodasLasArmasYModos_RespetaPaletaEstrictaDe5Colores', () => {
    // Arrange
    const weapons: PrimaryWeaponId[] = ['revolver', 'shotgun', 'crossbow', 'smg'];
    const scenarios = [
      { manual: true, reloading: false, empowered: false },
      { manual: false, reloading: false, empowered: false },
      { manual: true, reloading: true, empowered: false },
      { manual: true, reloading: false, empowered: true }
    ];

    // Act & Assert
    for (const weaponId of weapons) {
      for (const sc of scenarios) {
        const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), weaponId);
        const state = engine.getState();
        state.player.aimAngle = 0.6;
        state.player.isReloading = sc.reloading;
        state.player.empoweredMagShots = sc.empowered ? 4 : 0;
        const overlay = sc.manual
          ? createTouchOverlay({ active: true, dx: 0.8, dy: 0.6 })
          : createTouchOverlay({ active: false });

        const { ctx, usedColors, stroke, lineDashes } = createRecordedAimCtx();
        drawMobileAimIndicator(ctx, state, -100, -50, overlay, undefined);

        expect(stroke).toHaveBeenCalled();
        expect(usedColors.size).toBeGreaterThan(0);
        for (const col of usedColors) {
          expect(isAllowedDawnColor(col)).toBe(true);
        }
        // Restaura línea sólida antes de ctx.restore()
        expect(lineDashes[lineDashes.length - 1]).toEqual([]);
      }
    }
  });

  it('drawMobileAimIndicator_BallestaManualVsAutoAim_DibujaMasChevronsYRetículaEnManual', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'crossbow');
    const state = engine.getState();
    const manualRec = createRecordedAimCtx();
    const autoRec = createRecordedAimCtx();

    // Act
    drawMobileAimIndicator(
      manualRec.ctx,
      state,
      0,
      0,
      createTouchOverlay({ active: true, dx: 1, dy: 0 }),
      0.02
    );
    drawMobileAimIndicator(autoRec.ctx, state, 0, 0, undefined, 0.02);

    // Assert: manual dibuja 3 chevrons + retícula final (más strokes y fillRects que auto-aim sutil)
    expect(manualRec.stroke.mock.calls.length).toBeGreaterThan(autoRec.stroke.mock.calls.length);
    expect(manualRec.fillRect.mock.calls.length).toBeGreaterThan(autoRec.fillRect.mock.calls.length);
  });

  it('drawMobileAimIndicator_TodasLasTematicasManualVsAuto_DespliegaFiligranaCompletaSoloEnManual', () => {
    // Arrange
    const weapons: PrimaryWeaponId[] = ['revolver', 'shotgun', 'crossbow', 'smg'];

    // Act & Assert
    for (const weaponId of weapons) {
      const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), weaponId);
      const state = engine.getState();
      const manualRec = createRecordedAimCtx();
      const autoRec = createRecordedAimCtx();

      drawMobileAimIndicator(
        manualRec.ctx,
        state,
        0,
        0,
        createTouchOverlay({ active: true, dx: 1, dy: 0 }),
        undefined
      );
      drawMobileAimIndicator(
        autoRec.ctx,
        state,
        0,
        0,
        createTouchOverlay({ active: false }),
        undefined
      );

      expect(manualRec.stroke.mock.calls.length).toBeGreaterThan(autoRec.stroke.mock.calls.length * 2);
      expect(manualRec.fill.mock.calls.length).toBeGreaterThan(autoRec.fill.mock.calls.length);
    }
  });
});
