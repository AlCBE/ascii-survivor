import { CentaurRuntimeState, CentaurSweepState, DAWN_PALETTE, EnemyState } from '../models/game.models';
import { CENTAUR_CONSTANTS } from '../engine/boss-centaur';
import { BOSS_STRIP_SPECS, bossStripStore } from './boss-strip-store';

let cachedScytheSprite: HTMLCanvasElement | null = null;

function getScytheSprite(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedScytheSprite) return cachedScytheSprite;

  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 60;
  const g = c.getContext('2d');
  if (!g) return null;
  g.imageSmoothingEnabled = false;

  // Banderín carmesí rasgado bajo la guarda
  g.fillStyle = DAWN_PALETTE.void;
  g.beginPath();
  g.moveTo(14, 15);
  g.lineTo(2, 26);
  g.lineTo(8, 28);
  g.lineTo(4, 36);
  g.lineTo(15, 22);
  g.closePath();
  g.fill();
  g.fillStyle = DAWN_PALETTE.crimson;
  g.beginPath();
  g.moveTo(14, 17);
  g.lineTo(4, 25);
  g.lineTo(9, 27);
  g.lineTo(6, 33);
  g.lineTo(14, 22);
  g.closePath();
  g.fill();

  // Asta gruesa de hierro y contrapeso con punta
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(13, 6, 7, 46);
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(15, 8, 3, 42);
  g.fillStyle = DAWN_PALETTE.void;
  g.beginPath();
  g.moveTo(12, 50);
  g.lineTo(21, 50);
  g.lineTo(16.5, 59);
  g.closePath();
  g.fill();
  g.fillStyle = DAWN_PALETTE.cream;
  g.fillRect(15, 51, 3, 4);

  // Guarda con púas
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(8, 12, 17, 6);
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(10, 14, 13, 2);
  g.fillStyle = DAWN_PALETTE.cream;
  g.fillRect(7, 13, 2, 3);
  g.fillRect(24, 13, 2, 3);

  // Hoja curva en media luna y runa carmesí
  g.fillStyle = DAWN_PALETTE.void;
  g.beginPath();
  g.moveTo(15, 6);
  g.quadraticCurveTo(47, 4, 46, 36);
  g.quadraticCurveTo(36, 16, 15, 16);
  g.closePath();
  g.fill();
  g.fillStyle = DAWN_PALETTE.sage;
  g.beginPath();
  g.moveTo(16, 8);
  g.quadraticCurveTo(41, 7, 43, 31);
  g.quadraticCurveTo(35, 15, 16, 14);
  g.closePath();
  g.fill();
  g.fillStyle = DAWN_PALETTE.cream;
  g.beginPath();
  g.moveTo(20, 9);
  g.quadraticCurveTo(43, 8, 44, 32);
  g.quadraticCurveTo(39, 13, 20, 11);
  g.closePath();
  g.fill();
  g.fillStyle = DAWN_PALETTE.crimson;
  g.beginPath();
  g.moveTo(26, 11);
  g.lineTo(31, 14);
  g.lineTo(26, 17);
  g.lineTo(22, 14);
  g.closePath();
  g.fill();
  g.fillStyle = DAWN_PALETTE.cream;
  g.fillRect(25, 13, 2, 2);

  cachedScytheSprite = c;
  return c;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function drawTaperedBladeSlash(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  halfLen: number,
  thickness: number,
  curve: number,
  fillCol: string,
  rimCol: string | null,
  outlineCol: string | null,
  progress = 1
): void {
  const segs = 16;
  const start = -halfLen;
  const end = -halfLen + halfLen * 2 * Math.max(0.08, Math.min(1, progress));
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = start + (end - start) * u;
    const norm = x / halfLen;
    const bell = Math.pow(Math.max(0, 1 - norm * norm), 1.35);
    const archY = Math.cos(norm * Math.PI * 0.5) * curve;
    const w = thickness * bell;
    outer.push([x, archY - w * 0.62]);
    inner.push([x, archY + w * 0.38]);
  }
  const trace = (extra: number): void => {
    ctx.beginPath();
    for (let i = 0; i < outer.length; i++) {
      const ex = i === 0 || i === outer.length - 1 ? 0 : extra;
      const [x, y] = outer[i];
      if (i === 0) ctx.moveTo(x, y - ex);
      else ctx.lineTo(x, y - ex);
    }
    for (let i = inner.length - 1; i >= 0; i--) {
      const ex = i === 0 || i === inner.length - 1 ? 0 : extra;
      const [x, y] = inner[i];
      ctx.lineTo(x, y + ex);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  if (outlineCol) {
    ctx.fillStyle = outlineCol;
    trace(4.5);
    ctx.fill();
  }
  if (rimCol) {
    ctx.fillStyle = rimCol;
    trace(1.8);
    ctx.fill();
  }
  ctx.fillStyle = fillCol;
  trace(0);
  ctx.fill();
  ctx.restore();
}

export function drawFourPointFlare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  thick: number,
  colOuter: string,
  colCore: string,
  rot = 0
): void {
  const star = (r: number, t: number, col: string): void => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2);
      const ma = a + Math.PI / 4;
      const ox = Math.cos(a) * r;
      const oy = Math.sin(a) * r;
      const ix = Math.cos(ma) * t;
      const iy = Math.sin(ma) * t;
      if (i === 0) ctx.moveTo(ox, oy);
      else ctx.lineTo(ox, oy);
      ctx.lineTo(ix, iy);
    }
    ctx.closePath();
    ctx.fill();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  star(radius + 6, thick + 3, DAWN_PALETTE.void);
  star(radius, thick, colOuter);
  star(radius * 0.62, thick * 0.52, colCore);
  ctx.restore();
}

function drawScytheWaveArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  radius: number,
  spreadArc: number,
  thick: number,
  colRim: string,
  colCore: string
): void {
  const segs = 14;
  const a0 = angle - spreadArc / 2;
  const a1 = angle + spreadArc / 2;
  const build = (rad: number, thk: number): void => {
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = a0 + (a1 - a0) * u;
      const bell = Math.pow(Math.sin(u * Math.PI), 0.78);
      const rr = rad + thk * 0.55 * bell;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    for (let i = segs; i >= 0; i--) {
      const u = i / segs;
      const a = a0 + (a1 - a0) * u;
      const bell = Math.pow(Math.sin(u * Math.PI), 0.78);
      const rr = rad - thk * 0.85 * bell;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = DAWN_PALETTE.void;
  build(radius, thick + 6);
  ctx.fill();
  ctx.fillStyle = colRim;
  build(radius, thick + 1);
  ctx.fill();
  ctx.fillStyle = colCore;
  build(radius + thick * 0.14, thick * 0.52);
  ctx.fill();
  ctx.restore();
}

function drawArcBand(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  aStart: number,
  aEnd: number,
  innerR: number,
  outerR: number,
  fill: string
): void {
  const ccw = aEnd < aStart;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, aStart, aEnd, ccw);
  ctx.arc(cx, cy, innerR, aEnd, aStart, !ccw);
  ctx.closePath();
  ctx.fill();
}

function drawTaperedArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  aTail: number,
  aHead: number,
  outerR: number,
  maxThick: number,
  fill: string,
  headBias = 0.55
): void {
  const segs = 22;
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = aTail + (aHead - aTail) * u;
    const base = Math.pow(Math.sin(u * Math.PI), 0.72);
    const weight = base * ((1 - headBias) + headBias * u * 1.45);
    const th = maxThick * weight;
    outer.push([cx + Math.cos(a) * (outerR + th * 0.08), cy + Math.sin(a) * (outerR + th * 0.08)]);
    inner.push([cx + Math.cos(a) * Math.max(12, outerR - th), cy + Math.sin(a) * Math.max(12, outerR - th)]);
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < outer.length; i++) {
    const [x, y] = outer[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = inner.length - 1; i >= 0; i--) {
    const [x, y] = inner[i];
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawGiantCurvedSlash(
  ctx: CanvasRenderingContext2D,
  sw: CentaurSweepState,
  camX: number,
  camY: number
): void {
  const rx = sw.x - camX;
  const ry = sw.y - camY;
  const aStart = sw.ang - sw.halfArc * sw.sweepDir;
  const aEnd = sw.ang + sw.halfArc * sw.sweepDir;
  const span = aEnd - aStart;
  const prog = clamp01(sw.t / sw.activeDur);
  const fade = clamp01(1 - (sw.t - sw.activeDur * 0.85) / (sw.max - sw.activeDur * 0.85));
  if (fade <= 0) return;

  const headU = Math.max(0.1, prog);
  const tailU = prog < 0.72 ? 0 : (prog - 0.72) * 0.36;
  const aTail = aStart + span * tailU;
  const aHead = aStart + span * headU;
  const thScale = 0.25 + 0.75 * Math.pow(fade, 0.75);
  const outerR = sw.outerRadius - 4 + (1 - fade) * 10;

  ctx.save();
  ctx.globalAlpha = fade;
  // 1) Silueta gruesa oscura para contraste sobre el suelo pizarra
  drawTaperedArc(ctx, rx, ry, aTail, aHead, outerR + 6, 76 * thScale, DAWN_PALETTE.void, 0.6);
  // 2) Estela ancha carmesí
  drawTaperedArc(ctx, rx, ry, aTail, aHead, outerR + 2, 62 * thScale, DAWN_PALETTE.crimson, 0.62);
  // 3) Filo crema incandescente (se enfría a carmesí al final)
  const edgeCol = fade > 0.42 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
  drawTaperedArc(ctx, rx, ry, aTail, aHead, outerR + 1, 26 * thScale, edgeCol, 0.72);
  // 4) Segundo arco cinético interior para transmitir el tamaño real de la guadaña
  drawTaperedArc(ctx, rx, ry, aTail + span * 0.08, aHead - span * 0.04, outerR - 62, 18 * thScale, edgeCol, 0.52);

  if (sw.t <= sw.activeDur + 0.07) {
    const tipR = outerR - 6;
    const tipX = rx + Math.cos(aHead) * tipR;
    const tipY = ry + Math.sin(aHead) * tipR;
    const flareScale = sw.t <= sw.activeDur ? 1 : 1 - (sw.t - sw.activeDur) / 0.07;
    drawFourPointFlare(
      ctx,
      tipX,
      tipY,
      (34 + 14 * Math.sin(headU * Math.PI)) * flareScale,
      8 * flareScale,
      DAWN_PALETTE.crimson,
      DAWN_PALETTE.cream,
      aHead + 0.35
    );
  }
  ctx.restore();
}

export function drawCentaurFloorVfx(
  ctx: CanvasRenderingContext2D,
  boss: Readonly<EnemyState>,
  camX: number,
  camY: number,
  elapsedSeconds: number
): void {
  const cs: CentaurRuntimeState | undefined = boss.centaur;
  if (!cs) return;
  const sx = boss.x - camX;
  const sy = boss.y - camY;

  ctx.save();
  // Grietas oscuras persistentes (cruz en X o zanja curva gigante)
  for (let i = 0; i < cs.floorScars.length; i++) {
    const sc = cs.floorScars[i];
    const rx = sc.x - camX;
    const ry = sc.y - camY;
    const ratio = Math.min(1, sc.life / sc.max);
    if (sc.kind === 'arc') {
      const a0 = (sc.ang ?? 0) - (sc.halfArc ?? 1.38) * (sc.sweepDir ?? 1);
      const a1 = (sc.ang ?? 0) + (sc.halfArc ?? 1.38) * (sc.sweepDir ?? 1);
      const sr = sc.radius ?? CENTAUR_CONSTANTS.SWEEP_RADIUS + 8;
      ctx.globalAlpha = ratio * 0.72;
      drawTaperedArc(ctx, rx, ry, a0, a1, sr, 16, DAWN_PALETTE.void, 0);
      if (sc.life > 1.2) {
        ctx.globalAlpha = ((sc.life - 1.2) / 1.2) * 0.62;
        drawTaperedArc(ctx, rx, ry, a0, a1, sr - 3, 5, DAWN_PALETTE.crimson, 0);
      }
      continue;
    }
    ctx.globalAlpha = ratio * 0.72;
    drawTaperedBladeSlash(ctx, rx, ry, 0.62, sc.half, 10, 0, DAWN_PALETTE.void, null, null, 1);
    drawTaperedBladeSlash(ctx, rx, ry, -0.62, sc.half, 10, 0, DAWN_PALETTE.void, null, null, 1);
    if (sc.life > 1.2) {
      ctx.globalAlpha = ((sc.life - 1.2) / 1.0) * 0.6;
      drawTaperedBladeSlash(ctx, rx, ry, 0.62, sc.half * 0.8, 3, 0, DAWN_PALETTE.crimson, null, null, 1);
      drawTaperedBladeSlash(ctx, rx, ry, -0.62, sc.half * 0.8, 3, 0, DAWN_PALETTE.crimson, null, null, 1);
    }
  }
  ctx.globalAlpha = 1;

  // Fisuras afiladas en X de aviso
  for (let i = 0; i < cs.xMarks.length; i++) {
    const xm = cs.xMarks[i];
    const rx = xm.x - camX;
    const ry = xm.y - camY;
    const pr = 1 - Math.max(0, xm.t / xm.max);
    const pulse = 0.65 + 0.35 * Math.sin(elapsedSeconds * 28);
    ctx.globalAlpha = 0.35 + pr * 0.55;
    const col = pr > 0.75 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    drawTaperedBladeSlash(ctx, rx, ry, 0.62, xm.half, 11 + pr * 8, 0, col, DAWN_PALETTE.crimson, DAWN_PALETTE.void, 1);
    drawTaperedBladeSlash(ctx, rx, ry, -0.62, xm.half, 11 + pr * 8, 0, col, DAWN_PALETTE.crimson, DAWN_PALETTE.void, 1);
    drawFourPointFlare(ctx, rx, ry, 12 + pr * 10 * pulse, 3 + pr * 2, DAWN_PALETTE.crimson, DAWN_PALETTE.cream, elapsedSeconds * 2);
  }
  ctx.globalAlpha = 1;

  // Aviso de semiluna cargándose para el Corte Gigante Curvo
  if (cs.phaseState === 'tele_sweep') {
    const sweepDir = cs.sweepDir ?? 1;
    const ha = CENTAUR_CONSTANTS.SWEEP_HALF_ARC;
    const innerR = CENTAUR_CONSTANTS.SWEEP_INNER_RADIUS;
    const outerR = CENTAUR_CONSTANTS.SWEEP_OUTER_RADIUS;
    const aStart = cs.ang - ha * sweepDir;
    const aEnd = cs.ang + ha * sweepDir;
    const pr = clamp01(1 - cs.timer / CENTAUR_CONSTANTS.SWEEP_TELEGRAPH);
    const aFill = aStart + (aEnd - aStart) * pr;
    const ccw = aEnd < aStart;
    const hot = pr > 0.78;
    const pulse = 0.7 + 0.3 * Math.sin(elapsedSeconds * 30);

    ctx.save();
    ctx.translate(sx, sy - 6);
    drawArcBand(ctx, 0, 0, aStart, aEnd, innerR, outerR, 'rgba(242, 80, 110, 0.14)');
    drawArcBand(
      ctx,
      0,
      0,
      aStart,
      aFill,
      innerR,
      outerR,
      hot ? 'rgba(243, 215, 191, 0.32)' : 'rgba(242, 80, 110, 0.28)'
    );
    ctx.strokeStyle = hot ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    ctx.lineWidth = hot ? 3 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, aStart, aEnd, ccw);
    ctx.stroke();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, innerR, aStart, aEnd, ccw);
    ctx.moveTo(Math.cos(aStart) * innerR, Math.sin(aStart) * innerR);
    ctx.lineTo(Math.cos(aStart) * outerR, Math.sin(aStart) * outerR);
    ctx.moveTo(Math.cos(aEnd) * innerR, Math.sin(aEnd) * innerR);
    ctx.lineTo(Math.cos(aEnd) * outerR, Math.sin(aEnd) * outerR);
    ctx.stroke();
    ctx.setLineDash([]);
    // Destello en el borde de arranque indicando desde qué lado barre la guadaña
    drawFourPointFlare(
      ctx,
      Math.cos(aStart) * (outerR - 30),
      Math.sin(aStart) * (outerR - 30),
      (12 + pr * 12) * pulse,
      3 + pr * 2.5,
      DAWN_PALETTE.crimson,
      DAWN_PALETTE.cream,
      aStart
    );
    ctx.restore();
  }

  // Carril con flechas animadas hacia guadaña clavada o embestida
  if ((cs.phaseState === 'tele_recover' && cs.scythe) || cs.phaseState === 'tele_dash') {
    const ex = cs.phaseState === 'tele_recover' && cs.scythe ? cs.scythe.x - camX : sx + Math.cos(cs.ang) * 235;
    const ey = cs.phaseState === 'tele_recover' && cs.scythe ? cs.scythe.y - camY : sy + Math.sin(cs.ang) * 235;
    const len = Math.hypot(ex - sx, ey - sy);
    const ang = Math.atan2(ey - sy, ex - sx);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(242, 80, 110, 0.22)';
    ctx.fillRect(0, -11, len, 22);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(0, -12, len, 2);
    ctx.fillRect(0, 10, len, 2);
    const scroll = (elapsedSeconds * 110) % 28;
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2.4;
    for (let cx = scroll; cx < len - 12; cx += 28) {
      ctx.beginPath();
      ctx.moveTo(cx - 7, -8);
      ctx.lineTo(cx + 4, 0);
      ctx.lineTo(cx - 7, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ecos carmesí del Centauro en dash
  const spec = BOSS_STRIP_SPECS.eclipse_centaur;
  for (let i = 0; i < cs.afterimages.length; i++) {
    const af = cs.afterimages[i];
    const emis = bossStripStore.getFrame('eclipse_centaur', af.frame, 'emissive');
    if (!emis) continue;
    const dw = spec.frameW * spec.scale;
    const dh = spec.frameH * spec.scale;
    ctx.globalAlpha = (af.life / af.max) * 0.48;
    ctx.save();
    ctx.translate(Math.round(af.x - camX), Math.round(af.y - camY));
    if (af.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(emis, -Math.round(dw * spec.anchorX), -Math.round(dh * spec.anchorY), dw, dh);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Guadaña volando o clavada en el suelo
  if (cs.scythe) {
    const sprite = getScytheSprite();
    const gx = Math.round(cs.scythe.x - camX);
    const gy = Math.round(cs.scythe.y - camY);
    ctx.save();
    ctx.translate(gx, gy);
    if (cs.scythe.flying) {
      drawScytheWaveArc(ctx, 0, 0, cs.scythe.spin, 26, 2.3, 8, DAWN_PALETTE.crimson, DAWN_PALETTE.cream);
      ctx.rotate(cs.scythe.spin);
      if (sprite) ctx.drawImage(sprite, -22, -28, 44, 55);
    } else {
      drawTaperedBladeSlash(ctx, 0, 14, 0, 24, 6, 0, DAWN_PALETTE.void, null, null, 1);
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(elapsedSeconds * 18);
      ctx.beginPath();
      ctx.ellipse(0, 14, 24, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.rotate(-0.36);
      if (sprite) ctx.drawImage(sprite, -22, -38, 44, 55);
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawCentaurOverlayVfx(
  ctx: CanvasRenderingContext2D,
  boss: Readonly<EnemyState>,
  camX: number,
  camY: number
): void {
  const cs: CentaurRuntimeState | undefined = boss.centaur;
  if (!cs) return;
  ctx.save();

  for (let i = 0; i < cs.sweeps.length; i++) {
    drawGiantCurvedSlash(ctx, cs.sweeps[i], camX, camY);
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < cs.xCuts.length; i++) {
    const xc = cs.xCuts[i];
    const rx = xc.x - camX;
    const ry = xc.y - camY;
    const p1 = clamp01(xc.t / 0.08);
    const fade1 = clamp01(1 - (xc.t - 0.14) / 0.42);
    if (fade1 > 0) {
      ctx.globalAlpha = fade1;
      const th1 = xc.thick * (0.28 + 0.72 * Math.pow(fade1, 0.75));
      drawTaperedBladeSlash(
        ctx,
        rx,
        ry,
        0.62,
        xc.half * (0.95 + (1 - fade1) * 0.12),
        th1,
        12,
        fade1 > 0.75 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson,
        DAWN_PALETTE.crimson,
        DAWN_PALETTE.void,
        p1
      );
    }
    if (xc.t >= 0.065) {
      const t2 = xc.t - 0.065;
      const p2 = clamp01(t2 / 0.08);
      const fade2 = clamp01(1 - (t2 - 0.14) / 0.36);
      if (fade2 > 0) {
        ctx.globalAlpha = fade2;
        const th2 = xc.thick * 1.12 * (0.28 + 0.72 * Math.pow(fade2, 0.75));
        drawTaperedBladeSlash(
          ctx,
          rx,
          ry,
          -0.62,
          xc.half * (0.98 + (1 - fade2) * 0.12),
          th2,
          -12,
          fade2 > 0.7 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson,
          DAWN_PALETTE.crimson,
          DAWN_PALETTE.void,
          p2
        );
        if (fade2 > 0.35) {
          drawFourPointFlare(
            ctx,
            rx,
            ry,
            (xc.isHeavy ? 46 : 36) * fade2,
            (xc.isHeavy ? 11 : 9) * fade2,
            DAWN_PALETTE.crimson,
            DAWN_PALETTE.cream,
            0.15 + t2 * 1.2
          );
        }
      }
    }
  }
  ctx.restore();
}
