import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AIM_GUIDE_ATLAS,
  AimGuideSpriteId,
  DawnAimGuideSpriteStore
} from './aim-guide-sprite-store';

function createFakeOffscreenCtx(pixelRgba: number[] = [0xf3, 0xd7, 0xbf, 255, 0x25, 0x21, 0x30, 200, 0, 0, 0, 0]) {
  const data = new Uint8ClampedArray(pixelRgba);
  const putImageData = vi.fn();
  const drawImage = vi.fn();
  const getImageData = vi.fn(() => ({ data }) as unknown as ImageData);
  return {
    ctx: { drawImage, getImageData, putImageData } as unknown as CanvasRenderingContext2D,
    data,
    drawImage,
    getImageData,
    putImageData
  };
}

describe('DawnAimGuideSpriteStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('AIM_GUIDE_ATLAS_TodosLosOchoSprites_TienenDimensionesYPivotesValidos', () => {
    // Arrange
    const ids = Object.keys(AIM_GUIDE_ATLAS) as AimGuideSpriteId[];

    // Act & Assert
    expect(ids.length).toBe(8);
    for (const id of ids) {
      const f = AIM_GUIDE_ATLAS[id];
      expect(f.w).toBe(320);
      expect(f.h).toBe(180);
      expect(f.pivotY).toBe(90);
      expect(f.reach).toBeGreaterThan(200);
    }
  });

  it('getSprite_ConFuenteInyectada_CacheaNormalYHorneaRecargaEnTonoSalvia', () => {
    // Arrange
    const store = new DawnAimGuideSpriteStore();
    const fakeOff = createFakeOffscreenCtx();
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => fakeOff.ctx
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });
    store.setSourceForTesting({} as CanvasImageSource);

    // Act
    const normal1 = store.getSprite('demon_lane', 'normal');
    const normal2 = store.getSprite('demon_lane', 'normal');
    const reload = store.getSprite('demon_lane', 'reload');

    // Assert: cachea la misma instancia y transforma cream -> sage (#57705D) preservando void (#252130)
    expect(normal1).not.toBeNull();
    expect(normal2).toBe(normal1);
    expect(reload).not.toBeNull();
    expect(fakeOff.drawImage).toHaveBeenCalledTimes(2);
    expect(fakeOff.putImageData).toHaveBeenCalledTimes(1);
    // Píxel 0 (cream -> sage)
    expect(fakeOff.data[0]).toBe(0x57);
    expect(fakeOff.data[1]).toBe(0x70);
    expect(fakeOff.data[2]).toBe(0x5d);
    // Píxel 1 (dark -> void)
    expect(fakeOff.data[4]).toBe(0x25);
    expect(fakeOff.data[5]).toBe(0x21);
    expect(fakeOff.data[6]).toBe(0x30);
    // Píxel 2 (transparente queda en 0)
    expect(fakeOff.data[11]).toBe(0);
  });

  it('prewarmAllGuides_ConFuenteLista_PrehorneaLosOchoSpritesEnNormalYRecarga', () => {
    // Arrange
    const store = new DawnAimGuideSpriteStore();
    const fakeOff = createFakeOffscreenCtx();
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => fakeOff.ctx
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });
    store.setSourceForTesting({} as CanvasImageSource);

    // Act
    store.prewarmAllGuides();

    // Assert: 8 guías × 2 variantes = 16 draws pre-horneados
    expect(fakeOff.drawImage).toHaveBeenCalledTimes(16);
    expect(fakeOff.putImageData).toHaveBeenCalledTimes(8);
  });

  it('getSprite_SinFuenteLista_DevuelveNullYResetLimpiaEstado', () => {
    // Arrange
    const store = new DawnAimGuideSpriteStore();
    store.setSourceForTesting(null);

    // Act & Assert
    expect(store.isReady()).toBe(false);
    expect(store.getSprite('angel_cone', 'normal')).toBeNull();

    store.resetForTesting();
    expect(store.isReady()).toBe(false);
  });
});
