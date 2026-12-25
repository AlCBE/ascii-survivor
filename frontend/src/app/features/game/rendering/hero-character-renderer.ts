import {
  BulletState,
  DAWN_PALETTE,
  EnemyState,
  FrostZoneState,
  GameState,
  HeroId,
  MageElement
} from '../models/game.models';
import {
  ECLIPSE_PORTRAIT_GRID
} from './eclipse-sprites';
import {
  DRAGON_BULLET_FRAMES,
  GROUND_BURN_EXTINCTION_SPRITES,
  GROUND_BURN_FRAMES,
  ISHAMEL_SPRITE_FRAMES
} from './ishamel-sprites';
import {
  BOLT_DIAG,
  BOLT_PILLAR,
  BOLT_STAR,
  CHANNEL_CIRCLE,
  FIREBALL_FRAMES,
  FROST_CRACK,
  FROST_SHARD_FRAMES,
  GRIMOIRE_CLOSED,
  GRIMOIRE_FLIP_FRAMES,
  GRIMOIRE_OPEN,
  MAGE_HOLO_GRIDS,
  ROOT_ZONE_SPRITES
} from './mage-sprites';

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

// Pies de Ishamel (30×37, base en y=35 a escala 2×) alineados con hero_0 (pies en sy + 23 px)
const ISHAMEL_FEET_BOTTOM_ROW = 35;
const HERO_FEET_OFFSET_Y = 23;
const DRAGON_FLAP_SEQUENCE = [0, 1, 2, 1] as const;
// Nodos fijos en el mundo (cada 16 px < 38 px de sprite) para evitar saltos/deslizamientos
const TRAIL_NODE_SPACING_PX = 16;
const MAX_TRAIL_NODES_PER_SEGMENT = 36;
const ESTIMATED_DRAGON_SPEED_PX_S = 620;
const FIRE_NODE_BURN_RATIO = 0.56; // ~1.23s de llama activa por punto (de viva → media → fueguito)
const FIRE_NODE_CHAR_SECONDS = 0.54; // ~0.27s de placas agrietadas calientes + ~0.27s de ceniza y humo disipándose

interface TrailNodeState {
  readonly fireLife: number; // 1 → 0 (llama viva → pequeña)
  readonly charLife: number; // 1 → 0 (carbón caliente → suelo normal)
}

export function computeTrailNodeState(segAge: number, maxLife: number, distFromStart: number): TrailNodeState {
  const igniteDelay = Math.min(maxLife * 0.44, distFromStart / ESTIMATED_DRAGON_SPEED_PX_S);
  const nodeAge = segAge - igniteDelay;
  if (nodeAge < 0) {
    return { fireLife: 0, charLife: 0 };
  }
  const burnDuration = Math.max(0.4, maxLife * FIRE_NODE_BURN_RATIO);
  if (nodeAge < burnDuration) {
    return { fireLife: 1 - nodeAge / burnDuration, charLife: 1 };
  }
  const coolAge = nodeAge - burnDuration;
  if (coolAge < FIRE_NODE_CHAR_SECONDS) {
    return { fireLife: 0, charLife: 1 - coolAge / FIRE_NODE_CHAR_SECONDS };
  }
  return { fireLife: 0, charLife: 0 };
}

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

/** Invierte los tonos ígneos (R <-> C) del fuego de invocación manteniendo V/S/G intactos (paleta de 5 colores). */
export function invertCrimsonCreamGrid(grid: readonly string[]): string[] {
  return grid.map((row) =>
    row.replace(/[RC]/g, (ch) => (ch === 'R' ? 'C' : 'R'))
  );
}

const INVERTED_GROUND_BURN_FRAMES = GROUND_BURN_FRAMES.map(invertCrimsonCreamGrid);
const INVERTED_GROUND_BURN_EXTINCTION = {
  med: invertCrimsonCreamGrid(GROUND_BURN_EXTINCTION_SPRITES.med),
  small: invertCrimsonCreamGrid(GROUND_BURN_EXTINCTION_SPRITES.small),
  char: invertCrimsonCreamGrid(GROUND_BURN_EXTINCTION_SPRITES.char),
  ash: invertCrimsonCreamGrid(GROUND_BURN_EXTINCTION_SPRITES.ash)
} as const;

class HeroCharacterSpriteCache {
  private readonly spriteCache = new Map<string, HTMLCanvasElement | null>();
  private readonly portraitUrlCache = new Map<HeroId, string | null>();

  private getFrame(
    prefix: string,
    frames: readonly (readonly string[])[],
    frameIndex: number,
    flash: boolean
  ): HTMLCanvasElement | null {
    const safeIdx = ((frameIndex % frames.length) + frames.length) % frames.length;
    const key = `${prefix}:${safeIdx}:${flash ? 'flash' : 'normal'}`;
    if (this.spriteCache.has(key)) {
      return this.spriteCache.get(key) ?? null;
    }
    const baked = bakeGrid(frames[safeIdx], flash);
    this.spriteCache.set(key, baked);
    return baked;
  }

  getIshamelSprite(frameIndex: number, variant: 'normal' | 'flash'): HTMLCanvasElement | null {
    return this.getFrame('ishamel', ISHAMEL_SPRITE_FRAMES, frameIndex, variant === 'flash');
  }

  getDragonSprite(frameIndex: number): HTMLCanvasElement | null {
    return this.getFrame('dragon', DRAGON_BULLET_FRAMES, frameIndex, false);
  }

  getBurnSprite(frameIndex: number): HTMLCanvasElement | null {
    return this.getFrame('burn_inv', INVERTED_GROUND_BURN_FRAMES, frameIndex, false);
  }

  getBurnExtinctionSprite(stage: 'med' | 'small' | 'char' | 'ash'): HTMLCanvasElement | null {
    return this.getSingleSprite(`burn_ext_inv:${stage}`, INVERTED_GROUND_BURN_EXTINCTION[stage]);
  }

  getRootSprite(stage: 'sprout' | 'full' | 'wilt' | 'snare'): HTMLCanvasElement | null {
    return this.getSingleSprite(`root:${stage}`, ROOT_ZONE_SPRITES[stage]);
  }

  getFireballSprite(frameIndex: number): HTMLCanvasElement | null {
    return this.getFrame('fireball', FIREBALL_FRAMES, frameIndex, false);
  }

  getFrostShardSprite(variant: number): HTMLCanvasElement | null {
    return this.getFrame('frost_shard', FROST_SHARD_FRAMES, variant, false);
  }

  getSingleSprite(key: string, grid: readonly string[]): HTMLCanvasElement | null {
    if (this.spriteCache.has(key)) {
      return this.spriteCache.get(key) ?? null;
    }
    const baked = bakeGrid(grid, false);
    this.spriteCache.set(key, baked);
    return baked;
  }

  getGrimoireSprite(state: 'closed' | 'open' | 'flip', flipIdx = 0): HTMLCanvasElement | null {
    if (state === 'closed') return this.getSingleSprite('book_closed', GRIMOIRE_CLOSED);
    if (state === 'open') return this.getSingleSprite('book_open', GRIMOIRE_OPEN);
    return this.getFrame('book_flip', GRIMOIRE_FLIP_FRAMES, flipIdx, false);
  }

  getHoloSprite(element: MageElement): HTMLCanvasElement | null {
    return this.getSingleSprite(`holo:${element}`, MAGE_HOLO_GRIDS[element]);
  }

  getChannelCircleSprite(): HTMLCanvasElement | null {
    return this.getSingleSprite('channel_circle', CHANNEL_CIRCLE);
  }

  getFrostCrackSprite(): HTMLCanvasElement | null {
    return this.getSingleSprite('frost_crack', FROST_CRACK);
  }

  getBoltSprite(kind: 'diag' | 'star' | 'pillar'): HTMLCanvasElement | null {
    const grid = kind === 'pillar' ? BOLT_PILLAR : kind === 'star' ? BOLT_STAR : BOLT_DIAG;
    return this.getSingleSprite(`bolt:${kind}`, grid);
  }

  getPortraitDataUrl(heroId: HeroId): string | null {
    if (this.portraitUrlCache.has(heroId)) {
      return this.portraitUrlCache.get(heroId) ?? null;
    }
    // Provisional: usa sprite in-game de Ishamel y dúo pixel-art para Voto del Eclipse
    const grid =
      heroId === 'ishamel'
        ? ISHAMEL_SPRITE_FRAMES[0]
        : heroId === 'eclipse'
          ? ECLIPSE_PORTRAIT_GRID
          : MAGE_PORTRAIT_GRID;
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
  const dy = HERO_FEET_OFFSET_Y - ISHAMEL_FEET_BOTTOM_ROW * scale;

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

/** Sprite pixel-art animado de dragón de fuego para las balas de Ishamel (100% daño de bala). */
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
  const flapIdx = DRAGON_FLAP_SEQUENCE[Math.floor(elapsedSeconds * 16 + bullet.id * 0.7) & 3];
  const sprite = heroCache.getDragonSprite(flapIdx);

  ctx.save();
  ctx.translate(sx, sy);

  // Respaldo oscuro #252130 para separar el dragón de su propia estela de fuego + aura carmesí sutil
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = DAWN_PALETTE.crimson;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.56;
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.rotate(angle);
  if (Math.cos(angle) < 0) {
    ctx.scale(1, -1);
  }

  if (sprite) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sprite,
      -Math.round(sprite.width * 0.5),
      -Math.round(sprite.height * 0.5),
      sprite.width,
      sprite.height
    );
    ctx.restore();
    return;
  }

  // Fallback geométrico si no hay DOM/canvas disponible
  const wingFlap = flapIdx === 0 ? 1 : -1;
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fillRect(-13, -4, 22, 8);
  ctx.fillStyle = DAWN_PALETTE.crimson;
  ctx.fillRect(-10, -3, 18, 6);
  ctx.fillRect(-5, wingFlap > 0 ? -9 : -7, 6, 4);
  ctx.fillStyle = DAWN_PALETTE.cream;
  ctx.fillRect(6, -3, 6, 6);
  ctx.restore();
}

function drawPixelSpriteFlipped(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  cx: number,
  cy: number,
  flipX: boolean
): void {
  if (!flipX) {
    ctx.drawImage(sprite, cx + dx, cy + dy, dw, dh);
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(-1, 1);
  ctx.drawImage(sprite, dx, dy, dw, dh);
  ctx.restore();
}

/** Suelo carbonizado y rescoldos punto por punto (debajo de entidades, del inicio al final). */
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
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < trails.length; i++) {
    const seg = trails[i];
    const x1 = seg.x1 - camX;
    const y1 = seg.y1 - camY;
    const x2 = seg.x2 - camX;
    const y2 = seg.y2 - camY;
    const minX = Math.min(x1, x2) - 28;
    const maxX = Math.max(x1, x2) + 28;
    const minY = Math.min(y1, y2) - 28;
    const maxY = Math.max(y1, y2) + 28;
    if (maxX < 0 || minX > width || maxY < 0 || minY > height) continue;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const fullLen = Math.hypot(dx, dy);
    const stepCount = Math.min(MAX_TRAIL_NODES_PER_SEGMENT, Math.max(1, Math.floor(fullLen / TRAIL_NODE_SPACING_PX) + 1));
    const stepLen = stepCount > 1 ? fullLen / (stepCount - 1) : 0;
    const segAge = Math.max(0, seg.maxLife - seg.life);
    const baseW = Math.max(12, Math.round(seg.halfWidth * 1.9));
    const charSprite = heroCache.getBurnExtinctionSprite('char');

    for (let n = 0; n < stepCount; n++) {
      const dist = n * stepLen;
      const node = computeTrailNodeState(segAge, seg.maxLife, dist);
      if (node.fireLife <= 0 && node.charLife <= 0) continue;

      const u = fullLen > 0 ? dist / fullLen : 0;
      const nx = Math.round(x1 + dx * u);
      const ny = Math.round(y1 + dy * u);

      if (node.fireLife <= 0) {
        const floorSprite =
          node.charLife > 0.48 ? charSprite : heroCache.getBurnExtinctionSprite('ash');
        if (floorSprite) {
          ctx.globalAlpha = 0.52 * node.charLife;
          drawPixelSpriteFlipped(
            ctx,
            floorSprite,
            -Math.round(floorSprite.width * 0.5),
            -Math.round(floorSprite.height * 0.5),
            floorSprite.width,
            floorSprite.height,
            nx,
            ny,
            (n & 1) === 1
          );
          continue;
        }
      }

      // Marca carbonizada discreta bajo las llamas vivas
      ctx.globalAlpha = 0.48 * node.charLife;
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(nx - (baseW >> 1), ny - (baseW >> 1) + 2, baseW, Math.max(8, baseW - 6));

      ctx.globalAlpha = 0.24 * node.charLife;
      ctx.fillStyle = DAWN_PALETTE.slate;
      const ashW = Math.max(8, baseW - 8);
      ctx.fillRect(nx - (ashW >> 1), ny - (ashW >> 1) + 2, ashW, Math.max(6, ashW - 6));
    }
  }
  ctx.restore();
}

/** Camino continuo de fuego sobre el suelo (debajo de entidades y proyectiles): cada punto pasa de vivo → pequeño fueguito → carbón → normal. */
export function drawFireTrailsEmissive(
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
  ctx.imageSmoothingEnabled = false;
  const t = state.elapsedSeconds;

  for (let i = 0; i < trails.length; i++) {
    const seg = trails[i];
    const x1 = seg.x1 - camX;
    const y1 = seg.y1 - camY;
    const x2 = seg.x2 - camX;
    const y2 = seg.y2 - camY;
    const minX = Math.min(x1, x2) - 32;
    const maxX = Math.max(x1, x2) + 32;
    const minY = Math.min(y1, y2) - 32;
    const maxY = Math.max(y1, y2) + 32;
    if (maxX < 0 || minX > width || maxY < 0 || minY > height) continue;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const fullLen = Math.hypot(dx, dy);
    const stepCount = Math.min(MAX_TRAIL_NODES_PER_SEGMENT, Math.max(1, Math.floor(fullLen / TRAIL_NODE_SPACING_PX) + 1));
    const stepLen = stepCount > 1 ? fullLen / (stepCount - 1) : 0;
    const segAge = Math.max(0, seg.maxLife - seg.life);
    const burnBaseIdx = Math.floor(t * 9) + seg.id;

    // 1. Tramo de cinta continua SOLO entre los nodos que todavía arden con fuerza (sin desvanecer la punta)
    let firstRoar = -1;
    let lastRoar = -1;
    for (let n = 0; n < stepCount; n++) {
      const node = computeTrailNodeState(segAge, seg.maxLife, n * stepLen);
      if (node.fireLife > 0.32) {
        if (firstRoar < 0) firstRoar = n;
        lastRoar = n;
      }
    }
    if (firstRoar >= 0 && fullLen > 0) {
      const u0 = (firstRoar * stepLen) / fullLen;
      const u1 = (lastRoar * stepLen) / fullLen;
      const rx1 = x1 + dx * u0;
      const ry1 = y1 + dy * u0;
      const rx2 = x1 + dx * u1;
      const ry2 = y1 + dy * u1;

      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.lineWidth = Math.max(10, seg.halfWidth * 1.3);
      ctx.beginPath();
      ctx.moveTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();

      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = Math.max(4, seg.halfWidth * 0.46);
      ctx.beginPath();
      ctx.moveTo(rx1, ry1);
      ctx.lineTo(rx2, ry2);
      ctx.stroke();
    }

    // 2. Cada nodo fijo en el suelo recorre: llama viva → llama media → pequeño fueguito → carbón → suelo normal
    for (let n = 0; n < stepCount; n++) {
      const dist = n * stepLen;
      const node = computeTrailNodeState(segAge, seg.maxLife, dist);
      if (node.fireLife <= 0 && node.charLife <= 0) continue;

      const u = fullLen > 0 ? dist / fullLen : 0;
      const nx = Math.round(x1 + dx * u);
      const ny = Math.round(y1 + dy * u);

      // Etapa A: apagado final pixel-art (placas agrietadas calientes -> ceniza y humo enfriándose)
      if (node.fireLife <= 0) {
        if (node.charLife > 0.48) {
          const charSprite = heroCache.getBurnExtinctionSprite('char');
          const pulse = 0.72 + 0.28 * Math.abs(Math.sin(t * 9 + seg.id + n * 1.7));
          ctx.globalAlpha = 0.85 * Math.min(1, (node.charLife - 0.3) / 0.7) * pulse;
          if (charSprite) {
            drawPixelSpriteFlipped(
              ctx,
              charSprite,
              -Math.round(charSprite.width * 0.5),
              -Math.round(charSprite.height * 0.5),
              charSprite.width,
              charSprite.height,
              nx,
              ny,
              (n & 1) === 1
            );
          } else {
            ctx.fillStyle = DAWN_PALETTE.void;
            ctx.fillRect(nx - 6, ny - 4, 12, 8);
            ctx.fillStyle = DAWN_PALETTE.cream;
            ctx.fillRect(nx - 2, ny - 1, 4, 3);
          }
        } else {
          const ashSprite = heroCache.getBurnExtinctionSprite('ash');
          const ashRatio = Math.max(0, node.charLife / 0.48);
          const driftY = Math.round((1 - ashRatio) * 3);
          ctx.globalAlpha = 0.82 * ashRatio;
          if (ashSprite) {
            drawPixelSpriteFlipped(
              ctx,
              ashSprite,
              -Math.round(ashSprite.width * 0.5),
              -ashSprite.height + 8 - driftY,
              ashSprite.width,
              ashSprite.height,
              nx,
              ny,
              (n & 1) === 0
            );
          } else {
            ctx.fillStyle = DAWN_PALETTE.slate;
            ctx.fillRect(nx - 5, ny - 2 - driftY, 10, 4);
          }
        }
        continue;
      }

      // Etapa B: pequeños fueguitos pixel-art apagándose lentamente (0 < fireLife <= 0.34)
      if (node.fireLife <= 0.34) {
        const smallSprite = heroCache.getBurnExtinctionSprite('small');
        const fAlpha = Math.max(0.32, node.fireLife / 0.34);
        ctx.globalAlpha = 0.88 * fAlpha;
        if (smallSprite) {
          drawPixelSpriteFlipped(
            ctx,
            smallSprite,
            -Math.round(smallSprite.width * 0.5),
            -smallSprite.height + 6,
            smallSprite.width,
            smallSprite.height,
            nx,
            ny,
            ((n + Math.floor(t * 4)) & 1) === 0
          );
        } else {
          ctx.fillStyle = DAWN_PALETTE.cream;
          ctx.fillRect(nx - 3, ny - 5, 6, 7);
          ctx.fillStyle = DAWN_PALETTE.crimson;
          ctx.fillRect(nx - 1, ny - 3, 2, 3);
        }
        continue;
      }

      // Etapa C: llama media pixel-art bajando (0.34 < fireLife <= 0.66)
      if (node.fireLife <= 0.66) {
        const medSprite = heroCache.getBurnExtinctionSprite('med');
        ctx.globalAlpha = 0.82;
        if (medSprite) {
          drawPixelSpriteFlipped(
            ctx,
            medSprite,
            -Math.round(medSprite.width * 0.5),
            -medSprite.height + 6,
            medSprite.width,
            medSprite.height,
            nx,
            ny,
            ((n + Math.floor(t * 6)) & 1) === 1
          );
        } else {
          ctx.fillStyle = DAWN_PALETTE.cream;
          ctx.fillRect(nx - 5, ny - 8, 10, 10);
          ctx.fillStyle = DAWN_PALETTE.crimson;
          ctx.fillRect(nx - 2, ny - 4, 4, 5);
        }
        continue;
      }

      // Etapa D: fuego vivo y continuo (fireLife > 0.66) usando el sprite pixel-art solapado
      const burnFrame = heroCache.getBurnSprite((burnBaseIdx + n) % GROUND_BURN_FRAMES.length);
      if (burnFrame) {
        ctx.globalAlpha = 0.64;
        drawPixelSpriteFlipped(
          ctx,
          burnFrame,
          -Math.round(burnFrame.width * 0.5),
          -burnFrame.height + 6,
          burnFrame.width,
          burnFrame.height,
          nx,
          ny,
          (n & 1) === 1
        );
      } else {
        ctx.globalAlpha = 0.64;
        ctx.fillStyle = DAWN_PALETTE.cream;
        ctx.fillRect(nx - 5, ny - 10, 10, 12);
        ctx.fillStyle = DAWN_PALETTE.crimson;
        ctx.fillRect(nx - 2, ny - 7, 4, 7);
      }
    }
  }
  ctx.restore();
}

const FIREBALL_SEQUENCE = [0, 1, 2, 1] as const;

/** Sprite pixel-art animado para bolas de fuego (Mago Errante y mejoras isFireball). */
export function drawFireballBullet(
  ctx: CanvasRenderingContext2D,
  bullet: Readonly<BulletState>,
  camX: number,
  camY: number,
  elapsedSeconds: number
): void {
  const sx = Math.round(bullet.x - camX);
  const sy = Math.round(bullet.y - camY);
  const frameIdx = FIREBALL_SEQUENCE[Math.floor(elapsedSeconds * 14 + bullet.id * 0.5) & 3];
  const sprite = heroCache.getFireballSprite(frameIdx);
  if (!sprite) {
    const d = bullet.radius * 1.6;
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(sx - d * 0.5, sy - d * 0.5, d, d);
    return;
  }
  const angle = Math.atan2(bullet.vy, bullet.vx);
  ctx.save();
  ctx.translate(sx, sy);
  // Contraste oscuro #252130 para destacar la bola de fuego sobre llamas del suelo
  ctx.globalAlpha = 0.52;
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.rotate(angle);
  if (Math.cos(angle) < 0) {
    ctx.scale(1, -1);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sprite,
    -Math.round(sprite.width * 0.5),
    -Math.round(sprite.height * 0.5),
    sprite.width,
    sprite.height
  );
  ctx.restore();
}

/** Lanzas de hielo cayendo en los primeros 0.28s + grieta radial helada en el suelo. */
export function drawFrostZoneSprite(
  ctx: CanvasRenderingContext2D,
  zone: Readonly<FrostZoneState>,
  sx: number,
  sy: number,
  index: number
): void {
  const age = Math.max(0, zone.maxLife - zone.life);
  const fade = zone.life < 0.45 ? Math.max(0.08, zone.life / 0.45) : 1;
  const crack = heroCache.getFrostCrackSprite();
  const shard = heroCache.getFrostShardSprite(index % 2);
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (crack && age >= 0.18) {
    const cw = Math.round(zone.radius * 1.6);
    const ch = Math.round((cw * crack.height) / crack.width);
    ctx.globalAlpha = 0.62 * fade;
    ctx.drawImage(crack, Math.round(sx - cw * 0.5), Math.round(sy - ch * 0.5), cw, ch);
  } else {
    ctx.globalAlpha = Math.max(0.1, (zone.life / Math.max(0.01, zone.maxLife)) * 0.35);
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.beginPath();
    ctx.arc(sx, sy, zone.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  if (shard && age < 0.28) {
    const drop = age / 0.28;
    const dropY = sy - (1 - drop) * 120;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(
      shard,
      Math.round(sx - shard.width * 0.5),
      Math.round(dropY - shard.height),
      shard.width,
      shard.height
    );
  }
  ctx.restore();
}

/** Devuelve el sprite de impacto eléctrico cacheado (sin duplicar bakeGrid en weapon-vfx-renderer). */
export function getBoltImpactSprite(kind: 'diag' | 'star' | 'pillar'): HTMLCanvasElement | null {
  return heroCache.getBoltSprite(kind);
}

/** Zonas de Raíces del Pantano (Naturaleza — Mago Errante) con 3 sprites pixel-art Nano Banana (brote → plena → marchita). */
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
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < roots.length; i++) {
    const z = roots[i];
    const sx = Math.round(z.x - camX);
    const sy = Math.round(z.y - camY);
    if (sx < -z.radius - 24 || sx > width + z.radius + 24 || sy < -z.radius - 24 || sy > height + z.radius + 24) {
      continue;
    }

    const age = Math.max(0, z.maxLife - z.life);
    const stage: 'sprout' | 'full' | 'wilt' =
      age < 0.32 ? 'sprout' : z.life <= 0.55 ? 'wilt' : 'full';
    const sprite = heroCache.getRootSprite(stage);
    const lifeAlpha =
      stage === 'sprout'
        ? Math.min(1, 0.45 + (age / 0.32) * 0.55)
        : stage === 'wilt'
          ? Math.max(0.15, z.life / 0.55)
          : 0.94;

    // Halo salvia sutil que marca con precisión el radio de la hitbox
    ctx.globalAlpha = 0.14 * lifeAlpha;
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius * (stage === 'sprout' ? 0.55 + (age / 0.32) * 0.45 : 1), 0, Math.PI * 2);
    ctx.fill();

    if (sprite) {
      // Escala entera 2× (Ley de Texel Único: cero mixels)
      const dw = sprite.width * 2;
      const dh = sprite.height * 2;
      ctx.globalAlpha = lifeAlpha;
      drawPixelSpriteFlipped(
        ctx,
        sprite,
        -Math.round(dw * 0.5),
        -Math.round(dh * 0.5),
        dw,
        dh,
        sx,
        sy,
        (i & 1) === 1
      );
    } else {
      ctx.globalAlpha = 0.72 * lifeAlpha;
      ctx.fillStyle = DAWN_PALETTE.sage;
      ctx.fillRect(sx - 16, sy - 4, 32, 8);
    }

    // Esporas crema discretas orbitando suavemente mientras está plena
    if (stage === 'full') {
      ctx.globalAlpha = 0.75 * lifeAlpha;
      ctx.fillStyle = DAWN_PALETTE.cream;
      for (let k = 0; k < 5; k++) {
        const ka = k * 1.3 + state.elapsedSeconds * 0.65 + i * 0.4;
        const kd = z.radius * (0.35 + (k % 3) * 0.22);
        ctx.fillRect(Math.round(sx + Math.cos(ka) * kd), Math.round(sy + Math.sin(ka) * kd * 0.78), 2, 2);
      }
    }
  }
  ctx.restore();
}

/** Enredadera pixel-art de zarzas abrazando los pies de un enemigo inmovilizado por Naturaleza. */
export function drawEnemyRootOverlay(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyState,
  sx: number,
  sy: number
): void {
  if (enemy.rootTimer <= 0) return;
  const rx = Math.round(sx);
  const ry = Math.round(sy + enemy.radius * 0.62);
  const snareSprite = heroCache.getRootSprite('snare');
  if (snareSprite) {
    ctx.imageSmoothingEnabled = false;
    drawPixelSpriteFlipped(
      ctx,
      snareSprite,
      -Math.round(snareSprite.width * 0.5),
      -Math.round(snareSprite.height * 0.55),
      snareSprite.width,
      snareSprite.height,
      rx,
      ry,
      (enemy.id & 1) === 1
    );
    return;
  }
  ctx.fillStyle = DAWN_PALETTE.sage;
  ctx.fillRect(rx - 10, ry - 2, 20, 4);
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

/**
 * Grimorio flotante del Mago Errante sobre el hombro trasero (cero choque con el pentagrama del Revólver en pies):
 *   > 1.15s: reposo cerrado
 *   0.75..1.15s: abriendo y pasando hojas
 *   0.00..0.75s: abierto + círculo rúnico rotativo + holograma elemental con scanlines
 */
export function drawMageElementTelegraph(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  state: Readonly<GameState>
): void {
  const p = state.player;
  if (p.heroId !== 'mage') return;

  const t = state.elapsedSeconds;
  const side = Math.cos(p.aimAngle) < 0 ? 1 : -1;
  const gx = Math.round(sx + side * 32);
  const gy = Math.round(sy - 26 + Math.sin(t * 3.8) * 2.5);
  const timer = p.mageElementTimer;
  const el: MageElement | null = p.pendingMageElement;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Fase 1: reposo (grimorio cerrado)
  if (!el || timer > 1.15) {
    const closed = heroCache.getGrimoireSprite('closed');
    if (closed) {
      ctx.globalAlpha = 0.88;
      ctx.drawImage(closed, gx - Math.round(closed.width * 0.5), gy - Math.round(closed.height * 0.5), closed.width, closed.height);
    }
    ctx.restore();
    return;
  }

  // Fase 2: abriendo y pasando hojas (1.15 -> 0.75s)
  if (timer > 0.75) {
    const flip = heroCache.getGrimoireSprite('flip', Math.floor(t * 10) & 1);
    if (flip) {
      ctx.drawImage(flip, gx - Math.round(flip.width * 0.5), gy - Math.round(flip.height * 0.5), flip.width, flip.height);
    }
    ctx.fillStyle = DAWN_PALETTE.cream;
    for (let i = 0; i < 3; i++) {
      const a = t * 6.5 + i * 2.1;
      ctx.fillRect(Math.round(gx + Math.cos(a) * 18), Math.round(gy - 6 + Math.sin(a) * 9), 2, 2);
    }
    ctx.restore();
    return;
  }

  // Fase 3: círculo de canalización + libro abierto + holograma elemental (0.75 -> 0.00s)
  const ch = Math.max(0, Math.min(1, 1 - timer / 0.75));
  const color =
    el === 'fire'
      ? DAWN_PALETTE.crimson
      : el === 'nature'
        ? DAWN_PALETTE.sage
        : DAWN_PALETTE.cream;
  const holoX = gx;
  const holoY = Math.round(gy - 28 - Math.sin(t * 7) * 1.5);

  const circle = heroCache.getChannelCircleSprite();
  if (circle) {
    ctx.save();
    ctx.translate(holoX, holoY);
    ctx.rotate(t * (1.6 + ch * 2.4));
    ctx.globalAlpha = 0.5 + ch * 0.45;
    ctx.drawImage(circle, -Math.round(circle.width * 0.5), -Math.round(circle.height * 0.5), circle.width, circle.height);
    ctx.restore();
  }

  // Arco de carga alrededor del sello del libro (no rodea el cuerpo ni pisa los pies)
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(holoX, holoY, 21, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ch);
  ctx.stroke();

  // Cono holográfico translúcido en paleta oficial
  ctx.globalAlpha = 0.24 + ch * 0.14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(gx - 14, gy - 2);
  ctx.lineTo(gx + 14, gy - 2);
  ctx.lineTo(holoX + 18, holoY - 12);
  ctx.lineTo(holoX - 18, holoY - 12);
  ctx.closePath();
  ctx.fill();

  const openBook = heroCache.getGrimoireSprite('open');
  if (openBook) {
    ctx.globalAlpha = 1;
    ctx.drawImage(openBook, gx - Math.round(openBook.width * 0.5), gy - Math.round(openBook.height * 0.5), openBook.width, openBook.height);
  }

  const holo = heroCache.getHoloSprite(el);
  if (holo) {
    const rise = Math.min(1, ch * 1.5);
    const hw = Math.round(holo.width * 0.72);
    const hh = Math.round(holo.height * 0.72);
    const hx0 = Math.round(holoX - hw * 0.5);
    const hy0 = Math.round(holoY - hh * 0.5 + (1 - rise) * 10);
    ctx.globalAlpha = (0.65 + ch * 0.35) * (Math.sin(t * 34) > -0.7 ? 1 : 0.75);
    ctx.drawImage(holo, hx0, hy0, hw, hh);
    // Líneas scanline pixel-art discretas
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = DAWN_PALETTE.void;
    for (let syLine = hy0; syLine < hy0 + hh; syLine += 4) {
      ctx.fillRect(hx0, Math.round(syLine + ((t * 16) % 4)), hw, 1);
    }
  } else {
    ctx.globalAlpha = 1;
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(holoX - 4, holoY - 4, 8, 8);
    ctx.fillStyle = color;
    ctx.fillRect(holoX - 3, holoY - 3, 6, 6);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(holoX - 1, holoY - 1, 2, 2);
  }
  ctx.restore();
}
