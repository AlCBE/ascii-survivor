import { CentaurRuntimeState, DAWN_PALETTE, EnemyState } from '../models/game.models';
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
  // Grietas oscuras persistentes tras detonación en X
  for (let i = 0; i < cs.floorScars.length; i++) {
    const sc = cs.floorScars[i];
    const rx = sc.x - camX;
    const ry = sc.y - camY;
    ctx.globalAlpha = Math.min(1, sc.life / sc.max) * 0.72;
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

  // Guía de cono limpio para Ráfaga frontal tipo E
  if (cs.phaseState === 'tele_cone' || cs.coneFlurry) {
    const a = cs.coneFlurry ? cs.coneFlurry.ang : cs.ang;
    const reach = cs.coneFlurry ? cs.coneFlurry.reach : 144;
    const ha = cs.coneFlurry ? cs.coneFlurry.halfArc : 0.68;
    ctx.save();
    ctx.translate(sx, sy - 8);
    ctx.fillStyle = 'rgba(242, 80, 110, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach, a - ha, a + ha);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - ha) * reach, Math.sin(a - ha) * reach);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a + ha) * reach, Math.sin(a + ha) * reach);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, reach, a - ha, a + ha);
    ctx.stroke();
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

  for (let i = 0; i < cs.coneWaves.length; i++) {
    const cw = cs.coneWaves[i];
    const a = Math.max(0, cw.life / cw.max);
    ctx.globalAlpha = Math.min(1, a * 1.45);
    drawScytheWaveArc(
      ctx,
      cw.x - camX,
      cw.y - camY,
      cw.ang,
      cw.r,
      cw.arc,
      cw.thick * (0.45 + a * 0.7),
      cw.crimson ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream,
      cw.crimson ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson
    );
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
