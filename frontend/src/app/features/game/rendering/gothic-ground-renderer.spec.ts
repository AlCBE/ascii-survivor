import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import { DAWN_PALETTE } from '../models/game.models';
import {
  GothicLandmarkKind,
  MAP_CHUNK_SIZE,
  drawGothicGround,
  drawGothicNightAtmosphere,
  getGothicGroundCacheSizeForTesting,
  hashMap2D,
  resetGothicGroundCacheForTesting,
  resolveChunkLandmark
} from './gothic-ground-renderer';

const ALLOWED_HEX = new Set<string>(Object.values(DAWN_PALETTE));

function isAllowedGroundColor(color: string): boolean {
  if (ALLOWED_HEX.has(color)) return true;
  return (
    color.startsWith('rgba(37, 33, 48,') ||
    color.startsWith('rgba(87, 112, 93,') ||
    color.startsWith('rgba(242, 80, 110,')
  );
}

function createRecordedGroundCtx() {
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
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill,
    stroke,
    fillRect,
    drawImage
  } as unknown as CanvasRenderingContext2D;

  return { ctx, usedColors, fillRect, stroke, drawImage };
}

describe('gothic-ground-renderer (Escenario Plano Gótico, Ruinas, Libros y Viento)', () => {
  afterEach(() => {
    resetGothicGroundCacheForTesting();
    vi.restoreAllMocks();
  });

  it('hashMap2DYResolveChunkLandmark_Deterministas_GeneranSantuarioEnOrigenYTodasLasRuinasFuera', () => {
    // Arrange & Act
    const h1 = hashMap2D(4, -7, 19);
    const h2 = hashMap2D(4, -7, 19);
    const seen = new Set<GothicLandmarkKind>();
    for (let cy = -5; cy <= 5; cy++) {
      for (let cx = -5; cx <= 5; cx++) {
        seen.add(resolveChunkLandmark(cx, cy));
      }
    }

    // Assert: 100% determinista, santuario en origen y los 5 biomas/ruinas exteriores presentes
    expect(h1).toBe(h2);
    expect(h1).toBeGreaterThanOrEqual(0);
    expect(h1).toBeLessThan(1);
    expect(resolveChunkLandmark(0, 0)).toBe('sanctuary');
    expect(resolveChunkLandmark(-1, -1)).toBe('sanctuary');
    expect(seen.has('sanctuary')).toBe(true);
    expect(seen.has('cathedral_ruins')).toBe(true);
    expect(seen.has('arcane_circle')).toBe(true);
    expect(seen.has('demonic_rift')).toBe(true);
    expect(seen.has('library_wreck')).toBe(true);
    expect(seen.has('forest_graveyard')).toBe(true);
  });

  it('drawGothicGround_ConOffscreenActivo_HorneaChunksConPaletaEstrictaAnimaVientoYRespetaTopeLRU', () => {
    // Arrange: simular contexto offscreen para ejercitar el horneado completo de los 6 tipos de landmarks
    const offRec = createRecordedGroundCtx();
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

    const mainRec = createRecordedGroundCtx();

    // Act 1: pintar alrededor del santuario central (4 chunks de origen) y luego explorar 30 chunks distintos
    drawGothicGround(mainRec.ctx, 800, 600, -400, -300, 1.5);
    const firstDrawCount = mainRec.drawImage.mock.calls.length;
    // Repintar misma cámara reutiliza caché LRU sin recrear chunks
    drawGothicGround(mainRec.ctx, 800, 600, -400, -300, 2.2);

    // Explorar muchos chunks para ejercitar todos los landmarks + evicción LRU (máx 24)
    for (let step = 0; step < 12; step++) {
      drawGothicGround(
        mainRec.ctx,
        800,
        600,
        step * MAP_CHUNK_SIZE,
        (step % 3) * MAP_CHUNK_SIZE,
        2.5 + step * 0.2
      );
    }

    // Assert: chunks dibujados, caché acotada a <= 24, todos los colores dentro de la paleta estricta de 5 colores
    expect(firstDrawCount).toBe(4);
    expect(getGothicGroundCacheSizeForTesting()).toBeLessThanOrEqual(24);
    expect(offRec.fillRect.mock.calls.length).toBeGreaterThan(500);
    expect(mainRec.fillRect.mock.calls.length).toBeGreaterThan(20); // hierba mecida por viento + velas + hojas
    for (const col of offRec.usedColors) {
      expect(isAllowedGroundColor(col)).toBe(true);
    }
    for (const col of mainRec.usedColors) {
      expect(isAllowedGroundColor(col)).toBe(true);
    }
  });

  it('drawGothicGroundYNightAtmosphere_SinOffscreenHeadless_UsaFallbackLimpioYDibujaCeniza', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState() as { elapsedSeconds: number };
    state.elapsedSeconds = 4.2;
    const rec = createRecordedGroundCtx();

    // Act
    drawGothicGround(rec.ctx, 800, 600, 0, 0, 4.2);
    drawGothicNightAtmosphere(rec.ctx, engine.getState(), 120, -80, 800, 600);

    // Assert: fallback pinta fondo slate y la atmósfera nocturna dibuja las motas de ceniza en paleta oficial
    expect(rec.fillRect.mock.calls.length).toBeGreaterThanOrEqual(17);
    for (const col of rec.usedColors) {
      expect(isAllowedGroundColor(col)).toBe(true);
    }
  });
});
