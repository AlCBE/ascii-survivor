import {
  BulletState,
  DAWN_PALETTE,
  GravityVortexState,
  LightningArcState,
  PlayerState,
  ShockwaveState
} from '../models/game.models';
import { getBoltImpactSprite } from './hero-character-renderer';

/** Unidad de píxel oficial (escala entera 2×, cero mixels). */
const P = 2;

const ACE_IGNITION_DURATION = 1.25;

/**
 * Silueta pixel-art 36×32 del Archidemonio Gótico (escala exacta 1:1 en bloques de 2px).
 * Paleta estricta: '.' transparente, V=#252130, S=#2B3346, G=#57705D, C=#F3D7BF, R=#F2506E.
 */
export const DEMON_VISAGE_GRID: readonly string[] = [
  '....VV........................VV....',
  '...VCCV......................VCCV...',
  '..VCCCV......................VCCCV..',
  '.VCCCGGV....................VGGCCCV.',
  '.VCCGGSV....................VSGGCCV.',
  'VCCGGSVV....................VVSGGCCV',
  'VCGGSVV......................VVSGGCV',
  'VCGSVV........VVVVVVVV........VVSGCV',
  'VCGSVV......VVGGSSSSGGVV......VVSGCV',
  '.VGSSVV....VGGSSVRRVSSGGV....VVSSGV.',
  '.VVGSSVV..VGGSVVRCCRVVSGGV..VVSSGVV.',
  '..VVGGSVVVGGSSVVRRRRVVSSGGVVVSGGVV..',
  '...VVGGSSGGGSSVVVRRVVVSSGGGSSGGVV...',
  '....VVVGGGSSSSVVVVVVVVSSSSGGGVVV....',
  '.....VVVVGSSSSVVSSSSVVSSSSGVVVV.....',
  '......VVGSVVVVVVSSSSVVVVVVSGVV......',
  '......VGSVVRRVVVVSSVVVVRRVVSGV......',
  '......VGSVVRRCRVVSSVVRCRRVVSGV......',
  '......VGSVVVRRRRVSSVRRRRVVVSGV......',
  '......VGSGVVVVRRVVVVRRVVVVGSGV......',
  '.......VGGGSSVVVVVVVVVVSSGGGV.......',
  '.......VVGGSSVVVVCCVVVVSSGGVV.......',
  '........VGSSVVVSVCCVSVVVSSGV........',
  '........VGSGVVSVVVVVVSVVGSGV........',
  '.........VGVVVVCVRRVCVVVVGV.........',
  '.........VVVCVRRRRRRRRVCVVV.........',
  '..........VVCVRCRRRRCRCVVV..........',
  '..........VVVRRRRCCRRRRVVV..........',
  '...........VVVCVRRRRVCVVV...........',
  '............VVVVCRRCVVVV............',
  '.............VVVRRRRVVV.............',
  '...............VVVVVV...............'
];

/** Micro-sigilo demoníaco 11×9 que flota sobre el revólver encendido mientras dura el As. */
export const MINI_DEMON_SIGIL_GRID: readonly string[] = [
  '.C.......C.',
  'CGV.....VGC',
  '.VSVVVVVSV.',
  '..VSSSSSV..',
  '.VVRVVVRVV.',
  '.VVRVVVRVV.',
  '..VVVCVVV..',
  '...VVRVV...',
  '....VVV....'
];

const PENTAGRAM_ORDER: readonly number[] = [0, 2, 4, 1, 3, 0];

let cachedDemonVisageCanvas: HTMLCanvasElement | null | undefined;
let cachedMiniSigilCanvas: HTMLCanvasElement | null | undefined;

export function resetWeaponVfxCacheForTesting(): void {
  cachedDemonVisageCanvas = undefined;
  cachedMiniSigilCanvas = undefined;
}

function snap(value: number): number {
  return Math.round(value * 0.5) * P;
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wBlocks: number,
  hBlocks: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(snap(x), snap(y), wBlocks * P, hBlocks * P);
}

function resolveGridColor(ch: string): string | null {
  switch (ch) {
    case 'V':
      return DAWN_PALETTE.void;
    case 'S':
      return DAWN_PALETTE.slate;
    case 'G':
      return DAWN_PALETTE.sage;
    case 'C':
      return DAWN_PALETTE.cream;
    case 'R':
      return DAWN_PALETTE.crimson;
    default:
      return null;
  }
}

function bakePixelGrid(grid: readonly string[]): HTMLCanvasElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  if (rows === 0 || cols === 0) {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = cols * P;
  canvas.height = rows * P;
  const offCtx = canvas.getContext('2d');
  if (!offCtx) {
    return null;
  }
  offCtx.imageSmoothingEnabled = false;
  drawPixelGridDirect(offCtx, grid, 0, 0);
  return canvas;
}

function drawPixelGridDirect(
  ctx: CanvasRenderingContext2D,
  grid: readonly string[],
  x0: number,
  y0: number
): void {
  let lastColor = '';
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      const col = resolveGridColor(row[c]);
      if (!col) continue;
      if (col !== lastColor) {
        lastColor = col;
        ctx.fillStyle = col;
      }
      ctx.fillRect(x0 + c * P, y0 + r * P, P, P);
    }
  }
}

function getDemonVisageCanvas(): HTMLCanvasElement | null {
  if (cachedDemonVisageCanvas === undefined) {
    cachedDemonVisageCanvas = bakePixelGrid(DEMON_VISAGE_GRID);
  }
  return cachedDemonVisageCanvas;
}

function getMiniSigilCanvas(): HTMLCanvasElement | null {
  if (cachedMiniSigilCanvas === undefined) {
    cachedMiniSigilCanvas = bakePixelGrid(MINI_DEMON_SIGIL_GRID);
  }
  return cachedMiniSigilCanvas;
}

function drawPixelDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string
): void {
  const rr = Math.max(P, snap(radius));
  ctx.fillStyle = color;
  if (rr <= P) {
    ctx.fillRect(snap(cx - P), snap(cy - P), P * 2, P * 2);
    return;
  }
  const rrSq = rr * rr;
  for (let dy = -rr; dy <= rr; dy += P) {
    const span = Math.floor(Math.sqrt(Math.max(0, rrSq - dy * dy)) * 0.5) * P;
    ctx.fillRect(snap(cx - span), snap(cy + dy), span * 2 + P, P);
  }
}

/**
 * Flama pixel-art detallada multi-lengua (contorno #252130, cuerpo carmesí #F2506E,
 * núcleo incandescente crema #F3D7BF, lenguas laterales ondulantes y chispas sueltas).
 */
export function drawPixelFlamePlume(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  heightScale: number,
  phase: number
): void {
  const h = Math.max(5, Math.round(heightScale));
  const wBase = Math.max(4, Math.round(h * 0.62));
  const swayDir = Math.sin(phase);
  const secondaryWave = Math.cos(phase * 1.65);

  for (let row = 0; row < h; row++) {
    const frac = row / h;
    const belly = Math.sin(Math.min(1, frac * 1.25) * Math.PI);
    const taper = 1 - Math.pow(frac, 1.15);
    const rowW = Math.max(1, Math.round(wBase * (0.45 * belly + 0.65 * taper)));
    const curl = Math.round(Math.sin(phase + frac * 4.2) * (frac * 3.4)) * P;
    const rx = cx - Math.floor((rowW * P) * 0.5) + curl;
    const ry = baseY - row * P;

    if (row === 0) {
      px(ctx, rx - P, ry + P, rowW + 2, 1, DAWN_PALETTE.void);
    }
    if (frac < 0.72) {
      px(ctx, rx - P, ry, 1, 1, DAWN_PALETTE.void);
      px(ctx, rx + rowW * P, ry, 1, 1, DAWN_PALETTE.void);
    }

    px(ctx, rx, ry, rowW, 1, DAWN_PALETTE.crimson);

    if (frac < 0.64 && rowW >= 3) {
      const coreW = Math.max(1, Math.round(rowW * (0.62 - frac * 0.55)));
      const coreX = cx - Math.floor((coreW * P) * 0.5) + Math.round(curl * 0.55);
      px(ctx, coreX, ry, coreW, 1, DAWN_PALETTE.cream);
    }
  }

  // Lenguas laterales rizadas en llamas medianas y grandes
  if (h >= 8) {
    const leftH = Math.max(3, Math.round(h * (0.46 + 0.14 * swayDir)));
    const rightH = Math.max(3, Math.round(h * (0.42 - 0.14 * secondaryWave)));
    const leftBaseX = cx - Math.round(wBase * 0.42) * P;
    const rightBaseX = cx + Math.round(wBase * 0.42) * P;

    for (let r = 0; r < leftH; r++) {
      const f = r / leftH;
      const x = leftBaseX - Math.round(f * 3) * P + Math.round(Math.sin(phase + r * 0.6) * P);
      const y = baseY - (r + 1) * P;
      px(ctx, x - P, y, 1, 1, DAWN_PALETTE.void);
      px(ctx, x, y, f < 0.55 ? 2 : 1, 1, f < 0.28 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson);
    }
    for (let r = 0; r < rightH; r++) {
      const f = r / rightH;
      const x = rightBaseX + Math.round(f * 3) * P + Math.round(Math.cos(phase + r * 0.7) * P);
      const y = baseY - (r + 1) * P;
      px(ctx, x + (f < 0.55 ? 2 : 1) * P, y, 1, 1, DAWN_PALETTE.void);
      px(ctx, x, y, f < 0.55 ? 2 : 1, 1, f < 0.25 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson);
    }
  }

  // Gota de fuego desprendida y ceniza sobre la punta
  const tipX = cx + Math.round(Math.sin(phase + 4.2) * 3.2) * P;
  const pinchOffset = Math.round((((phase * 0.6) % 1) + 1) % 1 * 4) * P;
  px(ctx, tipX, baseY - (h + 1) * P - pinchOffset, 1, 2, DAWN_PALETTE.crimson);
  if (secondaryWave > -0.1) {
    px(
      ctx,
      tipX + (swayDir > 0 ? P : -P),
      baseY - (h + 3) * P - pinchOffset,
      1,
      1,
      DAWN_PALETTE.cream
    );
  }
}

/**
 * 1. ESCOPETA CENIZA — Onda Incendiaria (Huracán de Fuego visto desde arriba).
 * Fase A: concentración en el núcleo -> Fase B: ciclón giratorio de 4 brazos con ojo que se
 * disuelve desde el centro -> Fase C: círculo residual de brasas y flamas detalladas.
 */
export function drawFireHurricaneVfx(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sw: Readonly<ShockwaveState>,
  elapsedSeconds: number
): void {
  const maxLife = Math.max(0.1, sw.maxLife);
  const lt = Math.max(0, maxLife - sw.life);
  const targetR = sw.maxRadius;

  // Fase A (0.00..0.10s): concentración rápida de ira
  if (lt < 0.1) {
    const cp = lt / 0.1;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + cp * 2.4;
      const r = 42 * (1 - cp) + 10;
      px(
        ctx,
        cx + Math.cos(a) * r,
        cy + Math.sin(a) * r,
        2,
        2,
        i % 2 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
      );
    }
    drawPixelDisc(ctx, cx, cy, 8 + cp * 10, DAWN_PALETTE.crimson);
    drawPixelDisc(ctx, cx, cy, 4 + cp * 6, DAWN_PALETTE.cream);
    return;
  }

  // Fase B (0.10..1.14s): Huracán de fuego giratorio visto desde arriba
  if (lt < 1.14) {
    const p = (lt - 0.1) / 1.04;
    const expand = 1 - Math.pow(1 - Math.min(1, p * 1.55), 3);
    const outerR = 24 + expand * (targetR - 20);
    const eyeR =
      p < 0.22
        ? 12 + p * 26
        : 18 + Math.pow((p - 0.22) / 0.78, 1.35) * Math.max(8, outerR - 14);
    const spin = elapsedSeconds * 9.5;

    drawFireHurricaneBody(ctx, cx, cy, outerR, eyeR, p, spin, elapsedSeconds);
  }

  // Fase C (0.72..maxLife): el huracán se desata en un círculo rotativo de brasas y flamas
  if (lt >= 0.72) {
    const ringDuration = Math.max(0.2, maxLife - 0.72);
    const ringP = Math.min(1, (lt - 0.72) / ringDuration);
    drawFireHurricaneRing(ctx, cx, cy, targetR, ringP, lt - 0.72, elapsedSeconds);
  }
}

function drawFireHurricaneBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  eyeR: number,
  p: number,
  spin: number,
  t: number
): void {
  const washAlpha = Math.max(0, (1 - p) * 0.22);
  if (washAlpha > 0.02) {
    ctx.fillStyle = `rgba(242, 80, 110, ${washAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.92, 0, Math.PI * 2);
    ctx.fill();
  }

  const arms = 4;
  const span = Math.max(0, outerR - eyeR);

  // Canales oscuros de viento/humo (#252130) entre los 4 brazos de fuego
  for (let arm = 0; arm < arms; arm++) {
    const smokeBaseA = (arm / arms) * Math.PI * 2 + spin + Math.PI / arms;
    const steps = 14;
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      const r = eyeR + f * Math.max(4, span);
      if (r > outerR) continue;
      const a = smokeBaseA + Math.log(1 + f * 3.8) * 1.95;
      const rad = Math.max(2, Math.round((1 - f * 0.55) * (1 - p * 0.5) * 9));
      if (rad >= 2 && (p < 0.78 || s % 2 === 0)) {
        drawPixelDisc(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, rad, DAWN_PALETTE.void);
      }
    }
  }

  // 4 brazos anchos curvos de fuego en espiral ciclónica + borde incandescente
  const fadeOut = Math.max(0, 1 - p * 0.65);
  for (let arm = 0; arm < arms; arm++) {
    const baseA = (arm / arms) * Math.PI * 2 + spin;
    const steps = 20;
    for (let s = 0; s < steps; s++) {
      if (span < 4) break;
      const f = s / steps;
      const r = eyeR + f * span;
      const a = baseA + Math.log(1 + f * 4.4) * 2.15;
      const fx = cx + Math.cos(a) * r;
      const fy = cy + Math.sin(a) * r;

      const bandR = Math.max(2, Math.round((1 - f * 0.78) * fadeOut * 13));
      if (bandR < 2) continue;

      drawPixelDisc(ctx, fx, fy, bandR, DAWN_PALETTE.crimson);

      if (f < 0.7 && bandR >= 4 && p < 0.84) {
        const leadA = a - 0.12;
        const lr = Math.max(eyeR, r - 2);
        drawPixelDisc(
          ctx,
          cx + Math.cos(leadA) * lr,
          cy + Math.sin(leadA) * lr,
          Math.max(2, Math.round(bandR * 0.5)),
          DAWN_PALETTE.cream
        );
      }

      if (s % 5 === 2 && p < 0.85 && bandR >= 3) {
        const tangA = a + 0.25;
        px(
          ctx,
          cx + Math.cos(tangA) * (r + 5) - 2,
          cy + Math.sin(tangA) * (r + 5) - 2,
          2,
          2,
          s % 10 === 2 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
        );
      }
    }
  }

  // Pared del ojo central girando y disolviéndose hacia afuera
  if (p < 0.88) {
    const eyeSteps = 26;
    const wallFade = 1 - p / 0.88;
    for (let i = 0; i < eyeSteps; i++) {
      if (wallFade < 0.35 && i % 2 === 0) continue;
      const a = (i / eyeSteps) * Math.PI * 2 + spin * 1.3;
      const er = eyeR + Math.sin(i * 5 + t * 24) * 2.5;
      px(ctx, cx + Math.cos(a) * (er - 2) - 2, cy + Math.sin(a) * (er - 2) - 2, 2, 2, DAWN_PALETTE.void);
      px(
        ctx,
        cx + Math.cos(a) * er - 2,
        cy + Math.sin(a) * er - 2,
        wallFade > 0.45 ? 3 : 2,
        2,
        DAWN_PALETTE.crimson
      );
      if (wallFade > 0.3) {
        px(ctx, cx + Math.cos(a) * (er + 3) - 2, cy + Math.sin(a) * (er + 3) - 2, 2, 2, DAWN_PALETTE.cream);
      }
    }
  }

  // Chispas tangenciales azotadas en el borde exterior
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + spin * 1.15;
    const rr = outerR + 4 + (i % 4) * 5;
    px(
      ctx,
      cx + Math.cos(a) * rr,
      cy + Math.sin(a) * rr,
      i % 3 === 0 ? 2 : 1,
      1,
      i % 3 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }
}

function drawFireHurricaneRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ringR: number,
  ringP: number,
  ringAge: number,
  t: number
): void {
  const fade = Math.max(0, 1 - ringP);
  const driftSpin = ringAge * 1.6;

  // Anillo de brasas calcinadas en el suelo
  const ringDots = 32;
  for (let i = 0; i < ringDots; i++) {
    if (fade < 0.3 && i % 2 === 0) continue;
    const a = (i / ringDots) * Math.PI * 2 + driftSpin * 0.4;
    const rx = cx + Math.cos(a) * ringR;
    const ry = cy + Math.sin(a) * ringR;
    px(ctx, rx - 2, ry, 4, 2, DAWN_PALETTE.void);
    if (fade > 0.22 && i % 2 === 0) {
      px(
        ctx,
        rx,
        ry - 1,
        2,
        1,
        fade > 0.55 && i % 4 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
      );
    }
  }

  // 14 flamas detalladas multi-lengua rotando y apagándose en el perímetro
  const flameCount = 14;
  for (let i = 0; i < flameCount; i++) {
    const a = (i / flameCount) * Math.PI * 2 + driftSpin;
    const baseTall = i % 2 === 0 ? 12 : 8;
    const fh = Math.round(fade * (baseTall + Math.sin(i * 3.1 + t * 22) * 2.5));
    if (fh >= 4) {
      drawPixelFlamePlume(
        ctx,
        cx + Math.cos(a) * ringR,
        cy + Math.sin(a) * ringR + 2,
        fh,
        t * 18 + i * 1.3
      );
    }
  }
}

/**
 * 2. BALLESTA DEL VACÍO — Vórtice Lunar (Agujero Negro Cósmico con estrellas y planetas).
 */
export function drawCosmicVortexVfx(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  vortex: Readonly<GravityVortexState>,
  elapsedSeconds: number
): void {
  const age = Math.max(0, vortex.maxLife - vortex.life);
  const fadeIn = Math.min(1, age / 0.25);
  const fadeOut = Math.min(1, vortex.life / 0.3);
  const life = Math.max(0.05, fadeIn * fadeOut);
  const curR = vortex.radius * (0.3 + life * 0.7);
  const coreR = Math.max(
    6,
    Math.min(22, Math.round(curR * 0.21)) + Math.round(Math.sin(elapsedSeconds * 10) * 1.5)
  );

  drawVortexBackdropAndStars(ctx, vx, vy, curR, coreR, life, elapsedSeconds);
  drawVortexAccretionArmsAndLens(ctx, vx, vy, curR, coreR, elapsedSeconds);
  drawVortexCoreAndDisk(ctx, vx, vy, coreR, elapsedSeconds);
  drawVortexCelestialBodies(ctx, vx, vy, curR, coreR, age, elapsedSeconds);
}

function drawVortexBackdropAndStars(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  curR: number,
  coreR: number,
  life: number,
  t: number
): void {
  ctx.fillStyle = `rgba(37, 33, 48, ${(0.34 * life).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(vx, vy, curR * 0.96, 0, Math.PI * 2);
  ctx.fill();

  const spanR = Math.max(12, Math.round(curR - coreR - 14));
  for (let i = 0; i < 16; i++) {
    const sa = i * 2.39996 + t * 0.12;
    const sr = coreR + 12 + ((i * 29) % spanR);
    const sx = vx + Math.cos(sa) * sr;
    const sy = vy + Math.sin(sa) * sr * 0.88;
    const twinkle = Math.sin(t * 4.5 + i * 2.1);
    if (twinkle > -0.35) {
      px(ctx, sx, sy, 1, 1, i % 5 === 0 ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream);
      if (twinkle > 0.72 && i % 3 === 0) {
        px(ctx, sx - P, sy, 3, 1, DAWN_PALETTE.cream);
        px(ctx, sx, sy - P, 1, 3, DAWN_PALETTE.cream);
      }
    }
  }

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 1.2;
    const wobble = Math.sin(i * 3 + t * 6) * 4;
    px(
      ctx,
      vx + Math.cos(a) * (curR + wobble),
      vy + Math.sin(a) * (curR + wobble) * 0.88,
      i % 3 === 0 ? 2 : 1,
      1,
      i % 2 === 0 ? DAWN_PALETTE.void : DAWN_PALETTE.sage
    );
  }
}

function drawVortexAccretionArmsAndLens(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  curR: number,
  coreR: number,
  t: number
): void {
  // 4 brazos espirales logarítmicos
  const armSpan = Math.max(8, curR - coreR - 8);
  for (let arm = 0; arm < 4; arm++) {
    const baseA = (arm / 4) * Math.PI * 2 - t * 3.9;
    for (let s = 0; s < 16; s++) {
      const frac = s / 16;
      const r = coreR + 6 + frac * armSpan;
      const a = baseA + frac * 2.65;
      const col =
        frac < 0.22
          ? DAWN_PALETTE.crimson
          : frac < 0.48
            ? DAWN_PALETTE.cream
            : frac < 0.75
              ? DAWN_PALETTE.sage
              : DAWN_PALETTE.void;
      const sz = frac < 0.38 ? 2 : 1;
      px(ctx, vx + Math.cos(a) * r, vy + Math.sin(a) * r * 0.86, sz, sz, col);
    }
  }

  // Halo de lente gravitacional (superior e inferior)
  const lensSteps = 28;
  for (let i = 0; i < lensSteps; i++) {
    const a = (i / lensSteps) * Math.PI * 2;
    px(
      ctx,
      vx + Math.cos(a) * (coreR + 7),
      vy + Math.sin(a) * (coreR + 9),
      2,
      2,
      DAWN_PALETTE.void
    );
    if (Math.abs(Math.sin(a)) > 0.35) {
      const shift = Math.sin(a * 4 - t * 8) > 0;
      px(
        ctx,
        vx + Math.cos(a) * (coreR + 5),
        vy + Math.sin(a) * (coreR + 7),
        1,
        1,
        shift ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
      );
    }
  }
}

function drawVortexCoreAndDisk(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  coreR: number,
  t: number
): void {
  const tilt = -0.26;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);
  const diskRx = coreR * 2.35;
  const diskRy = coreR * 0.56;

  // Mitad trasera del disco de acreción inclinado
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + t * 5.2;
    if (Math.sin(a) >= 0) continue;
    const dx = Math.cos(a) * diskRx;
    const dy = Math.sin(a) * diskRy;
    px(
      ctx,
      vx + dx * cosTilt - dy * sinTilt,
      vy + dx * sinTilt + dy * cosTilt,
      2,
      2,
      Math.cos(a) < 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }

  // Esfera de singularidad pura (#252130) + anillo de fotones Doppler
  drawPixelDisc(ctx, vx, vy, coreR, DAWN_PALETTE.void);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 - t * 6;
    px(
      ctx,
      vx + Math.cos(a) * (coreR + 1),
      vy + Math.sin(a) * (coreR + 1),
      1,
      1,
      Math.cos(a + 0.6) > -0.15 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }

  // Mitad delantera del disco de acreción cruzando frente al horizonte
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + t * 5.2;
    if (Math.sin(a) < 0) continue;
    for (let band = 0; band < 2; band++) {
      const mult = band === 0 ? 1.0 : 0.78;
      const dx = Math.cos(a) * diskRx * mult;
      const dy = Math.sin(a) * diskRy * mult;
      const col =
        band === 1
          ? DAWN_PALETTE.cream
          : Math.cos(a) < 0.25
            ? DAWN_PALETTE.cream
            : DAWN_PALETTE.crimson;
      px(
        ctx,
        vx + dx * cosTilt - dy * sinTilt,
        vy + dx * sinTilt + dy * cosTilt,
        2,
        2,
        col
      );
    }
  }
}

function drawVortexCelestialBodies(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  curR: number,
  coreR: number,
  age: number,
  t: number
): void {
  // A) Luna anillada en miniatura orbitando hacia la singularidad
  const moonPhase = (age * 0.28) % 1;
  const moonR = curR * (0.94 - moonPhase * 0.56);
  const moonA = 0.85 - t * 1.15;
  if (moonR > coreR + 10) {
    const mx = vx + Math.cos(moonA) * moonR;
    const my = vy + Math.sin(moonA) * moonR * 0.84;
    for (let k = 1; k <= 3; k++) {
      const ta = moonA + k * 0.14;
      px(
        ctx,
        vx + Math.cos(ta) * (moonR + k * 2),
        vy + Math.sin(ta) * (moonR + k * 2) * 0.84,
        1,
        1,
        k === 1 ? DAWN_PALETTE.cream : DAWN_PALETTE.sage
      );
    }
    px(ctx, mx - 4, my - 4, 5, 5, DAWN_PALETTE.void);
    px(ctx, mx - 2, my - 2, 3, 3, DAWN_PALETTE.sage);
    px(ctx, mx - 2, my - 2, 2, 1, DAWN_PALETTE.cream);
    px(ctx, mx - 6, my, 7, 1, DAWN_PALETTE.cream);
  }

  // B) Planetoide sombreado con estela de marea carmesí
  const p2Phase = (age * 0.34 + 0.45) % 1;
  const p2R = curR * (0.88 - p2Phase * 0.58);
  const p2A = 3.9 - t * 1.45;
  if (p2R > coreR + 8) {
    const p2x = vx + Math.cos(p2A) * p2R;
    const p2y = vy + Math.sin(p2A) * p2R * 0.84;
    px(ctx, p2x - 2, p2y - 2, 4, 4, DAWN_PALETTE.void);
    px(ctx, p2x, p2y - 2, 2, 2, DAWN_PALETTE.slate);
    px(ctx, p2x - 1, p2y - 1, 1, 2, DAWN_PALETTE.cream);
    px(ctx, p2x + (vx - p2x) * 0.22, p2y + (vy - p2y) * 0.22, 1, 1, DAWN_PALETTE.crimson);
  }

  // C) Estrella enana carmesí espaguetizándose hacia el núcleo
  const starFall = (t * 0.55) % 1;
  const starR = coreR + 6 + (1 - starFall) * Math.max(8, curR - coreR - 14);
  const starA = 2.2 - starFall * 4.4;
  const stx = vx + Math.cos(starA) * starR;
  const sty = vy + Math.sin(starA) * starR * 0.86;
  px(ctx, stx - 2, sty - 2, 2, 2, DAWN_PALETTE.crimson);
  px(ctx, stx, sty, 1, 1, DAWN_PALETTE.cream);
  for (let k = 1; k <= 3; k++) {
    const kr = Math.max(coreR + 2, starR - k * 4);
    const ka = starA - k * 0.18;
    px(
      ctx,
      vx + Math.cos(ka) * kr,
      vy + Math.sin(ka) * kr * 0.86,
      1,
      1,
      k === 1 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }

  // Estelas de materia cayendo al horizonte de eventos
  for (let i = 0; i < 14; i++) {
    const phase = (t * 1.35 + i * 0.17) % 1;
    const r = coreR + (curR - coreR) * (1 - phase);
    const a = i * 2.1 - phase * 5.2;
    px(
      ctx,
      vx + Math.cos(a) * r,
      vy + Math.sin(a) * r * 0.88,
      phase > 0.65 ? 1 : 2,
      1,
      i % 2 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }
}

/** Destello en cruz al colapsar el Vórtice Lunar. */
export function drawVortexCollapseVfx(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  sw: Readonly<ShockwaveState>
): void {
  const ratio = Math.max(0, sw.life / Math.max(0.01, sw.maxLife));
  const len = Math.max(2, Math.round(ratio * 26));
  px(ctx, vx - len, vy - 2, len, 2, DAWN_PALETTE.cream);
  px(ctx, vx - 2, vy - len, 2, len, DAWN_PALETTE.crimson);
  px(ctx, vx - 4, vy - 4, 4, 4, DAWN_PALETTE.cream);
}

/**
 * 3. SUBFUSILES TORMENTA / RAMA RAYO — Relámpago Divino (castigo desde el cielo + encadenamiento).
 */
export function drawDivineLightningArcs(
  ctx: CanvasRenderingContext2D,
  arcs: readonly LightningArcState[],
  camX: number,
  camY: number,
  viewportHeight: number,
  elapsedSeconds: number
): void {
  if (arcs.length === 0) return;

  const jFrame = Math.floor(elapsedSeconds * 32);

  for (let i = 0; i < arcs.length; i++) {
    const arc = arcs[i];
    const x1 = arc.x1 - camX;
    const y1 = arc.y1 - camY;
    const x2 = arc.x2 - camX;
    const y2 = arc.y2 - camY;
    const lifeRatio = Math.max(0, arc.life / Math.max(0.01, arc.maxLife));

    if (arc.isMageStorm) {
      const pillar = getBoltImpactSprite('pillar');
      const star = getBoltImpactSprite('star');
      drawDivineBolt(ctx, x2 + 6, Math.min(0, y2 - Math.min(viewportHeight, 360)), x2, y2 + 2, jFrame + i * 7, 2);
      if (pillar) {
        ctx.drawImage(pillar, snap(x2 - 20), Math.min(0, y2 - 140), 40, Math.max(40, y2 - Math.min(0, y2 - 140) + 6));
      }
      if (star && lifeRatio > 0.25) {
        ctx.drawImage(star, snap(x2 - star.width * 0.5), snap(y2 - star.height * 0.5), star.width, star.height);
      }
    } else if (arc.isDivineStrike) {
      const skyY = Math.min(0, y2 - Math.min(viewportHeight, 360));
      const colHeight = Math.max(0, y2 - skyY + 12);

      // Columna celestial translúcida de castigo
      ctx.fillStyle = `rgba(242, 80, 110, ${(0.16 * lifeRatio).toFixed(2)})`;
      ctx.fillRect(snap(x2 - 16), skyY, 32, colHeight);
      ctx.fillStyle = `rgba(243, 215, 191, ${(0.22 * lifeRatio).toFixed(2)})`;
      ctx.fillRect(snap(x2 - 6), skyY, 12, colHeight);

      // Cráter eléctrico en el suelo (diamante expansivo + arcos radiales)
      drawDivineGroundDiamond(ctx, x2, y2 + 10, 1 - lifeRatio);

      // Rayo principal grueso de 3 capas cayendo del cielo
      drawDivineBolt(ctx, x2 + 6, skyY, x2, y2 + 2, jFrame + i * 7, 3);

      // Destello pixel-art en el epicentro (fallback en cruz si no hay DOM canvas)
      const star = getBoltImpactSprite('star');
      if (lifeRatio > 0.35 && star) {
        ctx.drawImage(star, snap(x2 - star.width * 0.5), snap(y2 - star.height * 0.5), star.width, star.height);
      } else if (lifeRatio > 0.35) {
        px(ctx, x2 - 16, y2 - 2, 16, 2, DAWN_PALETTE.crimson);
        px(ctx, x2 - 2, y2 - 16, 2, 16, DAWN_PALETTE.crimson);
        px(ctx, x2 - 10, y2 - 1, 10, 1, DAWN_PALETTE.cream);
        px(ctx, x2 - 1, y2 - 10, 1, 10, DAWN_PALETTE.cream);
      }
    } else {
      drawDivineBolt(ctx, x1, y1, x2, y2, jFrame + i * 11, 1);
      const impact = getBoltImpactSprite((i & 1) === 0 ? 'diag' : 'star');
      if (lifeRatio > 0.35 && impact) {
        ctx.drawImage(impact, snap(x2 - impact.width * 0.5), snap(y2 - impact.height * 0.5), impact.width, impact.height);
      } else if (lifeRatio > 0.4) {
        px(ctx, x2 - 6, y2 - 1, 6, 1, DAWN_PALETTE.cream);
        px(ctx, x2 - 1, y2 - 6, 1, 6, DAWN_PALETTE.crimson);
      }
    }
  }
}

function drawDivineGroundDiamond(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  progress: number
): void {
  const r = 10 + progress * 38;
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    px(
      ctx,
      gx + Math.cos(a) * r,
      gy + Math.sin(a) * r * 0.45,
      progress < 0.45 ? 2 : 1,
      1,
      i % 2 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }
  if (progress < 0.55) {
    for (let k = 0; k < 4; k++) {
      const ang = k * (Math.PI * 0.5) + 0.4;
      const ax = gx + Math.cos(ang) * (r * 0.85);
      const ay = gy + Math.sin(ang) * (r * 0.4);
      px(ctx, ax, ay, 3, 1, DAWN_PALETTE.cream);
      px(ctx, ax + 4, ay - 2, 2, 1, DAWN_PALETTE.crimson);
    }
  }
}

function drawDivineBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  mainThickness: number
): void {
  const segs = mainThickness > 2 ? 8 : 6;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const amp = mainThickness > 2 ? 18 : 12;

  const ptsX: number[] = [x1];
  const ptsY: number[] = [y1];
  for (let i = 1; i < segs; i++) {
    const f = i / segs;
    const jitter =
      (Math.sin(seed * 21.7 + i * 11.3) + Math.cos(seed * 7.1 - i * 5.9) * 0.5) * amp;
    ptsX.push(snap(x1 + dx * f + nx * jitter));
    ptsY.push(snap(y1 + dy * f + ny * jitter));
  }
  ptsX.push(x2);
  ptsY.push(y2);

  const stepDiv = mainThickness > 2 ? P * 2 : P;
  const strokePass = (size: number, color: string) => {
    ctx.fillStyle = color;
    const blockPx = size * P;
    const half = Math.floor(size * 0.5) * P;
    for (let i = 0; i < ptsX.length - 1; i++) {
      const ax = ptsX[i];
      const ay = ptsY[i];
      const bx = ptsX[i + 1];
      const by = ptsY[i + 1];
      const steps = Math.max(3, Math.ceil(Math.hypot(bx - ax, by - ay) / stepDiv));
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        ctx.fillRect(
          snap(ax + (bx - ax) * frac) - half,
          snap(ay + (by - ay) * frac) - half,
          blockPx,
          blockPx
        );
      }
    }
  };

  // Contraste de alto voltaje en 3 capas: sombra void -> corona carmesí -> núcleo crema
  strokePass(mainThickness + 4, DAWN_PALETTE.void);
  strokePass(mainThickness + 2, DAWN_PALETTE.crimson);
  strokePass(mainThickness, DAWN_PALETTE.cream);

  // Ramificaciones laterales quebradas
  const forkIndices = mainThickness > 2 ? [2, 4, 6] : [3];
  for (let k = 0; k < forkIndices.length; k++) {
    const fi = forkIndices[k];
    if (fi >= ptsX.length) continue;
    const baseX = ptsX[fi];
    const baseY = ptsY[fi];
    const side = (fi + seed) % 2 === 0 ? 1 : -1;
    const midX = baseX + nx * 16 * side + dx * 0.08;
    const midY = baseY + ny * 16 * side + dy * 0.08;
    const endX = midX + nx * 18 * side + dx * 0.14;
    const endY = midY + ny * 12 * side + dy * 0.14;

    drawForkSegment(ctx, baseX, baseY, midX, midY, DAWN_PALETTE.cream);
    drawForkSegment(ctx, midX, midY, endX, endY, DAWN_PALETTE.crimson);
  }
}

function drawForkSegment(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  color: string
): void {
  const steps = 8;
  for (let s = 0; s <= steps; s++) {
    const frac = s / steps;
    px(ctx, ax + (bx - ax) * frac, ay + (by - ay) * frac, s < 4 ? 2 : 1, 1, color);
  }
}

/**
 * 4A. REVÓLVER DEL ERRANTE — Sello Demoníaco en el suelo + Archidemonio 36×32 detrás del Héroe.
 * Se dibuja ANTES del sprite del Héroe para que el demonio emerja desde atrás.
 */
export function drawDemonicRevolverAura(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  aimAngle: number,
  player: Readonly<PlayerState>,
  elapsedSeconds: number
): void {
  if (
    player.weaponId !== 'revolver' ||
    (player.empoweredMagShots <= 0 && player.aceIgnitionTimer <= 0)
  ) {
    return;
  }

  const ignitionPulse =
    player.aceIgnitionTimer > 0.65
      ? Math.min(1, (player.aceIgnitionTimer - 0.65) / 0.6)
      : 0;

  // 1) Sello ritual demoníaco en el suelo (aro carmesí + pentagrama rotativo)
  const sealR = ignitionPulse > 0 ? 22 + (1 - ignitionPulse) * 26 : 36;
  const sealAlpha = ignitionPulse > 0 ? 0.92 : 0.48 + Math.sin(elapsedSeconds * 7) * 0.12;
  ctx.save();
  ctx.globalAlpha = sealAlpha;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + elapsedSeconds * 1.6;
    px(
      ctx,
      hx + Math.cos(a) * sealR,
      hy + 16 + Math.sin(a) * sealR * 0.36,
      2,
      1,
      i % 4 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }

  const ptsX: number[] = [];
  const ptsY: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + elapsedSeconds * 1.4 - Math.PI * 0.5;
    ptsX.push(hx + Math.cos(a) * (sealR - 4));
    ptsY.push(hy + 16 + Math.sin(a) * (sealR - 4) * 0.36);
  }
  for (let k = 0; k < 5; k++) {
    const idxA = PENTAGRAM_ORDER[k];
    const idxB = PENTAGRAM_ORDER[k + 1];
    for (let s = 0; s <= 9; s++) {
      const f = s / 9;
      px(
        ctx,
        ptsX[idxA] + (ptsX[idxB] - ptsX[idxA]) * f,
        ptsY[idxA] + (ptsY[idxB] - ptsY[idxA]) * f,
        1,
        1,
        DAWN_PALETTE.crimson
      );
    }
  }
  ctx.restore();

  // 2) Rostro del Archidemonio 36×32 emergiendo detrás del Héroe durante la ignición
  if (player.aceIgnitionTimer <= 0) {
    return;
  }

  const dp = Math.min(1, Math.max(0, 1 - player.aceIgnitionTimer / ACE_IGNITION_DURATION));
  const rise = Math.min(1, dp / 0.22);
  const fade = dp < 0.65 ? rise : Math.max(0, (1 - dp) / 0.35);
  if (fade <= 0.04) {
    return;
  }

  const dy = hy - 48 - (1 - rise) * 14 + Math.sin(elapsedSeconds * 9) * 3;

  ctx.save();
  ctx.globalAlpha = fade * 0.85;
  drawPixelFlamePlume(ctx, hx - 16, dy + 18, 11 * fade + 4, elapsedSeconds * 18);
  drawPixelFlamePlume(ctx, hx + 16, dy + 18, 11 * fade + 4, elapsedSeconds * 18 + 2.2);
  ctx.restore();

  drawDemonVisageSprite(ctx, hx + 2, dy - 6, fade);

  // Hilos de chispas demoníacas fluyendo desde las fauces hacia el revólver
  if (dp < 0.72) {
    const gunX = hx + Math.cos(aimAngle) * 18;
    const gunY = hy + 4 + Math.sin(aimAngle) * 18;
    const mawY = dy + 16;
    for (let i = 0; i < 6; i++) {
      const sp = (elapsedSeconds * 3.5 + i * 0.18) % 1;
      const tx = hx + 2 + (gunX - (hx + 2)) * sp + Math.sin(sp * 8 + i) * 3;
      const ty = mawY + (gunY - mawY) * sp;
      px(ctx, tx, ty, 2, 1, i % 2 === 0 ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream);
    }
  }
}

function drawDemonVisageSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  alpha: number
): void {
  const h = DEMON_VISAGE_GRID.length;
  const w = DEMON_VISAGE_GRID[0].length;
  const x0 = snap(cx - (w * P) * 0.5);
  const y0 = snap(cy - (h * P) * 0.5);

  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  const cached = getDemonVisageCanvas();
  if (cached) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cached, x0, y0);
  } else {
    drawPixelGridDirect(ctx, DEMON_VISAGE_GRID, x0, y0);
  }
  ctx.restore();
}

function drawMiniDemonSigilSprite(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const h = MINI_DEMON_SIGIL_GRID.length;
  const w = MINI_DEMON_SIGIL_GRID[0].length;
  const x0 = snap(cx - (w * P) * 0.5);
  const y0 = snap(cy - (h * P) * 0.5);

  const cached = getMiniSigilCanvas();
  if (cached) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cached, x0, y0);
  } else {
    drawPixelGridDirect(ctx, MINI_DEMON_SIGIL_GRID, x0, y0);
  }
}

/**
 * 4B. REVÓLVER DEL ERRANTE — Llamas rojas envolviendo el arma + micro-sigilo demoníaco 11×9.
 * Se dibuja DESPUÉS del sprite del arma para que el fuego suba naturalmente hacia arriba.
 */
export function drawIgnitedRevolverEffects(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  aimAngle: number,
  recoil: number,
  player: Readonly<PlayerState>,
  elapsedSeconds: number
): void {
  if (player.weaponId !== 'revolver' || player.empoweredMagShots <= 0 || player.isReloading) {
    return;
  }

  const cosA = Math.cos(aimAngle);
  const sinA = Math.sin(aimAngle);
  const cylX = hx + cosA * (16 - recoil);
  const cylY = hy + 4 + sinA * (16 - recoil);
  const tipX = hx + cosA * (25 - recoil);
  const tipY = hy + 4 + sinA * (25 - recoil);

  // Aro de ignición al terminar la 4ta recarga
  if (player.aceIgnitionTimer > 0.7) {
    const pulse = (player.aceIgnitionTimer - 0.7) / 0.55;
    const r = 10 + (1 - pulse) * 26;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + elapsedSeconds * 5;
      px(
        ctx,
        cylX + Math.cos(a) * r,
        cylY + Math.sin(a) * r,
        2,
        2,
        i % 2 === 0 ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream
      );
    }
  }

  // Llamas rojas detalladas lamiendo el tambor y la boca del revólver
  drawPixelFlamePlume(
    ctx,
    cylX,
    cylY - 2,
    6 + Math.sin(elapsedSeconds * 16) * 1.8,
    elapsedSeconds * 14
  );
  drawPixelFlamePlume(
    ctx,
    tipX,
    tipY - 2,
    5 + Math.cos(elapsedSeconds * 19) * 1.4,
    elapsedSeconds * 16 + 2.1
  );

  // Brasas incandescentes desprendiéndose del revólver
  for (let i = 0; i < 3; i++) {
    const ep = (elapsedSeconds * 2.2 + i * 0.33) % 1;
    px(
      ctx,
      cylX + (i - 1) * 5 - ep * 6,
      cylY - 6 - ep * 18,
      1,
      1,
      ep < 0.4 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
  }

  // Micro-sigilo demoníaco 11×9 flotando sobre el arma cuando se disipa el demonio grande
  if (player.aceIgnitionTimer < 0.65) {
    const hoverY = cylY - 24 + Math.sin(elapsedSeconds * 8) * 2.5;
    drawMiniDemonSigilSprite(ctx, cylX, hoverY);
  }
}

/**
 * 4C. REVÓLVER DEL ERRANTE — Bala potenciada "As bajo la Manga" (cometa en fuego rojo).
 */
export function drawEmpoweredFlameBullet(
  ctx: CanvasRenderingContext2D,
  bullet: Readonly<BulletState>,
  camX: number,
  camY: number,
  elapsedSeconds: number
): void {
  const sx = bullet.x - camX;
  const sy = bullet.y - camY;
  const angle = Math.atan2(bullet.vy, bullet.vx);

  ctx.save();
  ctx.translate(snap(sx), snap(sy));
  ctx.rotate(angle);

  // Cola de cometa demoníaca carmesí/crema con ceniza #252130
  for (let k = 1; k <= 6; k++) {
    const tx = -k * 6;
    const wave = Math.round(Math.sin(elapsedSeconds * 28 + k * 1.4 + bullet.id) * 2.5);
    const h = k < 3 ? 3 : k < 5 ? 2 : 1;
    if (k === 6) {
      px(ctx, tx, wave, 2, 1, DAWN_PALETTE.void);
    } else {
      px(ctx, tx, -h + wave, 3, h + 1, DAWN_PALETTE.crimson);
      if (k < 4) {
        px(ctx, tx, -1 + Math.round(wave * 0.5), 2, 1, DAWN_PALETTE.cream);
      }
    }
  }

  // Cabeza de proyectil envuelta en llamas (borde void -> fuego carmesí -> punta crema)
  px(ctx, -4, -6, 6, 6, DAWN_PALETTE.void);
  px(ctx, -2, -4, 5, 4, DAWN_PALETTE.crimson);
  px(ctx, 2, -2, 3, 2, DAWN_PALETTE.cream);

  // Chispas laterales
  const j = (Math.floor(elapsedSeconds * 24 + bullet.id) % 3) * P;
  px(ctx, -14, -8 - j, 1, 1, DAWN_PALETTE.crimson);
  px(ctx, -24, 6 + (j % 4), 1, 1, DAWN_PALETTE.cream);

  ctx.restore();
}

/** Estallido de llamas carmesí cuando impacta una bala demoníaca del As bajo la Manga. */
export function drawAceImpactFlareVfx(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: Readonly<ShockwaveState>,
  elapsedSeconds: number
): void {
  const ratio = Math.max(0, sw.life / Math.max(0.01, sw.maxLife));
  const mainH = Math.max(5, Math.round(12 * ratio));
  const sideH = Math.max(4, Math.round(8 * ratio));
  drawPixelFlamePlume(ctx, sx, sy + 6, mainH, elapsedSeconds * 22);
  if (ratio > 0.35) {
    drawPixelFlamePlume(ctx, sx - 10, sy + 4, sideH, elapsedSeconds * 24 + 1.5);
    drawPixelFlamePlume(ctx, sx + 10, sy + 4, sideH, elapsedSeconds * 24 + 3.0);
    px(ctx, sx - 10, sy - 2, 10, 2, DAWN_PALETTE.cream);
  }
}
