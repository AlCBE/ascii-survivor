import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameMother } from '../game.mother';
import {
  BulletState,
  DAWN_PALETTE,
  GravityVortexState,
  LightningArcState,
  ShockwaveState
} from '../models/game.models';
import {
  DEMON_VISAGE_GRID,
  MINI_DEMON_SIGIL_GRID,
  drawAceImpactFlareVfx,
  drawCosmicVortexVfx,
  drawDemonicRevolverAura,
  drawDivineLightningArcs,
  drawEmpoweredFlameBullet,
  drawFireHurricaneVfx,
  drawIgnitedRevolverEffects,
  drawPixelFlamePlume,
  drawVortexCollapseVfx,
  resetWeaponVfxCacheForTesting
} from './weapon-vfx-renderer';

const ALLOWED_HEX_COLORS = new Set<string>(Object.values(DAWN_PALETTE));

function isAllowedDawnFill(color: string): boolean {
  if (ALLOWED_HEX_COLORS.has(color)) return true;
  return (
    color.startsWith('rgba(37, 33, 48,') ||
    color.startsWith('rgba(242, 80, 110,') ||
    color.startsWith('rgba(243, 215, 191,')
  );
}

function createRecordedCtx() {
  const usedColors = new Set<string>();
  let currentFill = '';
  const fillRect = vi.fn(() => {
    if (currentFill) usedColors.add(currentFill);
  });
  const fill = vi.fn(() => {
    if (currentFill) usedColors.add(currentFill);
  });
  const drawImage = vi.fn();

  const ctx = {
    get fillStyle(): string {
      return currentFill;
    },
    set fillStyle(val: string) {
      currentFill = val;
    },
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill,
    fillRect,
    drawImage
  } as unknown as CanvasRenderingContext2D;

  return { ctx, usedColors, fillRect, drawImage };
}

describe('weapon-vfx-renderer', () => {
  afterEach(() => {
    resetWeaponVfxCacheForTesting();
    vi.restoreAllMocks();
  });

  it('GridsDemoniacos_DimensionesYCaracteres_CumplenEstandarPixelArt5Colores', () => {
    // Arrange
    const allowedChars = new Set(['.', 'V', 'S', 'G', 'C', 'R']);

    // Act & Assert: rostro 36x32 y micro-sigilo 11x9 con filas homogéneas y paleta estricta
    expect(DEMON_VISAGE_GRID.length).toBe(32);
    for (const row of DEMON_VISAGE_GRID) {
      expect(row.length).toBe(36);
      for (const ch of row) {
        expect(allowedChars.has(ch)).toBe(true);
      }
    }

    expect(MINI_DEMON_SIGIL_GRID.length).toBe(9);
    for (const row of MINI_DEMON_SIGIL_GRID) {
      expect(row.length).toBe(11);
      for (const ch of row) {
        expect(allowedChars.has(ch)).toBe(true);
      }
    }
  });

  it('drawFireHurricaneVfx_EnTodasLasFases_DibujaSpinUpHuracanYCirculoDeFlamasEn5Colores', () => {
    // Arrange
    const baseSw: ShockwaveState = {
      x: 100,
      y: 120,
      radius: 16,
      maxRadius: 108,
      color: DAWN_PALETTE.crimson,
      life: 1.85,
      maxLife: 1.85,
      kind: 'fire_hurricane'
    };
    const phaseLifes = [1.8, 1.4, 0.9, 0.35];

    // Act & Assert
    for (const life of phaseLifes) {
      const { ctx, usedColors, fillRect } = createRecordedCtx();
      drawFireHurricaneVfx(ctx, 200, 180, { ...baseSw, life }, 2.4);
      expect(fillRect.mock.calls.length).toBeGreaterThan(20);
      for (const col of usedColors) {
        expect(isAllowedDawnFill(col)).toBe(true);
      }
    }
  });

  it('drawCosmicVortexVfxYColapso_ConEstrellasYPlanetas_RenderizaEnPaletaOficial', () => {
    // Arrange
    const vortex: GravityVortexState = {
      x: 320,
      y: 160,
      radius: 124,
      life: 1.8,
      maxLife: 2.6
    };
    const collapseSw: ShockwaveState = {
      x: 320,
      y: 160,
      radius: 10,
      maxRadius: 32,
      color: DAWN_PALETTE.cream,
      life: 0.16,
      maxLife: 0.24,
      kind: 'vortex_collapse'
    };
    const { ctx, usedColors, fillRect } = createRecordedCtx();

    // Act
    drawCosmicVortexVfx(ctx, 320, 160, vortex, 4.2);
    drawVortexCollapseVfx(ctx, 320, 160, collapseSw);

    // Assert
    expect(fillRect.mock.calls.length).toBeGreaterThan(150);
    expect(usedColors.has(DAWN_PALETTE.void)).toBe(true);
    expect(usedColors.has(DAWN_PALETTE.cream)).toBe(true);
    expect(usedColors.has(DAWN_PALETTE.crimson)).toBe(true);
    expect(usedColors.has(DAWN_PALETTE.sage)).toBe(true);
    for (const col of usedColors) {
      expect(isAllowedDawnFill(col)).toBe(true);
    }
  });

  it('drawDivineLightningArcs_ConCastigoCelestialYEncadenamiento_RenderizaAmbasCapasYRetornaSiVacio', () => {
    // Arrange
    const emptyRec = createRecordedCtx();
    const strikeRec = createRecordedCtx();
    const arcs: LightningArcState[] = [
      { x1: 120, y1: 180, x2: 300, y2: 180, life: 0.22, maxLife: 0.28, isDivineStrike: true },
      { x1: 300, y1: 180, x2: 410, y2: 140, life: 0.16, maxLife: 0.22, isDivineStrike: false }
    ];

    // Act
    drawDivineLightningArcs(emptyRec.ctx, [], 0, 0, 600, 1.5);
    drawDivineLightningArcs(strikeRec.ctx, arcs, 0, 0, 600, 1.5);

    // Assert
    expect(emptyRec.fillRect).not.toHaveBeenCalled();
    expect(strikeRec.fillRect.mock.calls.length).toBeGreaterThan(100);
    expect(strikeRec.usedColors.has(DAWN_PALETTE.void)).toBe(true);
    expect(strikeRec.usedColors.has(DAWN_PALETTE.crimson)).toBe(true);
    expect(strikeRec.usedColors.has(DAWN_PALETTE.cream)).toBe(true);
    for (const col of strikeRec.usedColors) {
      expect(isAllowedDawnFill(col)).toBe(true);
    }
  });

  it('drawDemonicRevolverAuraYArmaEncendida_ConCacheOffscreenYFallback_DibujaSelloDemonioYFuego', () => {
    // Arrange: simular offscreen canvas funcional para validar caché pre-horneada (drawImage)
    const offCtx = createRecordedCtx().ctx;
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return { width: 0, height: 0, getContext: () => offCtx } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });

    const activePlayer = GameMother.crearPlayer({
      weaponId: 'revolver',
      empoweredMagShots: 6,
      aceIgnitionTimer: 1.0
    });
    const lingeringPlayer = GameMother.crearPlayer({
      weaponId: 'revolver',
      empoweredMagShots: 3,
      aceIgnitionTimer: 0.2
    });
    const inactivePlayer = GameMother.crearPlayer({
      weaponId: 'shotgun',
      empoweredMagShots: 0,
      aceIgnitionTimer: 0
    });
    const rec = createRecordedCtx();

    // Act 1: arma no elegible no dibuja nada
    drawDemonicRevolverAura(rec.ctx, 200, 200, 0, inactivePlayer, 1.0);
    drawIgnitedRevolverEffects(rec.ctx, 200, 200, 0, 0, inactivePlayer, 1.0);
    expect(rec.fillRect).not.toHaveBeenCalled();

    // Act 2: ignición activa dibuja sello + Archidemonio cacheado + aro de ignición + llamas
    drawDemonicRevolverAura(rec.ctx, 200, 200, 0.2, activePlayer, 1.2);
    drawIgnitedRevolverEffects(rec.ctx, 200, 200, 0.2, 2, activePlayer, 1.2);
    // Act 3: buff restante dibuja micro-sigilo demoníaco 11x9 cacheado
    drawIgnitedRevolverEffects(rec.ctx, 200, 200, 0.2, 0, lingeringPlayer, 2.0);

    // Assert
    expect(rec.drawImage).toHaveBeenCalledTimes(2);
    expect(rec.fillRect.mock.calls.length).toBeGreaterThan(80);
    for (const col of rec.usedColors) {
      expect(isAllowedDawnFill(col)).toBe(true);
    }

    // Act 4: probar fallback directo sin offscreen canvas (entorno minimalista)
    resetWeaponVfxCacheForTesting();
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return { width: 0, height: 0, getContext: () => null } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });
    const fallbackRec = createRecordedCtx();
    drawDemonicRevolverAura(fallbackRec.ctx, 200, 200, 0, activePlayer, 1.2);
    drawIgnitedRevolverEffects(fallbackRec.ctx, 200, 200, 0, 0, lingeringPlayer, 2.0);
    expect(fallbackRec.drawImage).not.toHaveBeenCalled();
    expect(fallbackRec.fillRect.mock.calls.length).toBeGreaterThan(400);
  });

  it('drawEmpoweredFlameBulletYEstallidoImpacto_DibujaCometaYFuegoEn5Colores', () => {
    // Arrange
    const bullet: BulletState = {
      id: 77,
      x: 240,
      y: 160,
      prevX: 220,
      prevY: 160,
      vx: 620,
      vy: 0,
      radius: 4.5,
      damage: 32,
      life: 0.8,
      pierce: 1,
      bouncesLeft: 0,
      knockback: 20,
      fromGhost: false,
      amplifiedByLens: false,
      isFireball: false,
      isFrostShard: false,
      isSplinter: false,
      isEmpowered: true,
      hitEnemyIds: []
    };
    const impactSw: ShockwaveState = {
      x: 260,
      y: 160,
      radius: 12,
      maxRadius: 30,
      color: DAWN_PALETTE.crimson,
      life: 0.2,
      maxLife: 0.24,
      kind: 'ace_impact'
    };
    const { ctx, usedColors, fillRect } = createRecordedCtx();

    // Act
    drawEmpoweredFlameBullet(ctx, bullet, 0, 0, 3.1);
    drawAceImpactFlareVfx(ctx, 260, 160, impactSw, 3.1);
    drawPixelFlamePlume(ctx, 100, 100, 12, 1.7);

    // Assert
    expect(fillRect.mock.calls.length).toBeGreaterThan(60);
    expect(usedColors.has(DAWN_PALETTE.crimson)).toBe(true);
    expect(usedColors.has(DAWN_PALETTE.cream)).toBe(true);
    expect(usedColors.has(DAWN_PALETTE.void)).toBe(true);
    for (const col of usedColors) {
      expect(isAllowedDawnFill(col)).toBe(true);
    }
  });
});
