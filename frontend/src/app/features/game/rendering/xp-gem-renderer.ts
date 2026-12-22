import { DAWN_PALETTE, GameState } from '../models/game.models';

export const XP_GEM_FILL_COLOR = DAWN_PALETTE.cream;

/**
 * Grillas pixel-art 1x (renderizadas a escala entera 2x sin mixels) estrictamente en la paleta
 * oficial de 5 colores (sin sage #57705D para que destaquen siempre como cristales luminosos):
 *   V = #252130 (void contorno)
 *   S = #2B3346 (bisel de sombra cristalina)
 *   C = #F3D7BF (crema luminoso principal)
 *   R = #F2506E (núcleo carmesí en gemas grandes y Super-Gema)
 */
export const SMALL_XP_GEM_GRID_A: readonly string[] = [
  '....V....',
  '...VCV...',
  '..VCCCV..',
  '.VCCCCSV.',
  '.VCCCCSV.',
  '.VCCCCSV.',
  '..VCCSV..',
  '...VSV...',
  '....V....'
];

export const SMALL_XP_GEM_GRID_B: readonly string[] = [
  '....C....',
  '...VCV...',
  '..VCCCV..',
  '.VCCCCCV.',
  'CVCCCCSVC',
  '.VCCCCSV.',
  '..VCCSV..',
  '...VCV...',
  '....C....'
];

export const LARGE_XP_GEM_GRID_A: readonly string[] = [
  '......V......',
  '.....VCV.....',
  '....VCCCV....',
  '...VCCCCCV...',
  '..VCCCCCSCV..',
  '.VCCCCRCCCCV.',
  '.VCCCRCRCCSV.',
  '.VCCCCRCCCSV.',
  '..VCCCCSSCV..',
  '...VCCCSSV...',
  '....VCCSV....',
  '.....VSV.....',
  '......V......'
];

export const LARGE_XP_GEM_GRID_B: readonly string[] = [
  '......C......',
  '..C..VCV..C..',
  '....VCCCV....',
  '...VCCCCCV...',
  '..VCCCCCCCV..',
  '.VCCCCRCCCCV.',
  'CVCCCRRRCCSVC',
  '.VCCCCRCCCCV.',
  '..VCCCCCSCV..',
  '...VCCCCSV...',
  '....VCCCV....',
  '..C..VCV..C..',
  '......C......'
];

export const SUPER_XP_GEM_GRID_A: readonly string[] = [
  '........V........',
  '.......VRV.......',
  '......VRRRV......',
  '.....VRCCCRV.....',
  '....VRRCCCRRV....',
  '..V.VRRCCCRRV.V..',
  '.VCVVRCCCCCRVVCV.',
  '.VRVVRCCCCCRVVRV.',
  '.VRVRRCCCCCRRVRV.',
  '.VRVVRCCCCCRVVRV.',
  '.VCVVRCCCCCRVVCV.',
  '..V.VRRCCCRRV.V..',
  '....VRRCCCRRV....',
  '.....VRRRRRV.....',
  '......VRRRV......',
  '.......VRV.......',
  '........V........'
];

export const SUPER_XP_GEM_GRID_B: readonly string[] = [
  '........C........',
  '...C...VRV...C...',
  '......VRRRV......',
  '.....VRCCCRV.....',
  '....VRRCCCRRV....',
  '..C.VRRCCCRRV.C..',
  '.VCVVRCCCCCRVVCV.',
  '.VRVVRCCCCCRVVRV.',
  'CVRVRRCCCCCRRVRVC',
  '.VRVVRCCCCCRVVRV.',
  '.VCVVRCCCCCRVVCV.',
  '..R.VRRCCCRRV.R..',
  '....VRRCCCRRV....',
  '.....VRRRRRV.....',
  '...C..VRRRV..C...',
  '.......VRV.......',
  '........C........'
];

const PIXEL_SCALE = 2;
const SMALL_PAD = 4;
const LARGE_PAD = 6;
const SUPER_PAD = 8;

const GRID_COLOR_MAP: Readonly<Record<string, string>> = {
  V: DAWN_PALETTE.void,
  S: DAWN_PALETTE.slate,
  C: DAWN_PALETTE.cream,
  R: DAWN_PALETTE.crimson
};

interface BakedGemPair {
  readonly a: HTMLCanvasElement;
  readonly b: HTMLCanvasElement;
}

class DawnXpGemSpriteCache {
  private smallPair: BakedGemPair | null = null;
  private largePair: BakedGemPair | null = null;
  private superPair: BakedGemPair | null = null;

  getPair(tier: 'small' | 'large' | 'super'): BakedGemPair | null {
    if (tier === 'small' && this.smallPair) return this.smallPair;
    if (tier === 'large' && this.largePair) return this.largePair;
    if (tier === 'super' && this.superPair) return this.superPair;
    if (typeof document === 'undefined') return null;

    const a =
      tier === 'small'
        ? bakePixelGemCanvas(SMALL_XP_GEM_GRID_A, SMALL_PAD, 'rgba(243, 215, 191, 0.16)', false)
        : tier === 'large'
          ? bakePixelGemCanvas(LARGE_XP_GEM_GRID_A, LARGE_PAD, 'rgba(243, 215, 191, 0.20)', false)
          : bakePixelGemCanvas(SUPER_XP_GEM_GRID_A, SUPER_PAD, 'rgba(242, 80, 110, 0.28)', true);
    const b =
      tier === 'small'
        ? bakePixelGemCanvas(SMALL_XP_GEM_GRID_B, SMALL_PAD, 'rgba(243, 215, 191, 0.22)', false)
        : tier === 'large'
          ? bakePixelGemCanvas(LARGE_XP_GEM_GRID_B, LARGE_PAD, 'rgba(243, 215, 191, 0.26)', false)
          : bakePixelGemCanvas(SUPER_XP_GEM_GRID_B, SUPER_PAD, 'rgba(242, 80, 110, 0.36)', true);

    if (!a || !b) return null;
    const pair: BakedGemPair = { a, b };
    if (tier === 'small') this.smallPair = pair;
    else if (tier === 'large') this.largePair = pair;
    else this.superPair = pair;
    return pair;
  }

  reset(): void {
    this.smallPair = null;
    this.largePair = null;
    this.superPair = null;
  }
}

const gemSpriteCache = new DawnXpGemSpriteCache();

export function resetXpGemCacheForTesting(): void {
  gemSpriteCache.reset();
}

function bakePixelGemCanvas(
  grid: readonly string[],
  pad: number,
  haloColor: string,
  hasInnerCrimsonRing: boolean
): HTMLCanvasElement | null {
  const rows = grid.length;
  const cols = grid[0].length;
  const w = cols * PIXEL_SCALE + pad * 2;
  const h = rows * PIXEL_SCALE + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const gctx = canvas.getContext('2d');
  if (!gctx) return null;

  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2) - 1;
  const haloR = Math.round(Math.min(w, h) * 0.44);

  // Halo suave en paleta oficial detrás del cristal
  gctx.fillStyle = haloColor;
  gctx.beginPath();
  gctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  gctx.fill();

  if (hasInnerCrimsonRing) {
    gctx.fillStyle = 'rgba(243, 215, 191, 0.24)';
    gctx.beginPath();
    gctx.arc(cx, cy, Math.round(haloR * 0.62), 0, Math.PI * 2);
    gctx.fill();
  }

  // Bloques pixel-art enteros 2x sin suavizado
  gctx.imageSmoothingEnabled = false;
  for (let r = 0; r < rows; r++) {
    const row = grid[r];
    for (let c = 0; c < cols; c++) {
      const ch = row[c];
      const color = GRID_COLOR_MAP[ch];
      if (!color) continue;
      gctx.fillStyle = color;
      gctx.fillRect(pad + c * PIXEL_SCALE, pad + r * PIXEL_SCALE, PIXEL_SCALE, PIXEL_SCALE);
    }
  }

  return canvas;
}

/**
 * Dibuja todas las gemas de experiencia en el suelo con estética pixel-art 2x:
 * - Cristales facetados crema luminosos (#F3D7BF) con sombra en suelo y levitación suave.
 * - Gemas grandes con corazón carmesí (#F2506E) y destellos ✦ alternados.
 * - Super-Gema reliquia carmesí/crema con anillo pulsante en el suelo.
 * - Estela pixelada tipo cometa al ser atraídas por el imán del jugador.
 */
export function drawXpGems(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const gems = state.gems;
  if (gems.length === 0) return;

  const smallPair = gemSpriteCache.getPair('small');
  const largePair = gemSpriteCache.getPair('large');
  const superPair = gemSpriteCache.getPair('super');

  if (smallPair && largePair && superPair) {
    const t = state.elapsedSeconds;
    const p = state.player;
    const smallHalfW = smallPair.a.width / 2;
    const smallHalfH = smallPair.a.height / 2;
    const largeHalfW = largePair.a.width / 2;
    const largeHalfH = largePair.a.height / 2;
    const superHalfW = superPair.a.width / 2;
    const superHalfH = superPair.a.height / 2;

    ctx.imageSmoothingEnabled = false;

    // 1. Sombras discretas en el suelo (batcheadas en un único fillStyle)
    ctx.fillStyle = 'rgba(37, 33, 48, 0.56)';
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      const sx = g.x - camX;
      const sy = g.y - camY;
      if (sx < -26 || sx > width + 26 || sy < -26 || sy > height + 26) continue;
      const sw = g.superGem ? 16 : g.large ? 10 : 8;
      const sh = g.superGem ? 4 : 3;
      const yOff = g.superGem ? 13 : g.large ? 10 : 7;
      ctx.fillRect(Math.round(sx - sw / 2), Math.round(sy + yOff), sw, sh);
    }

    // 2. Estelas pixeladas de gemas magnetizadas volando hacia el Héroe
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      if (!g.magnetized) continue;
      const sx = g.x - camX;
      const sy = g.y - camY;
      if (sx < -26 || sx > width + 26 || sy < -26 || sy > height + 26) continue;
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) continue;
      const ux = dx / d;
      const uy = dy / d;
      ctx.fillStyle = g.superGem ? DAWN_PALETTE.crimson : XP_GEM_FILL_COLOR;
      ctx.fillRect(Math.round(sx - ux * 7 - 2), Math.round(sy - uy * 7 - 2), 4, 4);
      ctx.fillRect(Math.round(sx - ux * 13 - 1), Math.round(sy - uy * 13 - 1), 2, 2);
    }

    // 3. Sprites pixel-art 2x con flotación suave y centelleo orgánico por ID
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      const sx = g.x - camX;
      const sy = g.y - camY;
      if (sx < -26 || sx > width + 26 || sy < -26 || sy > height + 26) continue;

      const phase = t * 3.8 + (g.id % 11) * 0.57;
      const bobY = g.magnetized ? 0 : Math.round(Math.sin(phase) * (g.superGem ? 2.2 : 1.4));
      const twinkleFrame = ((Math.floor(t * 3.2) + g.id) & 1) === 1;

      if (g.superGem) {
        // Anillo rúnico pulsante en el suelo bajo la Super-Gema
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.4);
        ctx.strokeStyle = pulse > 0.5 ? DAWN_PALETTE.crimson : XP_GEM_FILL_COLOR;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.45 + pulse * 0.35;
        ctx.beginPath();
        ctx.arc(Math.round(sx), Math.round(sy + 11), 11 + pulse * 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        const img = twinkleFrame ? superPair.b : superPair.a;
        ctx.drawImage(img, Math.round(sx - superHalfW), Math.round(sy - superHalfH + bobY));
      } else if (g.large) {
        const img = twinkleFrame ? largePair.b : largePair.a;
        ctx.drawImage(img, Math.round(sx - largeHalfW), Math.round(sy - largeHalfH + bobY));
      } else {
        const img = twinkleFrame ? smallPair.b : smallPair.a;
        ctx.drawImage(img, Math.round(sx - smallHalfW), Math.round(sy - smallHalfH + bobY));
      }
    }
    return;
  }

  // Fallback batched (entornos headless sin contexto 2D offscreen) usando #252130, #F2506E y #F3D7BF
  ctx.fillStyle = DAWN_PALETTE.void;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    const sx = g.x - camX;
    const sy = g.y - camY;
    if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
    const half = g.superGem ? 8 : g.large ? 6 : 4.5;
    ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
  }

  ctx.fillStyle = DAWN_PALETTE.crimson;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    if (!g.superGem) continue;
    const sx = g.x - camX;
    const sy = g.y - camY;
    if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
    ctx.fillRect(sx - 7, sy - 7, 14, 14);
  }

  ctx.fillStyle = XP_GEM_FILL_COLOR;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    const sx = g.x - camX;
    const sy = g.y - camY;
    if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
    const half = g.superGem ? 4 : g.large ? 5 : 3.5;
    ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
  }
}

/**
 * Capa emisiva sutil dibujada DESPUÉS del velo nocturno (`drawNightHaloFast`):
 * hace que los cristales de XP centelleen suavemente en la penumbra (especialmente gemas grandes
 * y Super-Gemas) para que el jugador siempre detecte pilas de experiencia valiosas sin romper
 * la atmósfera oscura.
 */
export function drawXpGemNightGlints(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const gems = state.gems;
  if (gems.length === 0) return;

  const t = state.elapsedSeconds;
  const tick = Math.floor(t * 4.5);

  // Pasada 1: destellos luminosos crema (#F3D7BF)
  ctx.fillStyle = XP_GEM_FILL_COLOR;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    const sx = Math.round(g.x - camX);
    const sy = Math.round(g.y - camY);
    if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

    const bobY = g.magnetized ? 0 : Math.round(Math.sin(t * 3.8 + (g.id % 11) * 0.57) * (g.superGem ? 2.2 : 1.4));
    const py = sy + bobY;

    if (g.superGem) {
      // Cruz destellante de la Super-Gema visible incluso en la oscuridad
      ctx.fillRect(sx - 1, py - 5, 2, 10);
      ctx.fillRect(sx - 5, py - 1, 10, 2);
    } else if (g.large) {
      ctx.fillRect(sx - 1, py - 2, 2, 4);
      if (((tick + g.id) & 3) === 0) {
        ctx.fillRect(sx - 3, py - 1, 6, 2);
      }
    } else if (((tick + g.id) & 1) === 0) {
      ctx.fillRect(sx - 1, py - 2, 2, 2);
    }
  }

  // Pasada 2: baliza carmesí (#F2506E) en Super-Gemas y corazón de gemas grandes
  ctx.fillStyle = DAWN_PALETTE.crimson;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    if (!g.superGem && !g.large) continue;
    const sx = Math.round(g.x - camX);
    const sy = Math.round(g.y - camY);
    if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

    const bobY = g.magnetized ? 0 : Math.round(Math.sin(t * 3.8 + (g.id % 11) * 0.57) * (g.superGem ? 2.2 : 1.4));
    const py = sy + bobY;

    if (g.superGem) {
      ctx.fillRect(sx - 3, py - 3, 2, 2);
      ctx.fillRect(sx + 1, py - 3, 2, 2);
      ctx.fillRect(sx - 3, py + 1, 2, 2);
      ctx.fillRect(sx + 1, py + 1, 2, 2);
    } else {
      ctx.fillRect(sx - 1, py, 2, 2);
    }
  }
}
