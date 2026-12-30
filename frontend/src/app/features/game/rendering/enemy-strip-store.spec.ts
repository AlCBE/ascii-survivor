import {
  ENEMY_STRIP_SPECS,
  EnemyStripStore,
  StripEnemyKind,
  isStripEnemyKind
} from './enemy-strip-store';

describe('EnemyStripStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ENEMY_STRIP_SPECS_TodosLosNuevosEnemigos_DefinenCuatroFramesConDimensionesExactas', () => {
    // Arrange
    const kinds: StripEnemyKind[] = ['hound', 'abyssal_leech', 'bastion', 'cultist', 'brute'];

    // Act & Assert
    for (const kind of kinds) {
      const spec = ENEMY_STRIP_SPECS[kind];
      expect(isStripEnemyKind(kind)).toBe(true);
      expect(spec.frameCount).toBe(4);
      expect(spec.scale).toBeGreaterThan(0);
      expect(spec.anchorX).toBeGreaterThan(0);
      expect(spec.anchorY).toBeGreaterThan(0);
    }
    expect(ENEMY_STRIP_SPECS.hound.frameW).toBe(40);
    expect(ENEMY_STRIP_SPECS.hound.frameH).toBe(24);
    expect(ENEMY_STRIP_SPECS.abyssal_leech.frameW).toBe(34);
    expect(ENEMY_STRIP_SPECS.abyssal_leech.frameH).toBe(22);
    expect(ENEMY_STRIP_SPECS.bastion.frameW).toBe(36);
    expect(ENEMY_STRIP_SPECS.bastion.frameH).toBe(44);
    expect(ENEMY_STRIP_SPECS.cultist.frameW).toBe(32);
    expect(ENEMY_STRIP_SPECS.cultist.frameH).toBe(38);
    expect(ENEMY_STRIP_SPECS.brute.frameW).toBe(46);
    expect(ENEMY_STRIP_SPECS.brute.frameH).toBe(44);
    expect(isStripEnemyKind('shadow')).toBe(false);
    expect(isStripEnemyKind('boss')).toBe(false);
  });

  it('EnemyStripStore_ConFuenteCanvasEnMemoria_HorneaCuatroFramesYCuatroVariantes', () => {
    // Arrange
    const store = new EnemyStripStore();
    const pixels = new Uint8ClampedArray([
      0x25, 0x21, 0x30, 255, // void outline
      0x2b, 0x33, 0x46, 255, // slate body
      0x57, 0x70, 0x5d, 255, // sage highlight
      0xf2, 0x50, 0x6e, 255  // crimson emissive
    ]);
    const putPayloads: Uint8ClampedArray[] = [];
    const drawImage = vi.fn();
    const fakeCtx = {
      imageSmoothingEnabled: true,
      drawImage,
      getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(pixels) }) as unknown as ImageData),
      putImageData: vi.fn((imgData: ImageData) => {
        putPayloads.push(new Uint8ClampedArray(imgData.data));
      })
    };
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => fakeCtx
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });

    const source = {} as CanvasImageSource;
    store.setSourceForTesting('hound', source);

    // Act
    const f0 = store.getFrame('hound', 0, 'normal');
    const f0Cached = store.getFrame('hound', 0, 'normal');
    const f3Flash = store.getFrame('hound', 3, 'flash');
    const f3Chill = store.getFrame('hound', 3, 'chill');
    const f3Emissive = store.getFrame('hound', 3, 'emissive');

    // Assert
    expect(f0).not.toBeNull();
    expect(f0Cached).toBe(f0);
    expect(f3Flash).not.toBeNull();
    expect(f3Chill).not.toBeNull();
    expect(f3Emissive).not.toBeNull();
    expect(fakeCtx.imageSmoothingEnabled).toBe(false);
    // Frame 3 debe recortarse desde sx = 3 * 40 = 120
    expect(drawImage).toHaveBeenCalledWith(source, 120, 0, 40, 24, 0, 0, 40, 24);
    // Payload 0 = flash: slate -> cream (#F3D7BF)
    expect(Array.from(putPayloads[0].slice(4, 8))).toEqual([0xf3, 0xd7, 0xbf, 255]);
    // Payload 1 = chill: slate -> sage (#57705D)
    expect(Array.from(putPayloads[1].slice(4, 8))).toEqual([0x57, 0x70, 0x5d, 255]);
    // Payload 2 = emissive: solo crimson permanece opaco
    expect(putPayloads[2][3]).toBe(0);
    expect(Array.from(putPayloads[2].slice(12, 16))).toEqual([0xf2, 0x50, 0x6e, 255]);

    store.resetForTesting();
  });

  it('prewarmKind_AlCargarTira_PrehorneaTodoConWillReadFrequentlyYCeroReadbacksPosteriores', () => {
    // Arrange
    const store = new EnemyStripStore();
    const getImageData = vi.fn(() => ({ data: new Uint8ClampedArray([0xf2, 0x50, 0x6e, 255]) }) as unknown as ImageData);
    const getContextCalls: (CanvasRenderingContext2DSettings | undefined)[] = [];
    const fakeCtx = {
      imageSmoothingEnabled: true,
      drawImage: vi.fn(),
      getImageData,
      putImageData: vi.fn()
    };
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: (_type: string, opts?: CanvasRenderingContext2DSettings) => {
            getContextCalls.push(opts);
            return fakeCtx;
          }
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });

    store.setSourceForTesting('bastion', {} as CanvasImageSource);

    // Act
    store.prewarmKind('bastion');
    const callsAfterPrewarm = getImageData.mock.calls.length;
    for (let f = 0 as 0 | 1 | 2 | 3; f < 4; f = (f + 1) as 0 | 1 | 2 | 3) {
      store.getFrame('bastion', f, 'normal');
      store.getFrame('bastion', f, 'flash');
      store.getFrame('bastion', f, 'chill');
      store.getFrame('bastion', f, 'emissive');
    }

    // Assert: 4 frames x 3 variantes con lectura (flash, chill, emissive) = 12 getImageData
    expect(getContextCalls.length).toBe(16);
    expect(getContextCalls.filter((o) => o?.willReadFrequently === true).length).toBe(12);
    expect(callsAfterPrewarm).toBe(12);
    expect(getImageData.mock.calls.length).toBe(12);

    store.resetForTesting();
  });
});
