import {
  DAWN_SPRITE_ATLAS,
  DAWN_SPRITE_SHEET_URL,
  DawnSpriteId
} from './sprite-atlas';

export type PixelSpriteVariant = 'normal' | 'flash' | 'chill' | 'emissive';

const VOID_R = 0x25;
const VOID_G = 0x21;
const VOID_B = 0x30;
const SAGE_R = 0x57;
const SAGE_G = 0x70;
const SAGE_B = 0x5d;
const CREAM_R = 0xf3;
const CREAM_G = 0xd7;
const CREAM_B = 0xbf;

const PREWARM_VARIANTS: readonly PixelSpriteVariant[] = ['normal', 'flash', 'chill', 'emissive'];

function isVoidOutline(r: number, g: number, b: number): boolean {
  return Math.abs(r - VOID_R) <= 8 && Math.abs(g - VOID_G) <= 8 && Math.abs(b - VOID_B) <= 8;
}

function isCrimsonAccent(r: number, g: number, b: number): boolean {
  return r >= 220 && g <= 105 && b <= 135;
}

function shouldPrewarmSprite(id: DawnSpriteId): boolean {
  return !id.startsWith('icon_');
}

/**
 * Aplica in-place una variante cromática de la paleta oficial (`flash`, `chill` o `emissive`)
 * reutilizada tanto por el atlas principal como por las tiras de 4 frames de enemigos nuevos.
 */
export function applyPixelVariantToCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  variant: PixelSpriteVariant
): HTMLCanvasElement | null {
  if (variant === 'normal') {
    return canvas;
  }

  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return variant === 'emissive' ? null : canvas;
  }

  const data = imgData.data;
  let hasVisiblePixels = false;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) {
      continue;
    }
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    if (variant === 'emissive') {
      if (isCrimsonAccent(r, g, b)) {
        hasVisiblePixels = true;
      } else {
        data[i + 3] = 0;
      }
    } else if (variant === 'flash') {
      hasVisiblePixels = true;
      if (!isVoidOutline(r, g, b)) {
        data[i] = CREAM_R;
        data[i + 1] = CREAM_G;
        data[i + 2] = CREAM_B;
      }
    } else if (variant === 'chill') {
      hasVisiblePixels = true;
      if (!isVoidOutline(r, g, b) && !isCrimsonAccent(r, g, b)) {
        const isAlreadySage = Math.abs(r - SAGE_R) <= 10 && Math.abs(g - SAGE_G) <= 10;
        if (isAlreadySage) {
          data[i] = CREAM_R;
          data[i + 1] = CREAM_G;
          data[i + 2] = CREAM_B;
        } else {
          data[i] = SAGE_R;
          data[i + 1] = SAGE_G;
          data[i + 2] = SAGE_B;
        }
      }
    }
  }

  if (variant === 'emissive' && !hasVisiblePixels) {
    return null;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Carga el Sprite Sheet pixel-art oficial (`/assets/sprites/dawn-entities.png`)
 * una sola vez y pre-hornea TODAS las variantes (`normal`, `flash`, `chill`, `emissive`)
 * al terminar la carga usando `{ willReadFrequently: true }`, evitando cualquier stall
 * síncrono de GPU (`getImageData`) durante el combate o al elegir mejoras (FIXED-16).
 */
export class DawnPixelSpriteStore {
  private source: CanvasImageSource | null = null;
  private loadStarted = false;
  private ready = false;
  private readonly cache = new Map<string, HTMLCanvasElement | null>();

  ensureLoaded(): void {
    if (this.loadStarted || this.ready) {
      return;
    }
    this.loadStarted = true;
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.source = img;
        this.ready = true;
        this.cache.clear();
        this.prewarmAllInGameSprites();
      }
    };
    img.onerror = () => {
      this.ready = false;
    };
    img.src = DAWN_SPRITE_SHEET_URL;
  }

  isReady(): boolean {
    if (!this.loadStarted && !this.ready) {
      this.ensureLoaded();
    }
    return this.ready && this.source !== null;
  }

  getSprite(id: DawnSpriteId, variant: PixelSpriteVariant = 'normal'): HTMLCanvasElement | null {
    if (!this.isReady() || !this.source) {
      return null;
    }

    const key = `${id}:${variant}`;
    if (this.cache.has(key)) {
      return this.cache.get(key) ?? null;
    }

    const baked = this.bakeVariant(id, variant);
    this.cache.set(key, baked);
    return baked;
  }

  /** Pre-hornea todos los sprites de arena una sola vez tras cargar la textura (0 stalls en combate). */
  prewarmAllInGameSprites(): void {
    if (!this.ready || !this.source) {
      return;
    }
    const ids = Object.keys(DAWN_SPRITE_ATLAS) as DawnSpriteId[];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!shouldPrewarmSprite(id)) {
        continue;
      }
      if (id.startsWith('weapon_') || id.startsWith('ghost_')) {
        this.getSprite(id, 'normal');
        continue;
      }
      for (let v = 0; v < PREWARM_VARIANTS.length; v++) {
        this.getSprite(id, PREWARM_VARIANTS[v]);
      }
    }
  }

  /** Solo para tests unitarios deterministas (permite inyectar una fuente canvas en memoria). */
  setSourceForTesting(source: CanvasImageSource | null): void {
    this.source = source;
    this.ready = source !== null;
    this.loadStarted = true;
    this.cache.clear();
  }

  resetForTesting(): void {
    this.source = null;
    this.ready = false;
    this.loadStarted = false;
    this.cache.clear();
  }

  private bakeVariant(id: DawnSpriteId, variant: PixelSpriteVariant): HTMLCanvasElement | null {
    if (typeof document === 'undefined' || !this.source) {
      return null;
    }
    const frame = DAWN_SPRITE_ATLAS[id];
    const canvas = document.createElement('canvas');
    canvas.width = frame.w;
    canvas.height = frame.h;
    const ctx = canvas.getContext('2d', { willReadFrequently: variant !== 'normal' });
    if (!ctx) {
      return null;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.source, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
    return applyPixelVariantToCanvas(canvas, ctx, variant);
  }
}

export const pixelSpriteStore = new DawnPixelSpriteStore();
