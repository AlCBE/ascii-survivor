import { DAWN_PALETTE, HeroId } from '../models/game.models';

/**
 * Retratos y sprite inicial mínimo para el selector de Home.
 * Vive aislado de hero-character-renderer.ts / eclipse-sprites.ts / mage-sprites.ts
 * para mantener ~3.800 líneas de sprites in-game fuera del bundle inicial (lazy en /play).
 */
const PORTRAIT_PIXEL_COLOR: Readonly<Record<string, string>> = {
  V: DAWN_PALETTE.void,
  S: DAWN_PALETTE.slate,
  G: DAWN_PALETTE.sage,
  C: DAWN_PALETTE.cream,
  R: DAWN_PALETTE.crimson
};

export const ISHAMEL_SPRITE_0: readonly string[] = [
  '..............................',
  '.............VVVVVVV..........',
  '...........VVRRRRRRSVV........',
  '..........VSRRRSSSSSSVV.......',
  '..........VRRRSSSRRRRRVV......',
  '.........VRRRSSRRRRRSRRV......',
  '.........VRRSSRCRRRRSRCRV.....',
  '........VRRRVSRRRSRSCSRRV.....',
  '........VRRRVRRRSCSCCCSRV.....',
  '.......VRRRSSRSVVVCCVVVRV.....',
  '.....VVRRRRVCRSCVCCCVCVV......',
  '..VVVRRSRRSVCRSCSCCCSCVV......',
  '...VRVVRRRSSVRSCCCCCCCVRV.....',
  '....VRRRRSSSVVVCCCCCCVVRV.....',
  '...VRRRRRSSSVSSVSCCCVVSV......',
  '..VRRSSRSSVVVVSCVVVVCVV.......',
  '..VRSSRRSVVCCCVSVVCSVCCV......',
  '..VRVSRSSVCCCVSSCVVSSVCV......',
  '...V.VSSSSVVVSVSSCCCCVV.......',
  '.....VSVSVSSSVVSCSSVSVV.......',
  '.....VSVSSSSVVSSSCCCCVSV......',
  '......V.VVSSVSVSVSSVVVSV......',
  '........VCCCVVSSGSGGVVCCV.....',
  '........VSSSVGGGSGGSCVVSV.....',
  '........VCCCVSSCVVVVCVVCV.....',
  '........VCCVSSCSSSSSVCVCV.....',
  '.........VVVSSCVSVVSVCVV......',
  '........VSSSSCVSSVSSSVCV......',
  '........VSSSSCVSVVSSVVCV......',
  '.......VSSSSCVVVVVVVVVCV......',
  '........VCSSCVSVVVSSSVCV......',
  '.........VCCVVVV.VVVVVV.......',
  '...........VVSV..VSSV.........',
  '...........VSSS..VSSV.........',
  '..........VSSVV..VSSSV........',
  '..........VSSSV..VVVVV........',
  '..............................'
];

export const MAGE_PORTRAIT_GRID: readonly string[] = [
  '................................',
  '..............VVVV..............',
  '.............VSSSSV.............',
  '............VSSSSSSV............',
  '...........VSSSSSSSVV...........',
  '..........VSSSSSSSSVV...........',
  '.........VSSSSSSSSSSV...........',
  '.......VVSSSSSSSSSSSVV..........',
  '.....VVSSSSSSSSSSSSSSSVV........',
  '...VVSSSSSSSSSSSSSSSSSSSVV......',
  '..VSSSSSSVVVVVVVVVVVVSSSSSV.....',
  '..VVVVVVVCCCCCCCCCCCCVVVVVV.....',
  '......VVGGGCCGGGGGGSSVV.........',
  '.....VVGGGGGGGGGGGGSSSVV........',
  '.....VGGGGVVVGGGVVVSSSSV........',
  '.....VGGGGVRGGRGVRGSSSSV........',
  '.....VGGGGGGGGGSGGGSSSSV........',
  '.....VGGGGGGGGSSGGGSSSSV........',
  '.....VVGGGGGGGGGGGGSSVV.........',
  '......VVGGGGSSSSGGGSVV..........',
  '.......VVVSSSSSSSSVVV...........',
  '......VSSVVVCCCCVVVSSV..........',
  '.....VSSSSSVCCCCVSSSSSV.........',
  '....VSSSSSSSVCCVSSSSSSSV........',
  '...VSSSSSSCCVCCVCCSSSSSSV.......',
  '...VSSSSSSSCCVVCCCSSSSSSV.......',
  '..VSSSSSSSSSSVVSSSSSSSSSSV......',
  '..VSSSSSSSSSSGGSSSSSSSSSSV......',
  '..VSSSSSSSVVGGGGGVVSSSSSSV......',
  '..VVVVVVVVVSSSSSSSSVVVVVVV......',
  '................................',
  '................................'
];

// Retrato 52x44 para el selector del menú: Véspera izq. + Aurel der. hombro con hombro
export const ECLIPSE_PORTRAIT_GRID: readonly string[] = [
  '....................................................',
  '....................................................',
  '...................................CCCRCCC..........',
  '..................................CC.....CC.........',
  '...................................CCCCCCC..........',
  '....................................................',
  '............................VV.....VVVVVVV...V......',
  '...........VV........V......VCV...VCCCCCCCV.VCV.....',
  '..........VSV........VVV....VCCVVVCCCCCCCCCVCCV.....',
  '.........VVS.VVVVVV..VSVV....VCCVCCCCCCVVVVCVCV..VV.',
  '.........VSVVCCCCCCVVVVSV...VCCCCVCCCVVCCCCVCVV.VCV.',
  '.........VVSVVCCCCCCCCVVVV...VCCCVCCVCCCCCCCVV..VCV.',
  '.........VVVVVCCCCCCCCCVVCV...VVCVCVCCCCCVCCCV.VCCV.',
  '........VCVVVCCCCCCCCCCVCCV....VGCCVCCCCVVVCCVVVCSCV',
  '........VCCVCCCCCCCCCCCCVCCV..VCCCVCCCCVVVVVCCVCCSCV',
  '........VCCCCCCCCCCCCCCCVCCCVVVCCCVCVVVVVVRVCCVCCCV.',
  '.......VCCCCCCCCCCCCCCCCVCCCCVCCCVCVVVVVVVRVCCVCCV..',
  '.......VCCCCCCVVVCCCVVCCVCCCCVCCCVCVCCCCCCCVCVCCSCV.',
  '......VCCCCCCCVCVCCCVCCVCCCCVCCCVCCCCCCCCCCVCVSCCV..',
  '......VCCCCCCCCCVCCCVCCVCCCCVCCCVCCCVCCCCCVCCVCSV...',
  '.......VCCCCCCCCCCCCCCCCVSSCSVCCVCCCCVVVVVCCVSSCCV..',
  '........VCCCCCCCCCCCCVCVVCCSSCVCCVCCCVCCGVVVSCSCV...',
  '......VV.VVCVCVVCCCVVCV..VVSCSSVVCVCCCVCCVCVSSCV....',
  '.....VSSV..VVVVCVVVV.V.V...VVSSVRCCVCCVVVCCRVSV.....',
  '....VSSVSVVSVSVCSRVSVSVSV....VVCCRCVCCVCCCCVCV......',
  '...VSSVVVVSSSVSSCGCGSVSVV...VVCCCCRVVCVCCCCVCCV.....',
  '...VSVSVVSSSSVSSVGGVSVVVSV.VCCCCCCVVVCVCCCVCCCCVVV..',
  '..VSVSVVSSSVVSVSGGGGVVVVVVVCVCCCCVVCRVCCCCVCCCCVCCV.',
  '..VSVSVSSSV.VVSVGGGGVVVSVCVCCVCCV.VCCRRCCRVVCCVCVV..',
  '..VSVVCSSV..VVSVGGGGVVVSVCCVVVCCVVCCCCCCCCV.VCVVV...',
  '..VV.VCCVV.VVSSVGGGGVVVVCCCVVVCV.VCCCCCCCCCVVCVV....',
  '.....VCCV.VVSSSVGGGGSV.VVVV.VVV..VCCCCCCCCCV.VV.....',
  '......VV.VVVSSVVVVVVVSV......V..VCCCCCCCCCCV........',
  '........VVSSSVSSSSVVVSV........VCCCCCCCCCCCV........',
  '......VVVSSSSVSSSSSVVVSV......VCCCCCCCCCCCV.........',
  '......VVSSSSVVVSSSSSVVSV...VVVCCCCCCCCCCCCV.........',
  '.......VSSSVVVVVSVSSVVSV...VCCCCCCCCCCCCCCV.........',
  '........VSVVVVVVVSVVV.V.....VCCCCCCCCCCCCCCV........',
  '.........VVVVVV.VVVSV........VCCCCCCCCCCCCCV........',
  '.........VVVV....VVSSVVV......VVVVCCCCCCCCCV........',
  '..........VVVV....VSSSSV........VCVCCCCVVVV.........',
  '...........VVV.....VSVV..........VVVVVVCCCV.........',
  '...................VVV.................VVVV.........',
  '....................................................'
];

const portraitUrlCache = new Map<HeroId, string | null>();

export function bakePixelGrid(grid: readonly string[], flash: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const color = flash && ch !== 'V' ? DAWN_PALETTE.cream : PORTRAIT_PIXEL_COLOR[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function safeToDataUrl(canvas: HTMLCanvasElement): string | null {
  try {
    return typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : null;
  } catch {
    return null;
  }
}

export function getHeroPortraitDataUrl(heroId: HeroId): string | null {
  if (portraitUrlCache.has(heroId)) {
    return portraitUrlCache.get(heroId) ?? null;
  }
  const grid =
    heroId === 'ishamel'
      ? ISHAMEL_SPRITE_0
      : heroId === 'eclipse'
        ? ECLIPSE_PORTRAIT_GRID
        : MAGE_PORTRAIT_GRID;
  const canvas = bakePixelGrid(grid, false);
  const url = canvas ? safeToDataUrl(canvas) : null;
  portraitUrlCache.set(heroId, url);
  return url;
}
