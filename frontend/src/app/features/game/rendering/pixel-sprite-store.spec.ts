import { PrimaryWeaponId } from '../models/game.models';
import { DawnPixelSpriteStore } from './pixel-sprite-store';
import {
  AtlasEnemyKind,
  DAWN_SPRITE_ATLAS,
  DAWN_SPRITE_SHEET_HEIGHT,
  DAWN_SPRITE_SHEET_WIDTH,
  ENEMY_ANIMATION_MAP,
  ENEMY_SPRITE_MAP,
  WEAPON_ICON_SPRITE_MAP,
  WEAPON_SPRITE_MAP
} from './sprite-atlas';

describe('sprite-atlas & DawnPixelSpriteStore', () => {
  it('DAWN_SPRITE_ATLAS_TodosLosEnemigosYArmas_TienenFramesDeCaminarFlotarAtaqueYArmasValidos', () => {
    // Arrange
    const enemies: AtlasEnemyKind[] = ['shadow', 'eyebat', 'cultist', 'brute', 'boss'];
    const weapons: PrimaryWeaponId[] = ['revolver', 'shotgun', 'crossbow', 'smg'];

    // Act & Assert
    for (const kind of enemies) {
      const anim = ENEMY_ANIMATION_MAP[kind];
      expect(anim.frame0).toBe(ENEMY_SPRITE_MAP[kind]);
      for (const id of [anim.frame0, anim.frame1, anim.attack]) {
        const frame = DAWN_SPRITE_ATLAS[id];
        expect(frame.w).toBeGreaterThan(0);
        expect(frame.h).toBeGreaterThan(0);
        expect(frame.x + frame.w).toBeLessThanOrEqual(DAWN_SPRITE_SHEET_WIDTH);
        expect(frame.y + frame.h).toBeLessThanOrEqual(DAWN_SPRITE_SHEET_HEIGHT);
        expect(frame.scale).toBe(2);
      }
    }
    expect(ENEMY_ANIMATION_MAP.eyebat.locMode).toBe('float');
    expect(ENEMY_ANIMATION_MAP.boss.locMode).toBe('float');
    expect(ENEMY_ANIMATION_MAP.shadow.locMode).toBe('walk');
    expect(ENEMY_ANIMATION_MAP.cultist.locMode).toBe('walk');
    expect(ENEMY_ANIMATION_MAP.brute.locMode).toBe('walk');

    for (const weapon of weapons) {
      const handFrame = DAWN_SPRITE_ATLAS[WEAPON_SPRITE_MAP[weapon]];
      const iconFrame = DAWN_SPRITE_ATLAS[WEAPON_ICON_SPRITE_MAP[weapon]];
      expect(handFrame.scale).toBe(2);
      expect(handFrame.muzzleX).toBeGreaterThan(0.8);
      expect(iconFrame.w).toBeGreaterThan(handFrame.w);
      expect(iconFrame.x + iconFrame.w).toBeLessThanOrEqual(DAWN_SPRITE_SHEET_WIDTH);
      expect(iconFrame.y + iconFrame.h).toBeLessThanOrEqual(DAWN_SPRITE_SHEET_HEIGHT);
    }
  });

  it('DawnPixelSpriteStore_ConFuenteCanvasEnMemoria_HorneaVariantesNormalFlashChillYEmissive', () => {
    // Arrange: contexto sintético que simula un sprite con borde #252130, relleno #2B3346 y ojo #F2506E
    const store = new DawnPixelSpriteStore();
    const pixels = new Uint8ClampedArray([
      0x25, 0x21, 0x30, 255, // void outline
      0x2b, 0x33, 0x46, 255, // slate body
      0x57, 0x70, 0x5d, 255, // sage highlight
      0xf2, 0x50, 0x6e, 255, // crimson eye
      0x00, 0x00, 0x00, 0    // transparent
    ]);

    const putPayloads: Uint8ClampedArray[] = [];
    const fakeCtx = {
      imageSmoothingEnabled: true,
      drawImage: vi.fn(),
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

    const dummySource = {} as CanvasImageSource;
    store.setSourceForTesting(dummySource);

    // Act
    const normal = store.getSprite('shadow', 'normal');
    const normalCached = store.getSprite('shadow', 'normal');
    const flash = store.getSprite('shadow', 'flash');
    const chill = store.getSprite('shadow', 'chill');
    const emissive = store.getSprite('shadow', 'emissive');

    // Assert
    expect(store.isReady()).toBe(true);
    expect(normal).not.toBeNull();
    expect(normalCached).toBe(normal);
    expect(flash).not.toBeNull();
    expect(chill).not.toBeNull();
    expect(emissive).not.toBeNull();
    expect(fakeCtx.imageSmoothingEnabled).toBe(false);

    // Payload 0 = flash: void outline intact, slate -> cream (#F3D7BF)
    expect(Array.from(putPayloads[0].slice(0, 4))).toEqual([0x25, 0x21, 0x30, 255]);
    expect(Array.from(putPayloads[0].slice(4, 8))).toEqual([0xf3, 0xd7, 0xbf, 255]);

    // Payload 1 = chill: slate -> sage (#57705D), sage -> cream (#F3D7BF), crimson eye preserved
    expect(Array.from(putPayloads[1].slice(4, 8))).toEqual([0x57, 0x70, 0x5d, 255]);
    expect(Array.from(putPayloads[1].slice(8, 12))).toEqual([0xf3, 0xd7, 0xbf, 255]);
    expect(Array.from(putPayloads[1].slice(12, 16))).toEqual([0xf2, 0x50, 0x6e, 255]);

    // Payload 2 = emissive: ONLY crimson eye stays opaque; void/slate/sage become alpha 0
    expect(putPayloads[2][3]).toBe(0);
    expect(putPayloads[2][7]).toBe(0);
    expect(putPayloads[2][11]).toBe(0);
    expect(Array.from(putPayloads[2].slice(12, 16))).toEqual([0xf2, 0x50, 0x6e, 255]);

    vi.restoreAllMocks();
    store.resetForTesting();
    expect(store.isReady()).toBe(false);
  });

  it('prewarmAllInGameSprites_AlCargarTextura_PrehorneaTodasLasVariantesConWillReadFrequentlyYCeroReadbacksPosteriores', () => {
    // Arrange: regresión de FIXED-16 (stalls de GPU por getImageData perezoso al elegir Escarcha/mejoras)
    const store = new DawnPixelSpriteStore();
    const getImageDataSpy = vi.fn(() => ({
      data: new Uint8ClampedArray([0xf2, 0x50, 0x6e, 255])
    }) as unknown as ImageData);
    const getContextCalls: unknown[] = [];

    const fakeCtx = {
      imageSmoothingEnabled: true,
      drawImage: vi.fn(),
      getImageData: getImageDataSpy,
      putImageData: vi.fn()
    };
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: (type: string, opts?: unknown) => {
            getContextCalls.push({ type, opts });
            return fakeCtx;
          }
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });

    store.setSourceForTesting({} as CanvasImageSource);

    // Act 1: pre-hornear al cargar la hoja
    store.prewarmAllInGameSprites();
    const readbacksDuringPrewarm = getImageDataSpy.mock.calls.length;

    // Act 2: simular combate tras elegir Escarcha Nocturna (chill + flash + emissive en varios enemigos)
    expect(store.getSprite('shadow', 'chill')).not.toBeNull();
    expect(store.getSprite('eyebat_atk', 'flash')).not.toBeNull();
    expect(store.getSprite('boss_atk', 'emissive')).not.toBeNull();
    expect(store.getSprite('ghost_summon', 'normal')).not.toBeNull();

    // Assert: CERO getImageData adicionales durante combate y todos los readbacks usaron willReadFrequently
    expect(readbacksDuringPrewarm).toBeGreaterThan(0);
    expect(getImageDataSpy.mock.calls.length).toBe(readbacksDuringPrewarm);
    const readbackContexts = getContextCalls.filter(
      (c) => (c as { opts?: { willReadFrequently?: boolean } }).opts?.willReadFrequently === true
    );
    expect(readbackContexts.length).toBe(readbacksDuringPrewarm);

    vi.restoreAllMocks();
    store.resetForTesting();
  });
});
