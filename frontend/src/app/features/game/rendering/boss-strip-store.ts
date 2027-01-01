import { BossArchetypeId, EnemyState } from '../models/game.models';
import { applyPixelVariantToCanvas, PixelSpriteVariant } from './pixel-sprite-store';

export type BossStripFrameIndex = 0 | 1 | 2 | 3 | 4;

export type BossStripKey =
  | 'thorn_colossus'
  | 'thorn_colossus_p2'
  | 'thorn_colossus_p3'
  | 'eclipse_centaur'
  | 'night_herald';

export interface BossStripSpec {
  readonly url: string;
  readonly frameW: number;
  readonly frameH: number;
  readonly frameCount: 5;
  readonly scale: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

export const BOSS_STRIP_SPECS: Readonly<Record<BossStripKey, BossStripSpec>> = {
  thorn_colossus: {
    url: '/assets/sprites/bosses/thorn-colossus/thorn-colossus-strip-5f.png',
    frameW: 60,
    frameH: 64,
    frameCount: 5,
    scale: 2,
    anchorX: 0.5,
    anchorY: 0.68
  },
  thorn_colossus_p2: {
    url: '/assets/sprites/bosses/thorn-colossus/thorn-colossus-p2-strip-5f.png',
    frameW: 60,
    frameH: 64,
    frameCount: 5,
    scale: 2,
    anchorX: 0.5,
    anchorY: 0.68
  },
  thorn_colossus_p3: {
    url: '/assets/sprites/bosses/thorn-colossus/thorn-colossus-p3-strip-5f.png',
    frameW: 60,
    frameH: 64,
    frameCount: 5,
    scale: 2,
    anchorX: 0.5,
    anchorY: 0.68
  },
  eclipse_centaur: {
    url: '/assets/sprites/bosses/eclipse-centaur/eclipse-centaur-strip-5f.png',
    frameW: 76,
    frameH: 68,
    frameCount: 5,
    scale: 2,
    anchorX: 0.5,
    anchorY: 0.68
  },
  night_herald: {
    url: '/assets/sprites/bosses/night-herald/night-herald-strip-5f.png',
    frameW: 72,
    frameH: 68,
    frameCount: 5,
    scale: 2,
    anchorX: 0.5,
    anchorY: 0.56
  }
};

const ALL_VARIANTS: readonly PixelSpriteVariant[] = ['normal', 'flash', 'chill', 'emissive'];
const BOSS_STRIP_KEYS: readonly BossStripKey[] = Object.keys(BOSS_STRIP_SPECS) as BossStripKey[];

export function resolveBossStripKey(
  archetype: BossArchetypeId | undefined,
  bossPhase: 1 | 2 | 3 = 1
): BossStripKey | null {
  if (archetype === 'thorn_colossus') {
    if (bossPhase === 3) return 'thorn_colossus_p3';
    if (bossPhase === 2) return 'thorn_colossus_p2';
    return 'thorn_colossus';
  }
  if (archetype === 'eclipse_centaur') return 'eclipse_centaur';
  if (archetype === 'night_herald') return 'night_herald';
  return null;
}

export function hasBossStripSpec(
  archetype: BossArchetypeId | undefined
): archetype is BossArchetypeId {
  return resolveBossStripKey(archetype, 1) !== null;
}

export function resolveBossStripFrameIndex(
  e: Pick<
    EnemyState,
    | 'animPhase'
    | 'attackAnimTimer'
    | 'shootTelegraphTimer'
    | 'telegraphTimer'
    | 'vx'
    | 'vy'
    | 'bossLeapPhase'
    | 'bossLeapTimer'
    | 'bossLeapDuration'
    | 'centaur'
    | 'herald'
  >
): BossStripFrameIndex {
  if (e.herald) {
    const st = e.herald.phaseState;
    if (st === 'tele_guillotine' || st === 'dive_rise' || st === 'clones_cast' || st === 'blacksun_charge') {
      return 3;
    }
    if (st === 'tele_divedash' || st === 'divedash_skid' || st === 'zblink_tele' || st === 'zblink_dash' || st === 'clones_final_tele' || st === 'clones_final_dash') {
      return 2;
    }
    if (st === 'guillotine' || st === 'divedash_drop' || st === 'dive_slam' || st === 'blacksun_emit' || e.attackAnimTimer > 0) {
      return 4;
    }
    if (st === 'idle' && (e.herald.punish ?? 0) <= 0) {
      const cycle = Math.floor(Math.max(0, e.animPhase) / (Math.PI * 0.55)) % 3;
      return cycle === 2 ? 2 : (cycle as 0 | 1);
    }
    return 0;
  }
  if (e.centaur) {
    const st = e.centaur.phaseState;
    if (st === 'dash' || st === 'dash_recover' || st === 'dash_xB1' || st === 'dash_xB2') {
      return 4;
    }
    if (st.startsWith('tele_')) {
      return 3;
    }
    if (e.attackAnimTimer > 0 || st === 'sweep') {
      return 4;
    }
    if (st === 'idle' && (e.centaur.punish ?? 0) <= 0) {
      const cycle = Math.floor(Math.max(0, e.animPhase) / (Math.PI * 0.55)) % 3;
      return cycle === 2 ? 2 : (cycle as 0 | 1);
    }
    return 0;
  }
  if (e.bossLeapPhase === 'coil') {
    return 1;
  }
  if (e.bossLeapPhase === 'air') {
    const dur = e.bossLeapDuration ?? 0.54;
    const u = dur > 0 ? 1 - (e.bossLeapTimer ?? 0) / dur : 0;
    return u < 0.72 ? 3 : 4;
  }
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
 * Carga y pre-hornea las tiras horizontales de 5 frames para Jefes únicos (incluidas fases
 * con pérdida de armadura del Coloso) manteniendo el atlas base como fallback.
 */
export class BossStripStore {
  private readonly sources = new Map<BossStripKey, CanvasImageSource>();
  private readonly loadStarted = new Set<BossStripKey>();
  private readonly cache = new Map<string, HTMLCanvasElement | null>();

  ensureLoaded(key: BossStripKey): void {
    const spec = BOSS_STRIP_SPECS[key];
    if (!spec || this.loadStarted.has(key) || this.sources.has(key)) {
      return;
    }
    this.loadStarted.add(key);
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.sources.set(key, img);
        this.prewarmBoss(key);
      }
    };
    img.onerror = () => {
      this.sources.delete(key);
    };
    img.src = spec.url;
  }

  ensureAllLoaded(): void {
    for (let i = 0; i < BOSS_STRIP_KEYS.length; i++) {
      this.ensureLoaded(BOSS_STRIP_KEYS[i]);
    }
  }

  getFrame(
    key: BossStripKey,
    frameIndex: BossStripFrameIndex,
    variant: PixelSpriteVariant = 'normal'
  ): HTMLCanvasElement | null {
    if (!this.sources.has(key)) {
      this.ensureLoaded(key);
      return null;
    }
    const cacheKey = `${key}:${frameIndex}:${variant}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) ?? null;
    }
    const baked = this.bakeFrame(key, frameIndex, variant);
    this.cache.set(cacheKey, baked);
    return baked;
  }

  getBossFrameWithFallback(
    archetype: BossArchetypeId | undefined,
    bossPhase: 1 | 2 | 3 | undefined,
    frameIndex: BossStripFrameIndex,
    variant: PixelSpriteVariant = 'normal'
  ): { readonly key: BossStripKey; readonly sprite: HTMLCanvasElement } | null {
    const primary = resolveBossStripKey(archetype, bossPhase ?? 1);
    if (!primary) return null;
    const direct = this.getFrame(primary, frameIndex, variant);
    if (direct) return { key: primary, sprite: direct };
    const base = resolveBossStripKey(archetype, 1);
    if (base && base !== primary) {
      const fb = this.getFrame(base, frameIndex, variant);
      if (fb) return { key: base, sprite: fb };
    }
    return null;
  }

  prewarmBoss(key: BossStripKey): void {
    if (!this.sources.has(key)) {
      return;
    }
    for (let f = 0 as BossStripFrameIndex; f < 5; f = (f + 1) as BossStripFrameIndex) {
      for (let v = 0; v < ALL_VARIANTS.length; v++) {
        this.getFrame(key, f, ALL_VARIANTS[v]);
      }
    }
  }

  setSourceForTesting(key: BossStripKey, source: CanvasImageSource | null): void {
    this.loadStarted.add(key);
    if (source) {
      this.sources.set(key, source);
    } else {
      this.sources.delete(key);
    }
    this.cache.clear();
  }

  resetForTesting(): void {
    this.sources.clear();
    this.loadStarted.clear();
    this.cache.clear();
  }

  private bakeFrame(
    key: BossStripKey,
    frameIndex: BossStripFrameIndex,
    variant: PixelSpriteVariant
  ): HTMLCanvasElement | null {
    const source = this.sources.get(key);
    const spec = BOSS_STRIP_SPECS[key];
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
