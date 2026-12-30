import { EnemyKind } from '../models/game.models';
import { applyPixelVariantToCanvas, PixelSpriteVariant } from './pixel-sprite-store';

export type StripEnemyKind = Extract<
  EnemyKind,
  'hound' | 'abyssal_leech' | 'bastion' | 'cultist' | 'brute'
>;

export interface EnemyStripSpec {
  readonly url: string;
  readonly frameW: number;
  readonly frameH: number;
  readonly frameCount: 4;
  readonly scale: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

export const ENEMY_STRIP_SPECS: Readonly<Record<StripEnemyKind, EnemyStripSpec>> = {
  hound: {
    url: '/assets/sprites/enemies/hound/hound-strip-4f.png',
    frameW: 40,
    frameH: 24,
    frameCount: 4,
    scale: 1.5,
    anchorX: 0.5,
    anchorY: 0.62
  },
  abyssal_leech: {
    url: '/assets/sprites/enemies/abyssal-leech/abyssal-leech-strip-4f.png',
    frameW: 34,
    frameH: 22,
    frameCount: 4,
    scale: 1.5,
    anchorX: 0.5,
    anchorY: 0.66
  },
  bastion: {
    url: '/assets/sprites/enemies/bastion/bastion-strip-4f.png',
    frameW: 36,
    frameH: 44,
    frameCount: 4,
    scale: 1.75,
    anchorX: 0.5,
    anchorY: 0.62
  },
  cultist: {
    url: '/assets/sprites/enemies/cultist/cultist-strip-4f.png',
    frameW: 32,
    frameH: 38,
    frameCount: 4,
    scale: 1.65,
    anchorX: 0.5,
    anchorY: 0.62
  },
  brute: {
    url: '/assets/sprites/enemies/brute/brute-strip-4f.png',
    frameW: 46,
    frameH: 44,
    frameCount: 4,
    scale: 1.72,
    anchorX: 0.5,
    anchorY: 0.6
  }
};

const ALL_VARIANTS: readonly PixelSpriteVariant[] = ['normal', 'flash', 'chill', 'emissive'];
const STRIP_KINDS: readonly StripEnemyKind[] = [
  'hound',
  'abyssal_leech',
  'bastion',
  'cultist',
  'brute'
];

export function isStripEnemyKind(kind: EnemyKind): kind is StripEnemyKind {
  return (
    kind === 'hound' ||
    kind === 'abyssal_leech' ||
    kind === 'bastion' ||
    kind === 'cultist' ||
    kind === 'brute'
  );
}

/**
 * Carga y pre-hornea las tiras horizontales de 4 frames de los enemigos nuevos
 * (`hound`, `abyssal_leech`, `bastion`) en `normal`, `flash`, `chill` y `emissive`
 * sin tocar `dawn-entities.png` y evitando stalls de GPU durante el combate.
 */
export class EnemyStripStore {
  private readonly sources = new Map<StripEnemyKind, CanvasImageSource>();
  private readonly loadStarted = new Set<StripEnemyKind>();
  private readonly cache = new Map<string, HTMLCanvasElement | null>();

  ensureLoaded(kind: StripEnemyKind): void {
    if (this.loadStarted.has(kind) || this.sources.has(kind)) {
      return;
    }
    this.loadStarted.add(kind);
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.sources.set(kind, img);
        this.prewarmKind(kind);
      }
    };
    img.onerror = () => {
      this.sources.delete(kind);
    };
    img.src = ENEMY_STRIP_SPECS[kind].url;
  }

  ensureAllLoaded(): void {
    for (let i = 0; i < STRIP_KINDS.length; i++) {
      this.ensureLoaded(STRIP_KINDS[i]);
    }
  }

  getFrame(
    kind: StripEnemyKind,
    frameIndex: 0 | 1 | 2 | 3,
    variant: PixelSpriteVariant = 'normal'
  ): HTMLCanvasElement | null {
    if (!this.sources.has(kind)) {
      this.ensureLoaded(kind);
      return null;
    }
    const key = `${kind}:${frameIndex}:${variant}`;
    if (this.cache.has(key)) {
      return this.cache.get(key) ?? null;
    }
    const baked = this.bakeFrame(kind, frameIndex, variant);
    this.cache.set(key, baked);
    return baked;
  }

  prewarmKind(kind: StripEnemyKind): void {
    if (!this.sources.has(kind)) {
      return;
    }
    for (let f = 0 as 0 | 1 | 2 | 3; f < 4; f = (f + 1) as 0 | 1 | 2 | 3) {
      for (let v = 0; v < ALL_VARIANTS.length; v++) {
        this.getFrame(kind, f, ALL_VARIANTS[v]);
      }
    }
  }

  setSourceForTesting(kind: StripEnemyKind, source: CanvasImageSource | null): void {
    this.loadStarted.add(kind);
    if (source) {
      this.sources.set(kind, source);
    } else {
      this.sources.delete(kind);
    }
    this.cache.clear();
  }

  resetForTesting(): void {
    this.sources.clear();
    this.loadStarted.clear();
    this.cache.clear();
  }

  private bakeFrame(
    kind: StripEnemyKind,
    frameIndex: 0 | 1 | 2 | 3,
    variant: PixelSpriteVariant
  ): HTMLCanvasElement | null {
    const source = this.sources.get(kind);
    if (typeof document === 'undefined' || !source) {
      return null;
    }
    const spec = ENEMY_STRIP_SPECS[kind];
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

export const enemyStripStore = new EnemyStripStore();
