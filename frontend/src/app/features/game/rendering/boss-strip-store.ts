import { BossArchetypeId, EnemyState } from '../models/game.models';
import { applyPixelVariantToCanvas, PixelSpriteVariant } from './pixel-sprite-store';

export type BossStripFrameIndex = 0 | 1 | 2 | 3 | 4;

export interface BossStripSpec {
  readonly url: string;
  readonly frameW: number;
  readonly frameH: number;
  readonly frameCount: 5;
  readonly scale: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

export const BOSS_STRIP_SPECS: Readonly<Partial<Record<BossArchetypeId, BossStripSpec>>> = {
  eclipse_weaver: {
    url: '/assets/sprites/bosses/eclipse-weaver/eclipse-weaver-strip-5f.png',
    frameW: 56,
    frameH: 64,
    frameCount: 5,
    scale: 2,
    anchorX: 0.5,
    anchorY: 0.56
  }
};

const ALL_VARIANTS: readonly PixelSpriteVariant[] = ['normal', 'flash', 'chill', 'emissive'];
const BOSS_STRIP_IDS: readonly BossArchetypeId[] = Object.keys(
  BOSS_STRIP_SPECS
) as BossArchetypeId[];

export function hasBossStripSpec(
  archetype: BossArchetypeId | undefined
): archetype is BossArchetypeId {
  return archetype !== undefined && BOSS_STRIP_SPECS[archetype] !== undefined;
}

export function resolveBossStripFrameIndex(
  e: Pick<EnemyState, 'animPhase' | 'attackAnimTimer' | 'shootTelegraphTimer' | 'telegraphTimer' | 'vx' | 'vy'>
): BossStripFrameIndex {
  if (e.telegraphTimer > 0 || e.shootTelegraphTimer > 0) {
    return 3;
  }
  if (e.attackAnimTimer > 0) {
    return 4;
  }
  if (e.vx !== 0 || e.vy !== 0) {
    return 2;
  }
  const cycle = Math.floor(Math.max(0, e.animPhase) / (Math.PI * 0.67)) % 4;
  return cycle === 3 ? 1 : (cycle as 0 | 1 | 2);
}

/**
 * Carga y pre-hornea las tiras horizontales de 5 frames para Jefes únicos
 * (`normal`, `flash`, `chill`, `emissive`) manteniendo el atlas base como fallback.
 */
export class BossStripStore {
  private readonly sources = new Map<BossArchetypeId, CanvasImageSource>();
  private readonly loadStarted = new Set<BossArchetypeId>();
  private readonly cache = new Map<string, HTMLCanvasElement | null>();

  ensureLoaded(archetype: BossArchetypeId): void {
    const spec = BOSS_STRIP_SPECS[archetype];
    if (!spec || this.loadStarted.has(archetype) || this.sources.has(archetype)) {
      return;
    }
    this.loadStarted.add(archetype);
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.sources.set(archetype, img);
        this.prewarmBoss(archetype);
      }
    };
    img.onerror = () => {
      this.sources.delete(archetype);
    };
    img.src = spec.url;
  }

  ensureAllLoaded(): void {
    for (let i = 0; i < BOSS_STRIP_IDS.length; i++) {
      this.ensureLoaded(BOSS_STRIP_IDS[i]);
    }
  }

  getFrame(
    archetype: BossArchetypeId,
    frameIndex: BossStripFrameIndex,
    variant: PixelSpriteVariant = 'normal'
  ): HTMLCanvasElement | null {
    if (!hasBossStripSpec(archetype)) {
      return null;
    }
    if (!this.sources.has(archetype)) {
      this.ensureLoaded(archetype);
      return null;
    }
    const key = `${archetype}:${frameIndex}:${variant}`;
    if (this.cache.has(key)) {
      return this.cache.get(key) ?? null;
    }
    const baked = this.bakeFrame(archetype, frameIndex, variant);
    this.cache.set(key, baked);
    return baked;
  }

  prewarmBoss(archetype: BossArchetypeId): void {
    if (!hasBossStripSpec(archetype) || !this.sources.has(archetype)) {
      return;
    }
    for (let f = 0 as BossStripFrameIndex; f < 5; f = (f + 1) as BossStripFrameIndex) {
      for (let v = 0; v < ALL_VARIANTS.length; v++) {
        this.getFrame(archetype, f, ALL_VARIANTS[v]);
      }
    }
  }

  setSourceForTesting(archetype: BossArchetypeId, source: CanvasImageSource | null): void {
    this.loadStarted.add(archetype);
    if (source) {
      this.sources.set(archetype, source);
    } else {
      this.sources.delete(archetype);
    }
    this.cache.clear();
  }

  resetForTesting(): void {
    this.sources.clear();
    this.loadStarted.clear();
    this.cache.clear();
  }

  private bakeFrame(
    archetype: BossArchetypeId,
    frameIndex: BossStripFrameIndex,
    variant: PixelSpriteVariant
  ): HTMLCanvasElement | null {
    const source = this.sources.get(archetype);
    const spec = BOSS_STRIP_SPECS[archetype];
    if (typeof document === 'undefined' || !source || !spec) {
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = spec.frameW;
    canvas.height = spec.frameH;
    const ctx = canvas.getContext('2d', { willReadFrequently: variant !== 'normal' });
    if (!ctx) {
      return null;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      source,
      frameIndex * spec.frameW,
      0,
      spec.frameW,
      spec.frameH,
      0,
      0,
      spec.frameW,
      spec.frameH
    );
    return applyPixelVariantToCanvas(canvas, ctx, variant);
  }
}

export const bossStripStore = new BossStripStore();
