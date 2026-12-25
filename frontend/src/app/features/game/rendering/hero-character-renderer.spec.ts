import { describe, expect, it, vi } from 'vitest';
import { GameMother } from '../game.mother';
import { GameEngine } from '../engine/game-engine';
import { DAWN_PALETTE } from '../models/game.models';
import {
  DRAGON_BULLET_FRAMES,
  GROUND_BURN_EXTINCTION_SPRITES,
  GROUND_BURN_FRAMES,
  ISHAMEL_SPRITE_FRAMES
} from './ishamel-sprites';
import {
  BOLT_DIAG,
  BOLT_PILLAR,
  BOLT_STAR,
  CHANNEL_CIRCLE,
  FIREBALL_FRAMES,
  FROST_CRACK,
  FROST_SHARD_FRAMES,
  GRIMOIRE_CLOSED,
  GRIMOIRE_FLIP_FRAMES,
  GRIMOIRE_OPEN,
  MAGE_HOLO_GRIDS,
  ROOT_ZONE_SPRITES
} from './mage-sprites';
import {
  ISHAMEL_PORTRAIT_GRID,
  MAGE_PORTRAIT_GRID,
  computeTrailNodeState,
  drawDragonBullet,
  drawEnemyRootOverlay,
  drawFireTrails,
  drawFireTrailsEmissive,
  drawFireballBullet,
  drawFrostZoneSprite,
  drawIshamelHeroSprite,
  drawMageElementTelegraph,
  drawRootZones,
  invertCrimsonCreamGrid
} from './hero-character-renderer';

const ALLOWED_HEX = new Set<string>(Object.values(DAWN_PALETTE));

function createRecordedCtx() {
  const usedColors = new Set<string>();
  const fillRect = vi.fn();
  const stroke = vi.fn();
  const fill = vi.fn();
  const ctx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    lineCap: 'butt',
    lineWidth: 1,
    strokeStyle: '',
    set fillStyle(val: string) {
      if (val) usedColors.add(val);
    },
    get fillStyle() {
      return '';
    },
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    stroke,
    fill,
    fillRect,
    drawImage: vi.fn()
  } as unknown as CanvasRenderingContext2D;
  return { ctx, usedColors, fillRect, stroke, fill };
}

describe('hero-character-renderer', () => {
  it('retratosPixelArt_SoloUsanSimbolosDeLaPaletaDeCincoColores', () => {
    // Arrange
    const allowedSymbols = new Set(['.', 'V', 'S', 'G', 'C', 'R']);

    // Act & Assert
    for (const grid of [ISHAMEL_PORTRAIT_GRID, MAGE_PORTRAIT_GRID]) {
      expect(grid.length).toBe(32);
      for (const row of grid) {
        expect(row.length).toBe(32);
        for (const ch of row) {
          expect(allowedSymbols.has(ch)).toBe(true);
        }
      }
    }
  });

  it('spritesIshamelDragonYQuemado_SoloUsanCincoColoresYOjosFijosAlCaminar', () => {
    // Arrange
    const allowedSymbols = new Set(['.', 'V', 'S', 'G', 'C', 'R']);
    const groups: readonly { frames: readonly (readonly string[])[]; w: number; h: number }[] = [
      { frames: ISHAMEL_SPRITE_FRAMES, w: 30, h: 37 },
      { frames: DRAGON_BULLET_FRAMES, w: 41, h: 32 },
      { frames: GROUND_BURN_FRAMES, w: 38, h: 24 }
    ];

    // Act & Assert: paleta estricta de 5 colores y dimensiones uniformes
    for (const group of groups) {
      expect(group.frames.length).toBe(3);
      for (const grid of group.frames) {
        expect(grid.length).toBe(group.h);
        for (const row of grid) {
          expect(row.length).toBe(group.w);
          for (const ch of row) {
            expect(allowedSymbols.has(ch)).toBe(true);
          }
        }
      }
    }

    // Regresión: el bloque de cejas/ojos (y=9..13, x=15..23) no debe desplazarse entre frames de caminata
    const base = ISHAMEL_SPRITE_FRAMES[0];
    for (let fi = 1; fi < ISHAMEL_SPRITE_FRAMES.length; fi++) {
      for (let y = 9; y <= 13; y++) {
        expect(ISHAMEL_SPRITE_FRAMES[fi][y].slice(15, 24)).toBe(base[y].slice(15, 24));
      }
    }

    // Secuencia de apagado pixel-art de Ishamel: estrictos V/S/C/R (sin G residual) y dimensiones uniformes
    const fireOnlySymbols = new Set(['.', 'V', 'S', 'C', 'R']);
    for (const grid of Object.values(GROUND_BURN_EXTINCTION_SPRITES)) {
      const w = grid[0].length;
      expect(grid.length).toBeGreaterThanOrEqual(20);
      for (const row of grid) {
        expect(row.length).toBe(w);
        for (const ch of row) {
          expect(fireOnlySymbols.has(ch)).toBe(true);
        }
      }
    }
  });

  it('spritesMagoGrimorioYHechizos_SoloUsanLosCincoColoresOficiales', () => {
    // Arrange
    const allowedSymbols = new Set(['.', 'V', 'S', 'G', 'C', 'R']);
    const allGrids: readonly (readonly string[])[] = [
      GRIMOIRE_CLOSED,
      ...GRIMOIRE_FLIP_FRAMES,
      GRIMOIRE_OPEN,
      MAGE_HOLO_GRIDS.fire,
      MAGE_HOLO_GRIDS.frost,
      MAGE_HOLO_GRIDS.lightning,
      MAGE_HOLO_GRIDS.nature,
      CHANNEL_CIRCLE,
      ...FIREBALL_FRAMES,
      ...FROST_SHARD_FRAMES,
      FROST_CRACK,
      BOLT_DIAG,
      BOLT_STAR,
      BOLT_PILLAR,
      ROOT_ZONE_SPRITES.sprout,
      ROOT_ZONE_SPRITES.full,
      ROOT_ZONE_SPRITES.wilt,
      ROOT_ZONE_SPRITES.snare
    ];

    // Act & Assert: 22 sprites pixel-art con paleta estricta de 5 colores (sin carmesí en raíces)
    expect(allGrids.length).toBe(22);
    for (const grid of allGrids) {
      expect(grid.length).toBeGreaterThan(10);
      const width = grid[0].length;
      for (const row of grid) {
        expect(row.length).toBe(width);
        for (const ch of row) {
          expect(allowedSymbols.has(ch)).toBe(true);
        }
      }
    }
    const natureSymbols = new Set(['.', 'V', 'S', 'G', 'C']);
    for (const grid of Object.values(ROOT_ZONE_SPRITES)) {
      for (const row of grid) {
        for (const ch of row) {
          expect(natureSymbols.has(ch)).toBe(true);
        }
      }
    }
  });

  it('drawMageGrimorioFasesYFireballYFrost_RespetanCincoColoresSinErrores', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'mage');
    const state = engine.getState() as {
      elapsedSeconds: number;
      player: { heroId: 'mage'; mageElementTimer: number; pendingMageElement: 'fire' | 'frost' | 'lightning' | 'nature' | null; aimAngle: number };
    };
    state.elapsedSeconds = 2.5;
    const rec = createRecordedCtx();
    const fireball = {
      id: 77, x: 80, y: 80, prevX: 60, prevY: 80, vx: -420, vy: 0,
      radius: 8, damage: 26, life: 1, pierce: 2, bouncesLeft: 0, knockback: 18,
      fromGhost: false, amplifiedByLens: false, isFireball: true, isFrostShard: false, isSplinter: false, hitEnemyIds: []
    };

    // Act: reposo cerrado -> pasando páginas -> canalizando los 4 elementos -> bola de fuego -> escarcha cayendo y grieta
    state.player.mageElementTimer = 3.0;
    state.player.pendingMageElement = null;
    drawMageElementTelegraph(rec.ctx, 100, 100, engine.getState());

    state.player.mageElementTimer = 0.95;
    state.player.pendingMageElement = 'fire';
    drawMageElementTelegraph(rec.ctx, 100, 100, engine.getState());

    for (const el of ['fire', 'frost', 'lightning', 'nature'] as const) {
      state.player.mageElementTimer = 0.35;
      state.player.pendingMageElement = el;
      drawMageElementTelegraph(rec.ctx, 100, 100, engine.getState());
    }
    drawFireballBullet(rec.ctx, fireball, 0, 0, 2.5);
    drawFrostZoneSprite(rec.ctx, { x: 100, y: 100, radius: 62, life: 2.1, maxLife: 2.2 }, 100, 100, 0);
    drawFrostZoneSprite(rec.ctx, { x: 160, y: 120, radius: 62, life: 0.3, maxLife: 2.2 }, 160, 120, 1);

    // Assert
    for (const c of rec.usedColors) {
      expect(ALLOWED_HEX.has(c)).toBe(true);
    }
    expect(rec.stroke.mock.calls.length).toBeGreaterThanOrEqual(4); // arcos de carga en los 4 elementos
  });

  it('drawDragonBulletYEstelasYRaicesYTelegrafo_RespetanPaletaCincoColoresYCulling', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'ishamel');
    const state = engine.getState() as {
      elapsedSeconds: number;
      fireTrails: {
        id: number;
        bulletId: number;
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        halfWidth: number;
        life: number;
        maxLife: number;
      }[];
      rootZones: { x: number; y: number; radius: number; life: number; maxLife: number }[];
      player: { heroId: 'mage' | 'ishamel'; mageElementTimer: number; pendingMageElement: 'nature' | null };
    };
    state.elapsedSeconds = 1.25;
    state.fireTrails.push(
      { id: 1, bulletId: 10, x1: 10, y1: 10, x2: 180, y2: 40, halfWidth: 11, life: 1.5, maxLife: 2.2 },
      { id: 2, bulletId: 11, x1: 4000, y1: 4000, x2: 4200, y2: 4200, halfWidth: 11, life: 1.5, maxLife: 2.2 }
    );
    state.rootZones.push(
      { x: 120, y: 30, radius: 68, life: 1.8, maxLife: 2.6 },
      { x: 5000, y: 5000, radius: 68, life: 1.8, maxLife: 2.6 }
    );
    state.player.heroId = 'mage';
    state.player.mageElementTimer = 0.4;
    state.player.pendingMageElement = 'nature';

    const bullet = {
      id: 42,
      x: 100,
      y: 20,
      prevX: 80,
      prevY: 20,
      vx: 600,
      vy: 0,
      radius: 5,
      damage: 24,
      life: 0.8,
      pierce: 1,
      bouncesLeft: 1,
      knockback: 20,
      fromGhost: false,
      amplifiedByLens: false,
      isFireball: false,
      isFrostShard: false,
      isSplinter: false,
      isDragon: true,
      hitEnemyIds: []
    };
    const rootedEnemy = GameMother.crearEnemy({ id: 50, x: 120, y: 30, rootTimer: 1.0 });
    const { ctx, usedColors, fillRect, stroke } = createRecordedCtx();
    const drawImage = ctx.drawImage as ReturnType<typeof vi.fn>;
    const scale = ctx.scale as ReturnType<typeof vi.fn>;
    const leftBullet = { ...bullet, id: 43, vx: -600, vy: 0 };

    // Act
    drawIshamelHeroSprite(ctx, 100, 100, 1, true, false, 0, false);
    drawDragonBullet(ctx, bullet, 0, 0, 1.25);
    drawDragonBullet(ctx, leftBullet, 0, 0, 1.25);
    drawFireTrails(ctx, engine.getState(), 0, 0, 800, 600);
    drawFireTrailsEmissive(ctx, engine.getState(), 0, 0, 800, 600);
    drawRootZones(ctx, engine.getState(), 0, 0, 800, 600);
    drawEnemyRootOverlay(ctx, rootedEnemy, 120, 30);
    drawMageElementTelegraph(ctx, 0, 0, engine.getState());

    // Assert: sprites pixel-art cacheados o fallback respetando culling y 5 colores
    expect(fillRect.mock.calls.length + drawImage.mock.calls.length).toBeGreaterThan(55);
    expect(scale).toHaveBeenCalledWith(1, -1); // dragón volando hacia la izquierda no queda invertido
    // 2 strokes en la cinta continua encendida + 1 en telégrafo del Mago
    expect(stroke.mock.calls.length).toBe(3);
    for (const c of usedColors) {
      expect(ALLOWED_HEX.has(c)).toBe(true);
    }
  });

  it('computeTrailNodeState_SeApagaSecuencialmenteDesdeInicioHaciaFinalHastaSueloNormal', () => {
    // Arrange
    const maxLife = 2.2;

    // Act & Assert: inicio (0 px) vs final (320 px, ~0.52s después en vuelo)
    const startAt0 = computeTrailNodeState(0, maxLife, 0);
    const endAt0 = computeTrailNodeState(0, maxLife, 320);
    expect(startAt0.fireLife).toBe(1);
    expect(endAt0.fireLife).toBe(0);
    expect(endAt0.charLife).toBe(0);

    // A los 1.0s el inicio ya es un pequeño fueguito mientras el final sigue vivo
    const startAt1 = computeTrailNodeState(1.0, maxLife, 0);
    const endAt1 = computeTrailNodeState(1.0, maxLife, 320);
    expect(startAt1.fireLife).toBeGreaterThan(0);
    expect(startAt1.fireLife).toBeLessThan(0.34);
    expect(endAt1.fireLife).toBeGreaterThan(0.5);

    // A los 1.4s el inicio ya solo es suelo carbonizado caliente y el final aún arde
    const startAt14 = computeTrailNodeState(1.4, maxLife, 0);
    const endAt14 = computeTrailNodeState(1.4, maxLife, 320);
    expect(startAt14.fireLife).toBe(0);
    expect(startAt14.charLife).toBeGreaterThan(0);
    expect(endAt14.fireLife).toBeGreaterThan(0);

    // A los 1.8s el inicio volvió al suelo normal y el final termina de apagarse
    const startAt18 = computeTrailNodeState(1.8, maxLife, 0);
    const endAt18 = computeTrailNodeState(1.8, maxLife, 320);
    expect(startAt18.fireLife).toBe(0);
    expect(startAt18.charLife).toBe(0);
    expect(endAt18.charLife).toBeGreaterThan(0);
  });

  it('drawFireTrailsEmissive_RenderizaTodasLasEtapasEnPaletaCincoColores', () => {
    // Arrange: una línea larga (460 px) muestra simultáneamente ceniza, grietas, fueguitos, llama media y llama viva
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'ishamel');
    const state = engine.getState() as {
      elapsedSeconds: number;
      fireTrails: {
        id: number;
        bulletId: number;
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        halfWidth: number;
        life: number;
        maxLife: number;
      }[];
      rootZones: { x: number; y: number; radius: number; life: number; maxLife: number }[];
    };
    state.elapsedSeconds = 1.25;
    state.fireTrails.push(
      {
        id: 9,
        bulletId: 10,
        x1: 0,
        y1: 50,
        x2: 560,
        y2: 50,
        halfWidth: 11,
        life: 0.9,
        maxLife: 2.2
      },
      {
        id: 10,
        bulletId: 11,
        x1: 0,
        y1: 120,
        x2: 120,
        y2: 120,
        halfWidth: 11,
        life: 0.6,
        maxLife: 2.2
      }
    );
    state.rootZones.push(
      { x: 100, y: 200, radius: 68, life: 2.5, maxLife: 2.6 }, // sprout
      { x: 260, y: 200, radius: 68, life: 1.5, maxLife: 2.6 }, // full
      { x: 420, y: 200, radius: 68, life: 0.3, maxLife: 2.6 }  // wilt
    );
    const rec = createRecordedCtx();

    // Act
    drawFireTrails(rec.ctx, engine.getState(), 0, 0, 800, 600);
    drawFireTrailsEmissive(rec.ctx, engine.getState(), 0, 0, 800, 600);
    drawRootZones(rec.ctx, engine.getState(), 0, 0, 800, 600);
    drawEnemyRootOverlay(rec.ctx, GameMother.crearEnemy({ id: 71, x: 260, y: 200, rootTimer: 0.9 }), 260, 200);

    // Assert
    expect(rec.fillRect.mock.calls.length).toBeGreaterThan(20);
    expect(rec.stroke.mock.calls.length).toBe(2);
    for (const c of rec.usedColors) {
      expect(ALLOWED_HEX.has(c)).toBe(true);
    }
  });

  it('invertCrimsonCreamGrid_SoloIntercambiaRYC_ConservaVSGYPunto', () => {
    // Arrange
    const sample = ['.VSGRC.', 'RRCCVSG'];

    // Act
    const inverted = invertCrimsonCreamGrid(sample);

    // Assert
    expect(inverted).toEqual(['.VSGCR.', 'CCRRVSG']);
  });
});
