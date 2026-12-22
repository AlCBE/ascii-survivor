import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import {
  DAWN_PALETTE,
  PrimaryWeaponId,
  TouchOverlayState,
  VirtualStickState
} from '../models/game.models';
import { aimGuideSpriteStore } from './aim-guide-sprite-store';
import {
  drawMobileAimIndicator,
  resolveAimAlignment,
  resolveMobileAimSpec
} from './mobile-aim-renderer';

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
  const stroke = vi.fn(() => {
    if (currentStroke) usedColors.add(currentStroke);
  });
  const drawImage = vi.fn();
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
    imageSmoothingEnabled: false,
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
    stroke,
    drawImage,
    setLineDash
  } as unknown as CanvasRenderingContext2D;

  return { ctx, usedColors, lineDashes, fill, stroke, drawImage, rotate, translate };
}

describe('mobile-aim-renderer (Láminas Demon / Angel Tribal + Hitbox Real)', () => {
  afterEach(() => {
    aimGuideSpriteStore.resetForTesting();
    vi.restoreAllMocks();
  });

  it('resolveAimAlignment_ArmasDemoniacasYPactosMalditos_AsignaDemonYElRestoAngel', () => {
    // Arrange
    const revolver = GameMother.crearPlayer({ weaponId: 'revolver' });
    const shotgun = GameMother.crearPlayer({ weaponId: 'shotgun' });
    const smgPure = GameMother.crearPlayer({ weaponId: 'smg' });
    const crossbowPure = GameMother.crearPlayer({ weaponId: 'crossbow' });
    const crossbowWithBossPact = GameMother.crearPlayer({
      weaponId: 'crossbow',
      bossTomes: ['pact_of_glass']
    });
    const smgWithDarkHeart = GameMother.crearPlayer({
      weaponId: 'smg',
      upgrades: { dark_heart: 1 }
    });
    const smgWithGlassHeart = GameMother.crearPlayer({
      weaponId: 'smg',
      upgrades: { glass_heart: 1 }
    });

    // Act & Assert
    expect(resolveAimAlignment(revolver)).toBe('demon');
    expect(resolveAimAlignment(shotgun)).toBe('demon');
    expect(resolveAimAlignment(smgPure)).toBe('angel');
    expect(resolveAimAlignment(crossbowPure)).toBe('angel');
    expect(resolveAimAlignment(crossbowWithBossPact)).toBe('demon');
    expect(resolveAimAlignment(smgWithDarkHeart)).toBe('demon');
    expect(resolveAimAlignment(smgWithGlassHeart)).toBe('demon');
  });

  it('resolveMobileAimSpec_PorArmaYEstado_EligeLaminaDemonOAngelExacta', () => {
    // Arrange
    const revNormal = GameMother.crearPlayer({ weaponId: 'revolver', empoweredMagShots: 0 });
    const revAce = GameMother.crearPlayer({ weaponId: 'revolver', empoweredMagShots: 4 });
    const shotgun = GameMother.crearPlayer({ weaponId: 'shotgun' });
    const smgSingle = GameMother.crearPlayer({ weaponId: 'smg' });
    const crossbowPure = GameMother.crearPlayer({ weaponId: 'crossbow' });
    const crossbowPact = GameMother.crearPlayer({
      weaponId: 'crossbow',
      bossTomes: ['pact_of_colossus']
    });

    // Act
    const sRev = resolveMobileAimSpec(revNormal, {}, true);
    const sRevAce = resolveMobileAimSpec(revAce, {}, true);
    const sShot = resolveMobileAimSpec(shotgun, { spreadRad: 0.42, projectilesPerShot: 5 }, true);
    const sSmgLane = resolveMobileAimSpec(smgSingle, { spreadRad: 0.16, projectilesPerShot: 1 }, true);
    const sSmgCone = resolveMobileAimSpec(smgSingle, { spreadRad: 0.26, projectilesPerShot: 2 }, true);
    const sXbowAngel = resolveMobileAimSpec(crossbowPure, {}, true);
    const sXbowDemon = resolveMobileAimSpec(crossbowPact, {}, true);

    // Assert
    expect(sRev.guideId).toBe('demon_lane');
    expect(sRevAce.guideId).toBe('demon_empowered');
    expect(sRevAce.strokeColor).toBe(DAWN_PALETTE.crimson);
    expect(sShot.guideId).toBe('demon_cone');
    expect(sShot.shape).toBe('cone');
    expect(sSmgLane.guideId).toBe('angel_lane');
    expect(sSmgCone.guideId).toBe('angel_cone');
    expect(sXbowAngel.guideId).toBe('angel_pierce');
    expect(sXbowDemon.guideId).toBe('demon_pierce');
  });

  it('resolveMobileAimSpec_HitboxRealDeBalaYCono_EscalaConSpreadYBulletRadius', () => {
    // Arrange
    const shotgun = GameMother.crearPlayer({ weaponId: 'shotgun' });
    const revolver = GameMother.crearPlayer({ weaponId: 'revolver' });

    // Act
    const narrowCone = resolveMobileAimSpec(shotgun, { spreadRad: 0.24, projectilesPerShot: 5 }, true);
    const wideCone = resolveMobileAimSpec(shotgun, { spreadRad: 0.64, projectilesPerShot: 7 }, true);
    const smallBullet = resolveMobileAimSpec(revolver, { bulletRadius: 5, spreadRad: 0.04 }, true);
    const giantBullet = resolveMobileAimSpec(revolver, { bulletRadius: 10, spreadRad: 0.04 }, true);

    // Assert: el puntero ensancha fielmente al subir spreadRad o bulletRadius
    expect(wideCone.hitboxHalfAngleRad).toBeGreaterThan(narrowCone.hitboxHalfAngleRad);
    expect(wideCone.scaleY).toBeGreaterThan(narrowCone.scaleY);
    expect(giantBullet.hitboxHalfWidth).toBe(10);
    expect(giantBullet.scaleY).toBeGreaterThan(smallBullet.scaleY);
  });

  it('resolveMobileAimSpec_ManualVsAutoAimYRecarga_MantieneOpacidadSutil', () => {
    // Arrange
    const player = GameMother.crearPlayer({ weaponId: 'smg' });
    const reloading = GameMother.crearPlayer({ weaponId: 'smg', isReloading: true });

    // Act
    const manual = resolveMobileAimSpec(player, {}, true);
    const auto = resolveMobileAimSpec(player, {}, false);
    const reloadManual = resolveMobileAimSpec(reloading, {}, true);
    const reloadAuto = resolveMobileAimSpec(reloading, {}, false);

    // Assert: sutileza garantizada (manual <= 0.60, auto <= 0.25, recarga en tono salvia)
    expect(manual.spriteAlpha).toBeLessThanOrEqual(0.6);
    expect(auto.spriteAlpha).toBeLessThan(manual.spriteAlpha);
    expect(auto.range).toBeLessThan(manual.range);
    expect(reloadManual.strokeColor).toBe(DAWN_PALETTE.sage);
    expect(reloadManual.spriteAlpha).toBeLessThan(manual.spriteAlpha);
    expect(reloadAuto.spriteAlpha).toBeLessThan(reloadManual.spriteAlpha);
  });

  it('drawMobileAimIndicator_CuandoNoEstaJugando_NoDibujaNadaEnCanvas', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver');
    const pausedState = { ...engine.getState(), phase: 'paused' as const };
    const { ctx, stroke, fill, drawImage } = createRecordedAimCtx();

    // Act
    drawMobileAimIndicator(
      ctx,
      pausedState,
      0,
      0,
      createTouchOverlay({ active: true, dx: 1, dy: 0 }),
      { spreadRad: 0.04 }
    );

    // Assert
    expect(stroke).not.toHaveBeenCalled();
    expect(fill).not.toHaveBeenCalled();
    expect(drawImage).not.toHaveBeenCalled();
  });

  it('drawMobileAimIndicator_AlArrastrarJoystickDerecho_UsaAnguloInstantaneoDelStick', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver');
    const state = engine.getState();
    state.player.aimAngle = 0;
    const { ctx, rotate } = createRecordedAimCtx();

    // Act
    drawMobileAimIndicator(ctx, state, 0, 0, createTouchOverlay({ active: true, dx: 0, dy: 1 }), {});

    // Assert
    expect(rotate).toHaveBeenCalledWith(Math.PI / 2);
  });

  it('drawMobileAimIndicator_ConAtlasTribalCargado_DibujaSpriteSutilYRestauraSmoothing', () => {
    // Arrange: simular atlas cargado en aimGuideSpriteStore
    const fakeOffCtx = {
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([0xf3, 0xd7, 0xbf, 255]) })),
      putImageData: vi.fn()
    };
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => fakeOffCtx
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });
    aimGuideSpriteStore.setSourceForTesting({} as CanvasImageSource);

    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver');
    const state = engine.getState();
    state.player.empoweredMagShots = 3;
    const { ctx, drawImage, usedColors } = createRecordedAimCtx();

    // Act
    drawMobileAimIndicator(
      ctx,
      state,
      0,
      0,
      createTouchOverlay({ active: true, dx: 1, dy: 0 }),
      { spreadRad: 0.04, bulletRadius: 5, projectilesPerShot: 1 }
    );

    // Assert: dibuja el sprite tribal + hitbox real y restaura imageSmoothingEnabled
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(ctx.imageSmoothingEnabled).toBe(false);
    for (const col of usedColors) {
      expect(isAllowedDawnColor(col)).toBe(true);
    }
  });

  it('drawMobileAimIndicator_SinAtlasEnModoFallback_RespetaPaletaYHitboxEnTodasLasArmas', () => {
    // Arrange
    aimGuideSpriteStore.setSourceForTesting(null);
    const weapons: PrimaryWeaponId[] = ['revolver', 'shotgun', 'crossbow', 'smg'];

    // Act & Assert
    for (const weaponId of weapons) {
      for (const isReloading of [false, true]) {
        const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), weaponId);
        const state = engine.getState();
        state.player.isReloading = isReloading;
        const { ctx, usedColors, stroke, lineDashes } = createRecordedAimCtx();

        drawMobileAimIndicator(
          ctx,
          state,
          -60,
          -40,
          createTouchOverlay({ active: true, dx: 0.8, dy: 0.6 })
        );

        expect(stroke).toHaveBeenCalled();
        for (const col of usedColors) {
          expect(isAllowedDawnColor(col)).toBe(true);
        }
        expect(lineDashes[lineDashes.length - 1]).toEqual([]);
      }
    }
  });
});
