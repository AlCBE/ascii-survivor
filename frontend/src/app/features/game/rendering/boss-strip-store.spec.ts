import {
  BOSS_STRIP_SPECS,
  BossStripFrameIndex,
  BossStripStore,
  hasBossStripSpec,
  resolveBossStripFrameIndex,
  resolveBossStripKey
} from './boss-strip-store';

describe('BossStripStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('BOSS_STRIP_SPECS_TodosLosJefesNuevosYFasesDelColoso_DefinenCincoFramesYDimensionesExactas', () => {
    // Arrange & Act & Assert
    expect(hasBossStripSpec('eclipse_centaur')).toBe(true);
    expect(hasBossStripSpec('thorn_colossus')).toBe(true);
    expect(hasBossStripSpec('night_herald')).toBe(true);
    expect(hasBossStripSpec('abyssal_watcher')).toBe(false);
    expect(hasBossStripSpec(undefined)).toBe(false);

    expect(resolveBossStripKey('thorn_colossus', 1)).toBe('thorn_colossus');
    expect(resolveBossStripKey('thorn_colossus', 2)).toBe('thorn_colossus_p2');
    expect(resolveBossStripKey('thorn_colossus', 3)).toBe('thorn_colossus_p3');
    expect(resolveBossStripKey('eclipse_centaur', 2)).toBe('eclipse_centaur');
    expect(resolveBossStripKey('night_herald', 2)).toBe('night_herald');

    expect(BOSS_STRIP_SPECS.thorn_colossus.frameW).toBe(60);
    expect(BOSS_STRIP_SPECS.thorn_colossus_p2.frameW).toBe(60);
    expect(BOSS_STRIP_SPECS.thorn_colossus_p3.frameW).toBe(60);
    expect(BOSS_STRIP_SPECS.eclipse_centaur.frameW).toBe(76);
    expect(BOSS_STRIP_SPECS.eclipse_centaur.frameH).toBe(68);
    expect(BOSS_STRIP_SPECS.night_herald.frameW).toBe(72);
    expect(BOSS_STRIP_SPECS.night_herald.frameH).toBe(68);
  });

  it('resolveBossStripFrameIndex_SegunEstadoDelJefe_EligeFrameDeSaltoAvisoAtaqueGlideOHover', () => {
    // Arrange
    const base = {
      animPhase: 0,
      attackAnimTimer: 0,
      shootTelegraphTimer: 0,
      telegraphTimer: 0,
      vx: 0,
      vy: 0
    };

    // Act & Assert
    expect(resolveBossStripFrameIndex({ ...base, bossLeapPhase: 'coil' })).toBe(1);
    expect(
      resolveBossStripFrameIndex({ ...base, bossLeapPhase: 'air', bossLeapDuration: 0.5, bossLeapTimer: 0.35 })
    ).toBe(3);
    expect(
      resolveBossStripFrameIndex({ ...base, bossLeapPhase: 'air', bossLeapDuration: 0.5, bossLeapTimer: 0.08 })
    ).toBe(4);
    expect(resolveBossStripFrameIndex({ ...base, telegraphTimer: 0.4 })).toBe(3);
    expect(resolveBossStripFrameIndex({ ...base, shootTelegraphTimer: 0.2 })).toBe(3);
    expect(resolveBossStripFrameIndex({ ...base, attackAnimTimer: 0.15 })).toBe(4);
    expect(resolveBossStripFrameIndex({ ...base, vx: 220, vy: 0 })).toBe(2);
    expect(resolveBossStripFrameIndex({ ...base, animPhase: 0.1 })).toBe(0);
    expect(resolveBossStripFrameIndex({ ...base, animPhase: Math.PI * 0.8 })).toBe(1);
    expect(resolveBossStripFrameIndex({ ...base, animPhase: Math.PI * 1.5 })).toBe(2);
    expect(resolveBossStripFrameIndex({ ...base, animPhase: Math.PI * 2.1 })).toBe(1);
  });

  it('BossStripStore_ConFuenteCanvasEnMemoria_HorneaCincoFramesYResuelveFallbackPorFase', () => {
    // Arrange
    const store = new BossStripStore();
    const pixels = new Uint8ClampedArray([
      0x25, 0x21, 0x30, 255,
      0x2b, 0x33, 0x46, 255,
      0xf3, 0xd7, 0xbf, 255,
      0xf2, 0x50, 0x6e, 255
    ]);
    const drawImage = vi.fn();
    const getImageData = vi.fn(() => ({ data: new Uint8ClampedArray(pixels) }) as unknown as ImageData);
    const getContextCalls: (CanvasRenderingContext2DSettings | undefined)[] = [];
    const fakeCtx = {
      imageSmoothingEnabled: true,
      drawImage,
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

    const source = {} as CanvasImageSource;
    store.setSourceForTesting('thorn_colossus', source);
    store.setSourceForTesting('eclipse_centaur', source);

    // Act
    store.prewarmBoss('eclipse_centaur');
    const callsAfterPrewarm = getImageData.mock.calls.length;
    const f4 = store.getFrame('eclipse_centaur', 4, 'emissive');
    const f4Cached = store.getFrame('eclipse_centaur', 4, 'emissive');
    const fb = store.getBossFrameWithFallback('thorn_colossus', 3, 0 as BossStripFrameIndex, 'normal');

    // Assert
    expect(f4).not.toBeNull();
    expect(f4Cached).toBe(f4);
    expect(fb?.key).toBe('thorn_colossus');
    expect(fakeCtx.imageSmoothingEnabled).toBe(false);
    expect(drawImage).toHaveBeenCalledWith(source, 304, 0, 76, 68, 0, 0, 76, 68);
    expect(getContextCalls.filter((o) => o?.willReadFrequently === true).length).toBe(15);
    expect(callsAfterPrewarm).toBe(15);

    store.resetForTesting();
  });
});
