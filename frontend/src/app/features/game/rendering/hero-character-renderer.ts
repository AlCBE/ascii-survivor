import {
  BulletState,
  DAWN_PALETTE,
  EnemyState,
  GameState,
  HeroId,
  MageElement
} from '../models/game.models';

/**
 * Paleta estricta de 5 colores oficiales (docs/PIXEL_ART_STYLE_GUIDE.md):
 *   V = #252130 (void contorno / sombras)
 *   S = #2B3346 (slate abrigo comandante / banda / sombra facial 20MTD)
 *   G = #57705D (sage faja / piel retrato 20MTD / raíces Naturaleza)
 *   C = #F3D7BF (cream cuello / charreteras / cordón / brillos)
 *   R = #F2506E (crimson melena pelirroja / fuego dragón / acento)
 */
const PIXEL_CHAR_COLOR: Readonly<Record<string, string>> = {
  V: DAWN_PALETTE.void,
  S: DAWN_PALETTE.slate,
  G: DAWN_PALETTE.sage,
  C: DAWN_PALETTE.cream,
  R: DAWN_PALETTE.crimson
};

// Sprites en partida de Ishamel (25×30 en 1×, renderizados a escala entera 2× igual que hero_0..2)
const ISHAMEL_FRAME_0: readonly string[] = [
  '........VVVVVVV..........',
  '.......VRRRRRRRV.........',
  '......VRRRRRRRRRV........',
  '.....VRRSSSSRSSRRV.......',
  '....VRRRSSSSRRRCRRV......',
  '....VRRRCCCCCCCCRRV......',
  '...VRRRRCVCCVCVCRRV......',
  '...VRRRRCVCCCCVCRRV......',
  '...VRRRRCGCCCCCGRRV......',
  '...VRRRRRVCCCCVRRRV......',
  '....VRRRVVCCCCVVRRV......',
  '..VVVVVVVSSSSSSVVVVVVV...',
  '.VCCCCCSVSSCCSSVSCCCCCV..',
  '.VCSCSCSVSSCCSSVSCSCSCV..',
  '.VVSSSSVSCCSSCCSVSSSSVV..',
  '..VSSSSVSCSCSSCSVSSSSV...',
  '..VSSSVVSCCCCCCSVVSSSV...',
  '..VSSSVVSSGSSGSSVVSSSV...',
  '..VSSSVVGGGGGGGGVVSSSV...',
  '..VSRSVVGGGGGGGGVVSRSV...',
  '..VRRVVVSSSSSSSSVVVRRV...',
  '...VV..VSSSVVSSSV..VV....',
  '.......VSSSVVSSSV........',
  '.......VSSSVVSSSV........',
  '.......VVSVV.VVSVV.......',
  '.......VVVV..VVVV........',
  '.......VSVV..VSVV........',
  '.......VVVV..VVVV........',
  '.........................',
  '.........................'
];

const ISHAMEL_FRAME_1: readonly string[] = [
  '........VVVVVVV..........',
  '.......VRRRRRRRV.........',
  '......VRRRRRRRRRV........',
  '.....VRRSSSSRSSRRV.......',
  '....VRRRSSSSRRRCRRV......',
  '....VRRRCCCCCCCCRRV......',
  '...VRRRRCVCCVCVCRRV......',
  '...VRRRRCVCCCCVCRRV......',
  '...VRRRRCGCCCCCGRRV......',
  '...VRRRRRVCCCCVRRRV......',
  '..VVRRRRVVCCCCVVRRVV.....',
  '.VVVVVVVVSSSSSSVVVVVVV...',
  '.VCCCCCSVSSCCSSVSCCCCCV..',
  '.VCSCSCSVSSCCSSVSCSCSCV..',
  '.VVSSSSVSCCSSCCSVSSSSVV..',
  '..VSSSSVSCSCSSCSVSSSSV...',
  '..VSSSVVSCCCCCCSVVSSSV...',
  '..VSRSVVSSGSSGSSVVSSSV...',
  '..VRRVVVGGGGGGGGVVSSSV...',
  '...VV..VGGGGGGGGVVSRSV...',
  '.......VSSSSSSSSVVVRRV...',
  '......VSSSV..VSSSV.VV....',
  '.....VSSSV....VSSSV......',
  '.....VVSVV....VVSVV......',
  '.....VVVV......VVVV......',
  '.....VSVV......VSVV......',
  '.....VVVV......VVVV......',
  '.........................',
  '.........................',
  '.........................'
];

const ISHAMEL_FRAME_2: readonly string[] = [
  '........VVVVVVV..........',
  '.......VRRRRRRRV.........',
  '......VRRRRRRRRRV........',
  '.....VRRSSSSRSSRRV.......',
  '....VRRRSSSSRRRCRRV......',
  '....VRRRCCCCCCCCRRV......',
  '...VRRRRCVCCVCVCRRV......',
  '...VRRRRCVCCCCVCRRV......',
  '...VRRRRCGCCCCCGRRV......',
  '...VRRRRRVCCCCVRRRV......',
  '....VRRRVVCCCCVVRRVV.....',
  '..VVVVVVVSSSSSSVVVVVVVV..',
  '.VCCCCCSVSSCCSSVSCCCCCV..',
  '.VCSCSCSVSSCCSSVSCSCSCV..',
  '.VVSSSSVSCCSSCCSVSSSSVV..',
  '..VSSSSVSCSCSSCSVSSSSV...',
  '..VSSSVVSCCCCCCSVVSSSV...',
  '..VSSSVVSSGSSGSSVVSRSV...',
  '..VSSSVVGGGGGGGGVVRRVV...',
  '..VSRSVVGGGGGGGG..VV.....',
  '..VRRVVVSSSSSSSS.........',
  '...VV...VSSSVVSSSV.......',
  '.........VSSSVVSSSV......',
  '.........VVSVV.VVSVV.....',
  '.........VVVV..VVVV......',
  '.........VSVV..VSVV......',
  '.........VVVV..VVVV......',
  '.........................',
  '.........................',
  '.........................'
];

// Retratos busto estilo 20 Minutes Till Dawn (piel sage #57705D, sombra angular #2B3346, planos duros)
export const ISHAMEL_PORTRAIT_GRID: readonly string[] = [
  '................................',
  '...........RRRRRRRRRRR..........',
  '.........RRRRRRRRRRRRRRR........',
  '.......RRRRRVRSSSSSRRRRRR.......',
  '......RRRRRSSSSRRRRRSRRRRR......',
  '.....RRRRSSSRRRRRRRRRRRRRRR.....',
  '....RRRRRRRVGGGGGGGGRRRRRRRR....',
  '...RRRRRRRVGGGGGGGGGGRRRRRRRR...',
  '...RRRRRRVGGGGGGGGGGSSRRRRRRR...',
  '..RRRRRRRVGGVVVGGVVVGGSRRRRRRR..',
  '..RRRRRRRVGGVCGGRVCGGGSRRRRRRR..',
  '..RRRRRRRVGGGGGGSGGGGSSRRRRRRR..',
  '..RRRRRRRVGGGGGGSSGGGSSRRRRRRR..',
  '..RRRRRRVGGGGGGGGSGGSSSRRRRRRR..',
  '.RRRRRRRVGGGGGVVVSGGSSSRRRRRRRR.',
  '.RRRRRRRVGGGGGGGGGGSSSVRRRRRRRR.',
  '.RRRRRRRVGGSSSSSSGGSSVVRRRRRRRR.',
  '..RRRRR..VVVVSSSSSVVVV..RRRRRR..',
  '..RRRR..VVSSCCSSSSCCSVV..RRRR...',
  '...RR..VSCSCCSSSSCCSSCSV..RR....',
  '......VSSCSSSSCCSSSCSSCSV.......',
  '.....VCCCSSCSSSCCSSCSSCCCV......',
  '....VCCCSCSSSSCCSSSSCSSCCCV.....',
  '...VCCCCSSSSSSCSCSSSSCCCCCCV....',
  '...VSSSSSSCCSSSSSCCSSSSSSSSV....',
  '..VSSSSSSSCCCSSSSSSCCSSSSSSSV...',
  '..VSSSSSSGGGCCSSSGGGGGSSSSSSV...',
  '..VSSSSSSGGGGGGGGGGGGGSSSSSSV...',
  '..VSSSSSVGGGGGGGGGGGGGVSSSSSV...',
  '..VVVVVVVSSSSSSSSSSSSSVVVVVVV...',
  '................................',
  '................................'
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

const ISHAMEL_FRAMES = [ISHAMEL_FRAME_0, ISHAMEL_FRAME_1, ISHAMEL_FRAME_2] as const;

class HeroCharacterSpriteCache {
  private readonly spriteCache = new Map<string, HTMLCanvasElement | null>();
  private readonly portraitUrlCache = new Map<HeroId, string | null>();

  getIshamelSprite(frameIndex: number, variant: 'normal' | 'flash'): HTMLCanvasElement | null {
    const safeIdx = ((frameIndex % ISHAMEL_FRAMES.length) + ISHAMEL_FRAMES.length) % ISHAMEL_FRAMES.length;
    const key = `ishamel:${safeIdx}:${variant}`;
    if (this.spriteCache.has(key)) {
      return this.spriteCache.get(key) ?? null;
    }
    const baked = bakeGrid(ISHAMEL_FRAMES[safeIdx], variant === 'flash');
    this.spriteCache.set(key, baked);
    return baked;
  }

  getPortraitDataUrl(heroId: HeroId): string | null {
    if (this.portraitUrlCache.has(heroId)) {
      return this.portraitUrlCache.get(heroId) ?? null;
    }
    const grid = heroId === 'ishamel' ? ISHAMEL_PORTRAIT_GRID : MAGE_PORTRAIT_GRID;
    const canvas = bakeGrid(grid, false);
    const url = canvas ? safeToDataUrl(canvas) : null;
    this.portraitUrlCache.set(heroId, url);
    return url;
  }
}

function safeToDataUrl(canvas: HTMLCanvasElement): string | null {
  try {
    return typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : null;
  } catch {
    return null;
  }
}

function bakeGrid(grid: readonly string[], flash: boolean): HTMLCanvasElement | null {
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
      const color =
        flash && ch !== 'V' ? DAWN_PALETTE.cream : PIXEL_CHAR_COLOR[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

const heroCache = new HeroCharacterSpriteCache();

/** Renderiza el sprite pixel-art 2× de Ishamel en partida (pelirroja + capa/uniforme de comandante). */
export function drawIshamelHeroSprite(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  walkBeat: number,
  isMoving: boolean,
  facingLeft: boolean,
  tiltRad: number,
  flash: boolean
): boolean {
  const frameIdx = isMoving ? walkBeat % 3 : 0;
  const sprite = heroCache.getIshamelSprite(frameIdx, flash ? 'flash' : 'normal');
  if (!sprite) {
    return false;
  }
  const scale = 2;
  const drawW = sprite.width * scale;
  const drawH = sprite.height * scale;
  const rx = Math.round(sx);
  const ry = Math.round(sy);
  const dx = -Math.round(drawW * 0.5);
  const dy = -Math.round(drawH * 0.62);

  ctx.imageSmoothingEnabled = false;
  if (!facingLeft && tiltRad === 0) {
    ctx.drawImage(sprite, rx + dx, ry + dy, drawW, drawH);
    return true;
  }
  ctx.save();
  ctx.translate(rx, ry);
  if (tiltRad !== 0) ctx.rotate(tiltRad);
  if (facingLeft) ctx.scale(-1, 1);
  ctx.drawImage(sprite, dx, dy, drawW, drawH);
  ctx.restore();
  return true;
}

/** Devuelve el retrato pixel-art estilo 20MTD como data URL para las tarjetas de selección. */
export function getHeroPortraitDataUrl(heroId: HeroId): string | null {
  return heroCache.getPortraitDataUrl(heroId);
}

/** Silueta pixel-art de dragón de fuego para las balas de Ishamel (100% daño de bala al impactar). */
export function drawDragonBullet(
  ctx: CanvasRenderingContext2D,
  bullet: BulletState,
  camX: number,
  camY: number,
  elapsedSeconds: number
): void {
  const sx = Math.round(bullet.x - camX);
  const sy = Math.round(bullet.y - camY);
  const angle = Math.atan2(bullet.vy, bullet.vx);
  const wingFlap = Math.sin(elapsedSeconds * 26 + bullet.id * 1.7) > 0 ? 1 : -1;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);

  // Sombra/contorno void
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fillRect(-13, -4, 22, 8);
  ctx.fillRect(-7, wingFlap > 0 ? -10 : -8, 9, wingFlap > 0 ? 20 : 16);

  // Cola ondulada de fuego
  const tailY = Math.sin(elapsedSeconds * 22 + bullet.id) * 2;
  ctx.fillStyle = DAWN_PALETTE.crimson;
  ctx.fillRect(-16, Math.round(tailY) - 2, 6, 4);
  ctx.fillRect(-20, Math.round(-tailY) - 1, 4, 2);

  // Alas + cuerpo del dragón
  ctx.fillStyle = DAWN_PALETTE.crimson;
  ctx.fillRect(-10, -3, 18, 6);
  ctx.fillRect(-5, wingFlap > 0 ? -9 : -7, 6, 4);
  ctx.fillRect(-5, wingFlap > 0 ? 5 : 3, 6, 4);

  // Hocico, cresta y ojo crema brillante
  ctx.fillStyle = DAWN_PALETTE.cream;
  ctx.fillRect(6, -3, 6, 6);
  ctx.fillRect(11, -1, 3, 2);
  ctx.fillRect(3, -5, 3, 2);
  ctx.fillRect(-2, -1, 7, 2);

  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fillRect(8, -2, 2, 2);
  ctx.restore();
}

/** Estelas lineales de fuego dejadas por Ishamel (100% daño de invocación, al volar y al rebotar). */
export function drawFireTrails(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const trails = state.fireTrails;
  if (trails.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  const t = state.elapsedSeconds;

  for (let i = 0; i < trails.length; i++) {
    const seg = trails[i];
    const x1 = seg.x1 - camX;
    const y1 = seg.y1 - camY;
    const x2 = seg.x2 - camX;
    const y2 = seg.y2 - camY;
    const minX = Math.min(x1, x2) - 24;
    const maxX = Math.max(x1, x2) + 24;
    const minY = Math.min(y1, y2) - 24;
    const maxY = Math.max(y1, y2) + 24;
    if (maxX < 0 || minX > width || maxY < 0 || minY > height) continue;

    const lifeRatio = Math.max(0.08, seg.life / Math.max(0.01, seg.maxLife));

    // Marca de ceniza/quemadura en el suelo
    ctx.globalAlpha = 0.32 * lifeRatio;
    ctx.strokeStyle = DAWN_PALETTE.void;
    ctx.lineWidth = seg.halfWidth * 1.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Línea de fuego carmesí (moderada para no tapar orbes enemigos)
    ctx.globalAlpha = 0.42 * lifeRatio;
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = Math.max(4, seg.halfWidth * 0.95);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Chispas pixeladas crema danzando sobre la estela
    const len = Math.hypot(x2 - x1, y2 - y1);
    const sparkCount = Math.min(8, Math.max(1, Math.floor(len / 36)));
    ctx.globalAlpha = 0.72 * lifeRatio;
    ctx.fillStyle = DAWN_PALETTE.cream;
    for (let s = 0; s < sparkCount; s++) {
      const f = (s + 0.5) / sparkCount;
      const fx = x1 + (x2 - x1) * f;
      const fy = y1 + (y2 - y1) * f - Math.abs(Math.sin(t * 11 + seg.id + s * 2.1)) * 6;
      ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 2, 2);
    }
  }
  ctx.restore();
}

/** Zonas de Raíces del Pantano (Naturaleza — Mago Errante) en verde salvia oficial #57705D. */
export function drawRootZones(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const roots = state.rootZones;
  if (roots.length === 0) return;

  ctx.save();
  for (let i = 0; i < roots.length; i++) {
    const z = roots[i];
    const sx = z.x - camX;
    const sy = z.y - camY;
    if (sx < -z.radius - 20 || sx > width + z.radius + 20 || sy < -z.radius - 20 || sy > height + z.radius + 20) {
      continue;
    }

    const lifeRatio = Math.max(0.1, z.life / Math.max(0.01, z.maxLife));
    ctx.globalAlpha = 0.24 * lifeRatio;
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius, 0, Math.PI * 2);
    ctx.fill();

    // Zarzas radiales pixeladas en #57705D + espinas #252130
    ctx.globalAlpha = 0.78 * lifeRatio;
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * Math.PI * 2 + (i * 0.45);
      for (let step = 1; step <= 6; step++) {
        const dist = (z.radius * step) / 6;
        const wiggle = Math.sin(step * 1.6 + b) * 4;
        const rx = Math.round(sx + Math.cos(a) * dist - Math.sin(a) * wiggle);
        const ry = Math.round(sy + Math.sin(a) * dist + Math.cos(a) * wiggle);
        ctx.fillStyle = step % 2 === 0 ? DAWN_PALETTE.void : DAWN_PALETTE.sage;
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
      }
    }

    // Esporas crema discretas
    ctx.fillStyle = DAWN_PALETTE.cream;
    for (let k = 0; k < 5; k++) {
      const ka = k * 1.3 + state.elapsedSeconds * 0.6;
      const kd = z.radius * (0.35 + (k % 3) * 0.22);
      ctx.fillRect(Math.round(sx + Math.cos(ka) * kd), Math.round(sy + Math.sin(ka) * kd), 2, 2);
    }
  }
  ctx.restore();
}

/** Enredadera visual en los pies de un enemigo inmovilizado por Naturaleza. */
export function drawEnemyRootOverlay(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyState,
  sx: number,
  sy: number
): void {
  if (enemy.rootTimer <= 0) return;
  const rx = Math.round(sx);
  const ry = Math.round(sy + enemy.radius * 0.55);
  ctx.fillStyle = DAWN_PALETTE.sage;
  ctx.fillRect(rx - 10, ry - 2, 20, 4);
  ctx.fillRect(rx - 12, ry - 5, 4, 5);
  ctx.fillRect(rx + 8, ry - 5, 4, 5);
  ctx.fillStyle = DAWN_PALETTE.cream;
  ctx.fillRect(rx - 2, ry - 1, 4, 2);
}

/** Dibuja la cría dragón y las dagas espectrales orbitales (paleta estricta de 5 colores). */
export function drawNewSummonsOrbitals(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const p = state.player;
  if ((p.upgrades.dragon_egg ?? 0) > 0) {
    const dx = Math.round(p.x + Math.cos(p.babyDragonAngle) * 44 - camX);
    const dy = Math.round(p.y + Math.sin(p.babyDragonAngle) * 44 - camY);
    const isElder = (p.upgrades.elder_dragon ?? 0) > 0;
    const wing = Math.sin(state.elapsedSeconds * 16) > 0 ? -2 : 0;
    const s = isElder ? 1.35 : 1;
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(dx - Math.round(7 * s), dy - Math.round(5 * s), Math.round(14 * s), Math.round(10 * s));
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(dx - Math.round(5 * s), dy - Math.round(3 * s), Math.round(10 * s), Math.round(6 * s));
    ctx.fillRect(dx - Math.round(4 * s), dy + wing - Math.round(7 * s), Math.round(4 * s), Math.round(4 * s));
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(dx + Math.round(3 * s), dy - 2, 3, 3);
  }
  if ((p.upgrades.errant_daggers ?? 0) > 0) {
    const count = (p.upgrades.soul_choir ?? 0) > 0 ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const a = p.daggerAngle + (i * Math.PI * 2) / count;
      const gx = Math.round(p.x + Math.cos(a) * 34 - camX);
      const gy = Math.round(p.y + Math.sin(a) * 34 - camY);
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(gx - 3, gy - 5, 6, 10);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(gx - 2, gy - 4, 4, 6);
      ctx.fillStyle = DAWN_PALETTE.sage;
      ctx.fillRect(gx - 1, gy + 2, 2, 3);
    }
  }
}

/** Aviso visual (0.7s) antes de que el Mago Errante lance su siguiente conjuro elemental. */
export function drawMageElementTelegraph(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  state: Readonly<GameState>
): void {
  const p = state.player;
  const el: MageElement | null = p.heroId === 'mage' ? p.pendingMageElement : null;
  if (!el) return;

  const color =
    el === 'fire'
      ? DAWN_PALETTE.crimson
      : el === 'nature'
        ? DAWN_PALETTE.sage
        : DAWN_PALETTE.cream;
  const orbitA = state.elapsedSeconds * 8.5;
  const ox = Math.round(sx + Math.cos(orbitA) * 24);
  const oy = Math.round(sy - 16 + Math.sin(orbitA) * 6);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fillRect(ox - 4, oy - 4, 8, 8);
  ctx.fillStyle = color;
  ctx.fillRect(ox - 3, oy - 3, 6, 6);
  ctx.fillStyle = DAWN_PALETTE.cream;
  ctx.fillRect(ox - 1, oy - 1, 2, 2);
  ctx.restore();
}
