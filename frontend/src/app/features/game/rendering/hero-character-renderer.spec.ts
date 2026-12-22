import { describe, expect, it, vi } from 'vitest';
import { GameMother } from '../game.mother';
import { GameEngine } from '../engine/game-engine';
import { DAWN_PALETTE } from '../models/game.models';
import {
  DRAGON_BULLET_FRAMES,
  GROUND_BURN_FRAMES,
  ISHAMEL_SPRITE_FRAMES
} from './ishamel-sprites';
import {
  ISHAMEL_PORTRAIT_GRID,
  MAGE_PORTRAIT_GRID,
  drawDragonBullet,
  drawEnemyRootOverlay,
  drawFireTrails,
  drawIshamelHeroSprite,
  drawMageElementTelegraph,
  drawRootZones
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
      player: { heroId: 'mage' | 'ishamel'; pendingMageElement: 'nature' | null };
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
    drawRootZones(ctx, engine.getState(), 0, 0, 800, 600);
    drawEnemyRootOverlay(ctx, rootedEnemy, 120, 30);
    drawMageElementTelegraph(ctx, 0, 0, engine.getState());

    // Assert: sprites pixel-art cacheados o fallback respetando culling y 5 colores
    expect(fillRect.mock.calls.length + drawImage.mock.calls.length).toBeGreaterThan(55);
    expect(scale).toHaveBeenCalledWith(1, -1); // dragón volando hacia la izquierda no queda invertido
    expect(stroke.mock.calls.length).toBe(3); // 2 strokes visibles en fireTrail + 1 en telégrafo (el de x=4000 se descarta por culling)
    for (const c of usedColors) {
      expect(ALLOWED_HEX.has(c)).toBe(true);
    }
  });
});
