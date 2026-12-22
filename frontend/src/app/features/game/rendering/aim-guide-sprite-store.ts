export type AimGuideSpriteId =
  | 'demon_lane'
  | 'demon_empowered'
  | 'demon_cone'
  | 'demon_pierce'
  | 'angel_lane'
  | 'angel_cathedral'
  | 'angel_cone'
  | 'angel_pierce';

export type AimGuideVariant = 'normal' | 'reload';

export interface AimGuideFrameSpec {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly pivotX: number;
  readonly pivotY: number;
  readonly reach: number;
  readonly defaultAspectY: number;
  readonly nativeConeHalfAngleRad: number;
}

export const DAWN_AIM_GUIDE_SHEET_URL = '/assets/sprites/dawn-aim-guides.png';

const CELL_W = 320;
const CELL_H = 180;

const SAGE_R = 0x57;
const SAGE_G = 0x70;
const SAGE_B = 0x5d;
const VOID_R = 0x25;
const VOID_G = 0x21;
const VOID_B = 0x30;

/**
 * Coordenadas exactas medidas del atlas `dawn-aim-guides.png` (4×2 celdas de 320×180 px):
 * Fila 0: Demon Tribal Lines (D1–D4).
 * Fila 1: Angel / Divine Tribal Lines (A1–A4).
 */
export const AIM_GUIDE_ATLAS: Readonly<Record<AimGuideSpriteId, AimGuideFrameSpec>> = {
  demon_lane: {
    x: 0 * CELL_W,
    y: 0 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 13.3,
    pivotY: 90,
    reach: 299.8,
    defaultAspectY: 0.92,
    nativeConeHalfAngleRad: 0.41
  },
  demon_empowered: {
    x: 1 * CELL_W,
    y: 0 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 49.6,
    pivotY: 90,
    reach: 263.8,
    defaultAspectY: 0.94,
    nativeConeHalfAngleRad: 0.41
  },
  demon_cone: {
    x: 2 * CELL_W,
    y: 0 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 14.3,
    pivotY: 90,
    reach: 236.0,
    defaultAspectY: 1.0,
    nativeConeHalfAngleRad: 0.41
  },
  demon_pierce: {
    x: 3 * CELL_W,
    y: 0 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 22.8,
    pivotY: 90,
    reach: 290.6,
    defaultAspectY: 0.96,
    nativeConeHalfAngleRad: 0.41
  },
  angel_lane: {
    x: 0 * CELL_W,
    y: 1 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 12.9,
    pivotY: 90,
    reach: 300.3,
    defaultAspectY: 0.64,
    nativeConeHalfAngleRad: 0.42
  },
  angel_cathedral: {
    x: 1 * CELL_W,
    y: 1 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 24.1,
    pivotY: 90,
    reach: 289.3,
    defaultAspectY: 0.72,
    nativeConeHalfAngleRad: 0.42
  },
  angel_cone: {
    x: 2 * CELL_W,
    y: 1 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 20.9,
    pivotY: 90,
    reach: 230.2,
    defaultAspectY: 1.0,
    nativeConeHalfAngleRad: 0.42
  },
  angel_pierce: {
    x: 3 * CELL_W,
    y: 1 * CELL_H,
    w: CELL_W,
    h: CELL_H,
    pivotX: 24.1,
    pivotY: 90,
    reach: 289.3,
    defaultAspectY: 0.74,
    nativeConeHalfAngleRad: 0.42
  }
};

/**
 * Carga asíncronamente el atlas de punteros tribales Demon/Angel (`/assets/sprites/dawn-aim-guides.png`)
 * y pre-hornea las variantes de recarga (`reload` en tono salvia `#57705D`) una sola vez al cargar,
 * manteniendo cero stalls ni asignaciones por frame en combate (60–120 FPS).
 */
export class DawnAimGuideSpriteStore {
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
        this.prewarmAllGuides();
      }
    };
    img.onerror = () => {
      this.ready = false;
    };
    img.src = DAWN_AIM_GUIDE_SHEET_URL;
  }

  isReady(): boolean {
    if (!this.loadStarted && !this.ready) {
      this.ensureLoaded();
    }
    return this.ready && this.source !== null;
  }

  getSprite(id: AimGuideSpriteId, variant: AimGuideVariant = 'normal'): HTMLCanvasElement | null {
    if (!this.isReady() || !this.source) {
      return null;
    }
    const key = `${id}:${variant}`;
    if (this.cache.has(key)) {
      return this.cache.get(key) ?? null;
    }
    const baked = this.bakeSprite(id, variant);
    this.cache.set(key, baked);
    return baked;
  }

  prewarmAllGuides(): void {
    if (!this.ready || !this.source) {
      return;
    }
    const ids = Object.keys(AIM_GUIDE_ATLAS) as AimGuideSpriteId[];
    for (let i = 0; i < ids.length; i++) {
      this.getSprite(ids[i], 'normal');
      this.getSprite(ids[i], 'reload');
    }
  }

  setSourceForTesting(source: CanvasImageSource | null): void {
    this.source = source;
    this.ready = source !== null;
    this.loadStarted = true;
    this.cache.clear();
  }

  resetForTesting(): void {
    this.source = null;
    this.loadStarted = false;
    this.ready = false;
    this.cache.clear();
  }

  private bakeSprite(id: AimGuideSpriteId, variant: AimGuideVariant): HTMLCanvasElement | null {
    if (!this.source || typeof document === 'undefined') {
      return null;
    }
    const frame = AIM_GUIDE_ATLAS[id];
    const canvas = document.createElement('canvas');
    canvas.width = frame.w;
    canvas.height = frame.h;
    const ctx = canvas.getContext('2d', { willReadFrequently: variant === 'reload' });
    if (!ctx) {
      return null;
    }

    ctx.drawImage(this.source, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);

    if (variant === 'reload') {
      const imgData = ctx.getImageData(0, 0, frame.w, frame.h);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a === 0) continue;
        const isDark = data[i] <= 55 && data[i + 1] <= 55 && data[i + 2] <= 70;
        if (isDark) {
          data[i] = VOID_R;
          data[i + 1] = VOID_G;
          data[i + 2] = VOID_B;
        } else {
          data[i] = SAGE_R;
          data[i + 1] = SAGE_G;
          data[i + 2] = SAGE_B;
        }
        data[i + 3] = Math.round(a * 0.82);
      }
      ctx.putImageData(imgData, 0, 0);
    }

    return canvas;
  }
}

export const aimGuideSpriteStore = new DawnAimGuideSpriteStore();
