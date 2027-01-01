import { DAWN_PALETTE, EnemyState, HeraldRuntimeState } from '../models/game.models';
import { HERALD_CONSTANTS } from '../engine/boss-herald';
import { BOSS_STRIP_SPECS, bossStripStore } from './boss-strip-store';
import { drawFourPointFlare, drawTaperedBladeSlash } from './centaur-vfx-renderer';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function drawHeraldFloorVfx(
  ctx: CanvasRenderingContext2D,
  boss: Readonly<EnemyState>,
  camX: number,
  camY: number,
  elapsedSeconds: number
): void {
  const hs: HeraldRuntimeState | undefined = boss.herald;
  if (!hs) return;
  const sx = boss.x - camX;
  const sy = boss.y - camY;

  ctx.save();
  // Grietas y cráteres persistentes
  for (let i = 0; i < hs.scars.length; i++) {
    const sc = hs.scars[i];
    const rx = sc.x - camX;
    const ry = sc.y - camY;
    const ratio = clamp01(sc.life / sc.max);
    ctx.globalAlpha = ratio * 0.78;
    if (sc.kind === 'line') {
      drawTaperedBladeSlash(ctx, rx, ry, sc.ang, sc.halfLen, 14, 0, DAWN_PALETTE.void, null, null, 1);
      if (ratio > 0.5) {
        drawTaperedBladeSlash(ctx, rx, ry, sc.ang, sc.halfLen * 0.9, 4, 0, DAWN_PALETTE.crimson, null, null, 1);
      }
    } else if (sc.kind === 'crater') {
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.beginPath();
      ctx.ellipse(rx, ry, sc.halfLen, sc.halfLen * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawTaperedBladeSlash(ctx, rx, ry, sc.ang, sc.halfLen, 12, 0, DAWN_PALETTE.void, null, null, 1);
      drawTaperedBladeSlash(ctx, rx, ry, -sc.ang, sc.halfLen, 12, 0, DAWN_PALETTE.void, null, null, 1);
      if (sc.kind === 'star8') {
        drawTaperedBladeSlash(ctx, rx, ry, 0, sc.halfLen * 1.15, 13, 0, DAWN_PALETTE.void, null, null, 1);
        drawTaperedBladeSlash(ctx, rx, ry, Math.PI / 2, sc.halfLen * 0.72, 13, 0, DAWN_PALETTE.void, null, null, 1);
      }
      if (ratio > 0.55) {
        drawTaperedBladeSlash(ctx, rx, ry, sc.ang, sc.halfLen * 0.85, 3.5, 0, DAWN_PALETTE.crimson, null, null, 1);
        drawTaperedBladeSlash(ctx, rx, ry, -sc.ang, sc.halfLen * 0.85, 3.5, 0, DAWN_PALETTE.crimson, null, null, 1);
      }
    }
  }
  ctx.globalAlpha = 1;

  // Aviso Guillotina del Eclipse
  if (hs.phaseState === 'tele_guillotine') {
    const pr = clamp01(1 - hs.timer / HERALD_CONSTANTS.GUILLOTINE_TELEGRAPH);
    const len = HERALD_CONSTANTS.GUILLOTINE_LEN;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(hs.ang);
    ctx.fillStyle = 'rgba(242, 80, 110, 0.18)';
    ctx.fillRect(0, -18, len, 36);
    ctx.fillStyle = pr > 0.78 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    ctx.fillRect(0, -2.5, len * pr, 5);
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -18, len, 36);
    ctx.restore();
  }

  // Aviso Dive-Dash (picada diagonal + carril patín)
  if (hs.phaseState === 'tele_divedash') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(hs.ang);
    ctx.fillStyle = 'rgba(242, 80, 110, 0.2)';
    ctx.fillRect(75, -16, 235, 32);
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 2;
    ctx.strokeRect(75, -16, 235, 32);
    const scroll = (elapsedSeconds * 120) % 28;
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2.2;
    for (let cx = 82 + scroll; cx < 296; cx += 28) {
      ctx.beginPath();
      ctx.moveTo(cx - 7, -8);
      ctx.lineTo(cx + 4, 0);
      ctx.lineTo(cx - 7, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Diana aérea (X en caída simple, estrella 8 puntas en F3 caída doble)
  if (hs.phaseState === 'dive_rise' || hs.phaseState === 'dive_lock') {
    const isStar8 = hs.diveCount === 2;
    const rad = isStar8 ? HERALD_CONSTANTS.DIVE_RADIUS_P3 : HERALD_CONSTANTS.DIVE_RADIUS_P2;
    const lockDur = isStar8 ? HERALD_CONSTANTS.DIVE_LOCK_DUR_P3 : HERALD_CONSTANTS.DIVE_LOCK_DUR;
    const pr = hs.phaseState === 'dive_lock' ? clamp01(1 - hs.timer / lockDur) : 0.25;
    const hot = pr > 0.78;
    const col = hot ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    const tx = hs.targetX - camX;
    const ty = hs.targetY - camY;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.fillStyle = `rgba(242, 80, 110, ${0.12 + pr * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = hot ? 3 : 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rad, rad * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawTaperedBladeSlash(ctx, 0, 0, 0.56, rad + 28, 6 + pr * 7, 0, col, null, null, 1);
    drawTaperedBladeSlash(ctx, 0, 0, -0.56, rad + 28, 6 + pr * 7, 0, col, null, null, 1);
    if (isStar8) {
      drawTaperedBladeSlash(ctx, 0, 0, 0, rad + 42, 7 + pr * 8, 0, col, null, null, 1);
      drawTaperedBladeSlash(ctx, 0, 0, Math.PI / 2, rad * 0.85, 7 + pr * 8, 0, col, null, null, 1);
    }
    drawFourPointFlare(ctx, 0, 0, 10 + pr * 12, 3 + pr * 2, DAWN_PALETTE.crimson, DAWN_PALETTE.cream, elapsedSeconds * 3);
    ctx.restore();
  }

  // Carril de Triple Blink Z
  if (hs.phaseState === 'zblink_tele') {
    const seg = hs.zSegments[hs.zIndex];
    if (seg) {
      const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
      const ang = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      const pr = clamp01(1 - hs.timer / HERALD_CONSTANTS.ZBLINK_TELE_DUR);
      ctx.save();
      ctx.translate(seg.x1 - camX, seg.y1 - camY);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(242, 80, 110, 0.2)';
      ctx.fillRect(0, -14, len, 28);
      ctx.strokeStyle = pr > 0.72 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(0, -14, len, 28);
      ctx.restore();
    }
  }

  // Carriles de clones y embestida final real
  for (let i = 0; i < hs.clones.length; i++) {
    const cl = hs.clones[i];
    if (cl.t < 0 || cl.t >= cl.teleDur) continue;
    const len = Math.hypot(cl.tx - cl.sx, cl.ty - cl.sy);
    const ang = Math.atan2(cl.ty - cl.sy, cl.tx - cl.sx);
    ctx.save();
    ctx.translate(cl.sx - camX, cl.sy - camY);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(242, 80, 110, 0.18)';
    ctx.fillRect(0, -12, len, 24);
    ctx.strokeStyle = cl.t > cl.teleDur * 0.75 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  if (hs.phaseState === 'clones_final_tele') {
    const len = Math.hypot(hs.targetX - hs.startX, hs.targetY - hs.startY);
    const ang = Math.atan2(hs.targetY - hs.startY, hs.targetX - hs.startX);
    ctx.save();
    ctx.translate(hs.startX - camX, hs.startY - camY);
    ctx.rotate(ang);
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Succión Sol Negro
  if (hs.phaseState === 'blacksun_charge') {
    const pr = clamp01(1 - hs.timer / HERALD_CONSTANTS.BLACKSUN_CHARGE_DUR);
    const r = 135 - pr * 112;
    ctx.save();
    ctx.translate(sx, sy - hs.z - 18);
    ctx.strokeStyle = DAWN_PALETTE.void;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pr > 0.75 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ecos carmesí y clones espectrales
  const spec = BOSS_STRIP_SPECS.night_herald;
  const dw = spec.frameW * spec.scale;
  const dh = spec.frameH * spec.scale;
  for (let i = 0; i < hs.afterimages.length; i++) {
    const af = hs.afterimages[i];
    const emis = bossStripStore.getFrame('night_herald', af.frame, 'emissive');
    if (!emis) continue;
    ctx.globalAlpha = clamp01(af.life / af.max) * 0.44;
    ctx.save();
    ctx.translate(Math.round(af.x - camX), Math.round(af.y - af.z - camY));
    if (af.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(emis, -Math.round(dw * spec.anchorX), -Math.round(dh * spec.anchorY), dw, dh);
    ctx.restore();
  }
  const cloneEmis = bossStripStore.getFrame('night_herald', 2, 'emissive');
  if (cloneEmis) {
    for (let i = 0; i < hs.clones.length; i++) {
      const cl = hs.clones[i];
      if (cl.t < cl.teleDur || cl.t > cl.teleDur + cl.dashDur) continue;
      const u = (cl.t - cl.teleDur) / cl.dashDur;
      const cx = cl.sx + (cl.tx - cl.sx) * u;
      const cy = cl.sy + (cl.ty - cl.sy) * u;
      ctx.globalAlpha = 0.85;
      ctx.save();
      ctx.translate(Math.round(cx - camX), Math.round(cy - camY));
      if (cl.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(cloneEmis, -Math.round(dw * spec.anchorX), -Math.round(dh * spec.anchorY), dw, dh);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawHeraldOverlayVfx(
  ctx: CanvasRenderingContext2D,
  boss: Readonly<EnemyState>,
  camX: number,
  camY: number
): void {
  const hs: HeraldRuntimeState | undefined = boss.herald;
  if (!hs) return;
  ctx.save();

  for (let i = 0; i < hs.lines.length; i++) {
    const ln = hs.lines[i];
    const f = clamp01(1 - ln.t / ln.max);
    const p = clamp01(ln.t / 0.08);
    ctx.globalAlpha = f;
    drawTaperedBladeSlash(
      ctx,
      (ln.x1 + ln.x2) / 2 - camX,
      (ln.y1 + ln.y2) / 2 - camY,
      ln.ang,
      ln.halfLen,
      ln.thick * f,
      0,
      f > 0.65 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson,
      DAWN_PALETTE.crimson,
      DAWN_PALETTE.void,
      p
    );
    if (f > 0.4) {
      drawFourPointFlare(
        ctx,
        ln.x1 - camX,
        ln.y1 - camY,
        34 * f,
        8 * f,
        DAWN_PALETTE.crimson,
        DAWN_PALETTE.cream,
        ln.ang + 0.3
      );
    }
  }

  ctx.globalAlpha = 1;
  for (let i = 0; i < hs.rings.length; i++) {
    const rg = hs.rings[i];
    const u = clamp01(rg.t / rg.max);
    const f = 1 - u;
    const rad = rg.r + (rg.maxR - rg.r) * Math.pow(u, 0.72);
    ctx.strokeStyle = DAWN_PALETTE.void;
    ctx.lineWidth = (rg.crimson ? 14 : 10) * f + 4;
    ctx.beginPath();
    ctx.ellipse(rg.x - camX, rg.y - camY, rad, rad * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rg.crimson ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
    ctx.lineWidth = (rg.crimson ? 8 : 5) * f;
    ctx.beginPath();
    ctx.ellipse(rg.x - camX, rg.y - camY, rad, rad * 0.58, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
