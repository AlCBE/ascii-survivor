import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import { DAWN_PALETTE } from '../models/game.models';
import {
  LARGE_XP_GEM_GRID_A,
  LARGE_XP_GEM_GRID_B,
  SMALL_XP_GEM_GRID_A,
  SMALL_XP_GEM_GRID_B,
  SUPER_XP_GEM_GRID_A,
  SUPER_XP_GEM_GRID_B,
  XP_GEM_FILL_COLOR,
  drawXpGemNightGlints,
  drawXpGems,
  resetXpGemCacheForTesting
} from './xp-gem-renderer';

const ALLOWED_HEX = new Set<string>(Object.values(DAWN_PALETTE));

function isAllowedGemColor(color: string): boolean {
  if (ALLOWED_HEX.has(color)) return true;
  return (
    color.startsWith('rgba(37, 33, 48,') ||
    color.startsWith('rgba(243, 215, 191,') ||
    color.startsWith('rgba(242, 80, 110,')
  );
}

function createRecordedGemCtx() {
  const usedColors = new Set<string>();
  let currentFill = '';
  let currentStroke = '';
  const fillRect = vi.fn(() => {
    if (currentFill) usedColors.add(currentFill);
  });
  const fill = vi.fn(() => {
    if (currentFill) usedColors.add(currentFill);
  });
  const stroke = vi.fn(() => {
    if (currentStroke) usedColors.add(currentStroke);
  });
  const drawImage = vi.fn();

  const ctx = {
    get fillStyle(): string {
      return currentFill;
    },
    set fillStyle(v: string) {
      currentFill = v;
    },
    get strokeStyle(): string {
      return currentStroke;
    },
    set strokeStyle(v: string) {
      currentStroke = v;
    },
    lineWidth: 1,
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill,
    stroke,
    fillRect,
    drawImage
  } as unknown as CanvasRenderingContext2D;

  return { ctx, usedColors, fillRect, stroke, drawImage };
}

describe('xp-gem-renderer (Cristales pixel-art de XP)', () => {
  afterEach(() => {
    resetXpGemCacheForTesting();
    vi.restoreAllMocks();
  });

  it('GrillasDeGemasXp_DimensionesYColores_CumplenPaletaSinSageYSimetriaExacta', () => {
    // Arrange
    const allowedChars = new Set(['.', 'V', 'S', 'C', 'R']);
    const allGrids = [
      { grid: SMALL_XP_GEM_GRID_A, size: 9 },
      { grid: SMALL_XP_GEM_GRID_B, size: 9 },
      { grid: LARGE_XP_GEM_GRID_A, size: 13 },
      { grid: LARGE_XP_GEM_GRID_B, size: 13 },
      { grid: SUPER_XP_GEM_GRID_A, size: 17 },
      { grid: SUPER_XP_GEM_GRID_B, size: 17 }
    ];

    // Act & Assert: todas cuadradas, sin sage ('G') y usando estrictamente los tokens permitidos
    expect(XP_GEM_FILL_COLOR).toBe(DAWN_PALETTE.cream);
    for (const { grid, size } of allGrids) {
      expect(grid.length).toBe(size);
      for (const row of grid) {
        expect(row.length).toBe(size);
        for (const ch of row) {
          expect(allowedChars.has(ch)).toBe(true);
        }
      }
    }

    // Super-Gema es 100% simétrica horizontalmente en cada fila
    for (const grid of [SUPER_XP_GEM_GRID_A, SUPER_XP_GEM_GRID_B]) {
      for (const row of grid) {
        expect(row).toBe([...row].reverse().join(''));
      }
    }
  });

  it('drawXpGems_ConOffscreenCacheActivo_HorneaSprites2xDibujaSombrasEstelasYAnilloSuperGema', () => {
    // Arrange
    const offRec = createRecordedGemCtx();
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => offRec.ctx
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });

    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState() as { elapsedSeconds: number; gems: unknown[] };
    state.elapsedSeconds = 0.7;
    state.gems.push(
      GameMother.crearXpGem({ id: 1, x: 40, y: 0, large: false, magnetized: false }),
      GameMother.crearXpGem({ id: 2, x: -55, y: 20, large: true, magnetized: true }),
      GameMother.crearXpGem({ id: 3, x: 80, y: -30, large: true, superGem: true, magnetized: true })
    );

    const mainRec = createRecordedGemCtx();

    // Act
    drawXpGems(mainRec.ctx, engine.getState(), -400, -300, 800, 600);
    drawXpGemNightGlints(mainRec.ctx, engine.getState(), -400, -300, 800, 600);

    // Assert: horneó los 6 sprites en paleta estricta sin sage, dibujó los 3 sprites + anillo + glints + estelas
    expect(mainRec.drawImage).toHaveBeenCalledTimes(3);
    expect(mainRec.stroke).toHaveBeenCalledTimes(1); // anillo rúnico pulsante de la Super-Gema
    expect(mainRec.fillRect.mock.calls.length).toBeGreaterThanOrEqual(12);
    expect(mainRec.ctx.imageSmoothingEnabled).toBe(false);
    for (const col of offRec.usedColors) {
      expect(isAllowedGemColor(col)).toBe(true);
      expect(col).not.toBe(DAWN_PALETTE.sage);
    }
    for (const col of mainRec.usedColors) {
      expect(isAllowedGemColor(col)).toBe(true);
      expect(col).not.toBe(DAWN_PALETTE.sage);
    }
  });

  it('drawXpGemsYNightGlints_SinGemasOFueraDePantalla_RetornaLimpioSinDibujar', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const rec = createRecordedGemCtx();

    // Act
    drawXpGems(rec.ctx, engine.getState(), 0, 0, 800, 600);
    drawXpGemNightGlints(rec.ctx, engine.getState(), 0, 0, 800, 600);

    // Assert
    expect(rec.fillRect).not.toHaveBeenCalled();
    expect(rec.drawImage).not.toHaveBeenCalled();
  });
});
