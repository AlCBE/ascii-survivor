import { CentaurRuntimeState, EnemyState } from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';
import type { BossAIContext, BossDefinition } from './boss-patterns';

export const CENTAUR_CONSTANTS = {
  DIAG_ANGLE: 0.62,
  THROW_SPEED_P1: 440,
  THROW_SPEED_P2: 520,
  THROW_FLIGHT_SECONDS: 0.44,
  RECOVER_SPEED_P1: 560,
  RECOVER_SPEED_P2: 640,
  DASH_SPEED: 470,
  XB_SPEED: 600,
  XA_HALF_LEN: 94,
  XB_HALF_LEN: 108,
  XA_THICK: 24,
  XB_THICK: 30,
  SWEEP_TELEGRAPH: 0.62,
  SWEEP_RADIUS: 158,
  SWEEP_INNER_RADIUS: 28,
  SWEEP_OUTER_RADIUS: 192,
  SWEEP_HALF_ARC: 1.38,
  SWEEP_ACTIVE_DURATION: 0.14,
  SWEEP_VISUAL_LIFE: 0.5,
  SWEEP_SCAR_LIFE: 2.4
} as const;

function normalizeAngleDiff(angle: number, reference: number): number {
  let diff = angle - reference;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function ensureCentaurState(boss: EnemyState): CentaurRuntimeState {
  if (!boss.centaur) {
    boss.centaur = {
      phaseState: 'idle',
      timer: 0,
      punish: 0.35,
      ang: Math.PI,
      targetX: boss.x,
      targetY: boss.y,
      facingLeft: true,
      xMarks: [],
      xCuts: [],
      floorScars: [],
      sweeps: [],
      afterimages: []
    };
  }
  return boss.centaur;
}

function launchSequentialX(
  cs: CentaurRuntimeState,
  x: number,
  y: number,
  half: number,
  thick: number,
  isHeavy: boolean
): void {
  cs.xCuts.push({ x, y, half, thick, isHeavy, t: 0, max: 0.56, hit1: false, hit2: false });
  cs.floorScars.push({ x, y, half: half * 0.92, life: 2.2, max: 2.2 });
}

function startCentaurMove(
  boss: EnemyState,
  cs: CentaurRuntimeState,
  kind: 'throw' | 'dash' | 'xA' | 'xB' | 'sweep',
  angToPlayer: number,
  px: number,
  py: number
): void {
  cs.scythe = undefined;
  boss.vx = 0;
  boss.vy = 0;
  cs.punish = 0;
  cs.ang = angToPlayer;
  cs.facingLeft = Math.cos(angToPlayer) < 0;

  if (kind === 'throw') {
    cs.phaseState = 'tele_throw';
    cs.timer = 0.52;
    return;
  }
  if (kind === 'xB') {
    cs.targetX = px;
    cs.targetY = py;
    cs.phaseState = 'tele_xB1';
    cs.timer = 0.52;
    cs.xMarks.push({ x: px, y: py, half: 96, t: 1.5, max: 1.5 });
    cs.ang = Math.atan2(py - boss.y, px - boss.x);
    return;
  }
  if (kind === 'xA') {
    const cx = boss.x + Math.cos(angToPlayer) * 86;
    const cy = boss.y + Math.sin(angToPlayer) * 62;
    cs.targetX = cx;
    cs.targetY = cy;
    cs.phaseState = 'tele_xA';
    cs.timer = 0.45;
    cs.xMarks.push({ x: cx, y: cy, half: 88, t: 0.45, max: 0.45 });
    return;
  }
  if (kind === 'sweep') {
    cs.phaseState = 'tele_sweep';
    cs.timer = CENTAUR_CONSTANTS.SWEEP_TELEGRAPH;
    cs.ang = angToPlayer;
    cs.facingLeft = Math.cos(angToPlayer) < 0;
    cs.sweepDir = Math.cos(angToPlayer) >= 0 ? 1 : -1;
    return;
  }
  cs.phaseState = 'tele_dash';
  cs.timer = 0.56;
}

function tickCentaurVfx(
  cs: CentaurRuntimeState,
  dt: number,
  ctx: BossAIContext
): void {
  const px = ctx.player.x;
  const py = ctx.player.y;
  const heroHitR = BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS;

  // Cortes en "X" secuenciales (tajo 1 -> 65ms -> tajo 2 + destello central + hit-stop)
  for (let i = cs.xCuts.length - 1; i >= 0; i--) {
    const xc = cs.xCuts[i];
    xc.t += dt;
    const a1 = CENTAUR_CONSTANTS.DIAG_ANGLE;
    const a2 = -CENTAUR_CONSTANTS.DIAG_ANGLE;
    if (!xc.hit1) {
      xc.hit1 = true;
      ctx.onCentaurImpact?.(8, 0, xc.x, xc.y, false);
      const d1 = pointToSegmentDist(
        px,
        py,
        xc.x - Math.cos(a1) * xc.half,
        xc.y - Math.sin(a1) * xc.half,
        xc.x + Math.cos(a1) * xc.half,
        xc.y + Math.sin(a1) * xc.half
      );
      if (d1 < xc.thick * 0.65 + heroHitR) {
        ctx.onPlayerHazardHit?.();
      }
    }
    if (xc.t >= 0.065 && !xc.hit2) {
      xc.hit2 = true;
      ctx.onCentaurImpact?.(xc.isHeavy ? 13 : 10, xc.isHeavy ? 0.08 : 0.05, xc.x, xc.y, xc.isHeavy);
      const d2 = pointToSegmentDist(
        px,
        py,
        xc.x - Math.cos(a2) * xc.half,
        xc.y - Math.sin(a2) * xc.half,
        xc.x + Math.cos(a2) * xc.half,
        xc.y + Math.sin(a2) * xc.half
      );
      if (d2 < xc.thick * 0.65 + heroHitR) {
        ctx.onPlayerHazardHit?.();
      }
    }
    if (xc.t >= xc.max) {
      cs.xCuts.splice(i, 1);
    }
  }

  for (let i = cs.sweeps.length - 1; i >= 0; i--) {
    const sw = cs.sweeps[i];
    sw.t += dt;
    const u = Math.min(1, sw.t / sw.activeDur);
    if (u >= 0.45 && !sw.peakImpactDone) {
      sw.peakImpactDone = true;
      ctx.onCentaurImpact?.(
        14,
        0.07,
        sw.x + Math.cos(sw.ang) * sw.radius,
        sw.y + Math.sin(sw.ang) * sw.radius,
        true
      );
    }
    if (!sw.hit && sw.t <= sw.activeDur + 0.03) {
      const d = Math.hypot(px - sw.x, py - sw.y);
      if (d >= sw.innerRadius - heroHitR && d <= sw.outerRadius + heroHitR) {
        const signed = normalizeAngleDiff(Math.atan2(py - sw.y, px - sw.x), sw.ang) * sw.sweepDir;
        const head = -sw.halfArc + sw.halfArc * 2 * u;
        if (signed >= -sw.halfArc && signed <= head) {
          sw.hit = true;
          ctx.onPlayerHazardHit?.();
        }
      }
    }
    if (sw.t >= sw.max) {
      cs.sweeps.splice(i, 1);
    }
  }
  for (let i = cs.floorScars.length - 1; i >= 0; i--) {
    cs.floorScars[i].life -= dt;
    if (cs.floorScars[i].life <= 0) cs.floorScars.splice(i, 1);
  }
  for (let i = cs.xMarks.length - 1; i >= 0; i--) {
    cs.xMarks[i].t -= dt;
    if (cs.xMarks[i].t <= 0) cs.xMarks.splice(i, 1);
  }
  for (let i = cs.afterimages.length - 1; i >= 0; i--) {
    cs.afterimages[i].life -= dt;
    if (cs.afterimages[i].life <= 0) cs.afterimages.splice(i, 1);
  }

  if (cs.scythe && cs.scythe.flying) {
    cs.scythe.x += cs.scythe.vx * dt;
    cs.scythe.y += cs.scythe.vy * dt;
    cs.scythe.spin += dt * 20;
    cs.scythe.life -= dt;
    if (Math.hypot(cs.scythe.x - px, cs.scythe.y - py) < 24 + heroHitR) {
      ctx.onPlayerHazardHit?.();
    }
    if (cs.scythe.life <= 0) {
      cs.scythe.flying = false;
      ctx.onCentaurImpact?.(4.5, 0, cs.scythe.x, cs.scythe.y, false);
    }
  }
}

/**
 * IA exclusiva del Jefe 3 — El Centauro del Velo (0 orbes enemigos).
 * Fase 1: lanzamiento de guadaña + dash rápido de recuperación, embestida simple.
 * Fase 2 (<50% HP): recuperación encadenada a Tajo X (A), doble dash cruzado en X (B) y ráfaga frontal tipo E.
 */
export function updateCentaurBossAI(
  boss: EnemyState,
  dt: number,
  nx: number,
  ny: number,
  chillFactor: number,
  phase2: boolean,
  def: BossDefinition,
  ctx: BossAIContext
): void {
  const cs = ensureCentaurState(boss);
  const px = ctx.player.x;
  const py = ctx.player.y;
  const dx = px - boss.x;
  const dy = py - boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  const angTo = Math.atan2(dy, dx);

  tickCentaurVfx(cs, dt, ctx);

  if (cs.phaseState === 'idle') {
    boss.vx = 0;
    boss.vy = 0;
    if (cs.punish > 0) {
      cs.punish = Math.max(0, cs.punish - dt);
      return;
    }
    const speedMul = phase2 ? 1.24 : 1;
    boss.x += nx * boss.speed * speedMul * chillFactor * dt;
    boss.y += ny * boss.speed * speedMul * chillFactor * dt;
    cs.facingLeft = dx < 0;
    boss.dashTimer -= dt;
    if (boss.dashTimer > 0) return;

    const step = boss.bossPatternIndex ?? 0;
    boss.bossPatternIndex = step + 1;
    if (!phase2) {
      startCentaurMove(boss, cs, step % 2 === 0 ? 'throw' : 'dash', angTo, px, py);
      return;
    }
    if (dist <= 165) {
      startCentaurMove(boss, cs, step % 2 === 0 ? 'xA' : 'sweep', angTo, px, py);
    } else {
      startCentaurMove(boss, cs, step % 2 === 0 ? 'xB' : 'throw', angTo, px, py);
    }
    return;
  }

  cs.timer -= dt;
  boss.telegraphTimer = cs.phaseState.startsWith('tele_') ? Math.max(0.05, cs.timer) : 0;

  if (cs.phaseState === 'tele_throw') {
    cs.ang = angTo;
    cs.facingLeft = Math.cos(angTo) < 0;
    if (cs.timer <= 0) {
      const sp = phase2 ? CENTAUR_CONSTANTS.THROW_SPEED_P2 : CENTAUR_CONSTANTS.THROW_SPEED_P1;
      cs.scythe = {
        x: boss.x,
        y: boss.y - 12,
        vx: Math.cos(cs.ang) * sp,
        vy: Math.sin(cs.ang) * sp,
        life: CENTAUR_CONSTANTS.THROW_FLIGHT_SECONDS,
        flying: true,
        spin: 0
      };
      cs.phaseState = 'wait_scythe';
      cs.timer = 0.46;
      boss.attackAnimTimer = 0.25;
    }
    return;
  }

  if (cs.phaseState === 'wait_scythe') {
    if (cs.timer <= 0 && cs.scythe) {
      cs.scythe.flying = false;
      cs.ang = Math.atan2(cs.scythe.y - boss.y, cs.scythe.x - boss.x);
      cs.facingLeft = Math.cos(cs.ang) < 0;
      cs.phaseState = 'tele_recover';
      cs.timer = phase2 ? 0.5 : 0.55;
    }
    return;
  }

  if (cs.phaseState === 'tele_recover') {
    if (cs.timer <= 0 && cs.scythe) {
      const d = Math.hypot(cs.scythe.x - boss.x, cs.scythe.y - boss.y) || 1;
      const sp = phase2 ? CENTAUR_CONSTANTS.RECOVER_SPEED_P2 : CENTAUR_CONSTANTS.RECOVER_SPEED_P1;
      boss.vx = ((cs.scythe.x - boss.x) / d) * sp;
      boss.vy = ((cs.scythe.y - boss.y) / d) * sp;
      cs.phaseState = 'dash_recover';
      cs.timer = Math.min(0.62, d / sp + 0.04);
      ctx.onCentaurImpact?.(4, 0, boss.x, boss.y + 10, false);
    }
    return;
  }

  if (cs.phaseState === 'dash_recover') {
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    cs.afterimages.push({ x: boss.x, y: boss.y, life: 0.22, max: 0.22, frame: 2, facingLeft: cs.facingLeft });
    if (cs.timer <= 0 || (cs.scythe && Math.hypot(boss.x - cs.scythe.x, boss.y - cs.scythe.y) < 34)) {
      cs.scythe = undefined;
      boss.vx = 0;
      boss.vy = 0;
      boss.attackAnimTimer = 0.28;
      ctx.onCentaurImpact?.(5, 0, boss.x, boss.y + 10, true);
      if (phase2 && dist < 165) {
        startCentaurMove(boss, cs, 'xA', angTo, px, py);
        return;
      }
      cs.phaseState = 'idle';
      cs.punish = phase2 ? def.punishSeconds * 0.78 : def.punishSeconds;
      boss.dashTimer = def.baseCooldown * (phase2 ? 0.55 : 0.7);
    }
    return;
  }

  if (cs.phaseState === 'tele_dash') {
    if (cs.timer <= 0) {
      boss.vx = Math.cos(cs.ang) * CENTAUR_CONSTANTS.DASH_SPEED;
      boss.vy = Math.sin(cs.ang) * CENTAUR_CONSTANTS.DASH_SPEED;
      cs.phaseState = 'dash';
      cs.timer = 0.46;
      ctx.onCentaurImpact?.(4, 0, boss.x, boss.y + 10, false);
    }
    return;
  }

  if (cs.phaseState === 'dash') {
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    cs.afterimages.push({ x: boss.x, y: boss.y, life: 0.22, max: 0.22, frame: 4, facingLeft: cs.facingLeft });
    if (cs.timer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      boss.attackAnimTimer = 0.28;
      ctx.onCentaurImpact?.(5, 0, boss.x, boss.y + 10, false);
      cs.phaseState = 'idle';
      cs.punish = def.punishSeconds;
      boss.dashTimer = def.baseCooldown * 0.65;
    }
    return;
  }

  if (cs.phaseState === 'tele_xA') {
    if (cs.timer <= 0) {
      launchSequentialX(cs, cs.targetX, cs.targetY, CENTAUR_CONSTANTS.XA_HALF_LEN, CENTAUR_CONSTANTS.XA_THICK, false);
      boss.attackAnimTimer = 0.42;
      cs.phaseState = 'idle';
      cs.punish = def.punishSeconds * 0.85;
      boss.dashTimer = def.baseCooldown * 0.58;
    }
    return;
  }

  if (cs.phaseState === 'tele_xB1') {
    if (cs.timer <= 0) {
      boss.x = cs.targetX - 118;
      boss.y = cs.targetY - 88;
      cs.ang = CENTAUR_CONSTANTS.DIAG_ANGLE;
      cs.facingLeft = false;
      boss.vx = Math.cos(cs.ang) * CENTAUR_CONSTANTS.XB_SPEED;
      boss.vy = Math.sin(cs.ang) * CENTAUR_CONSTANTS.XB_SPEED;
      cs.phaseState = 'dash_xB1';
      cs.timer = 0.34;
      ctx.onCentaurImpact?.(4, 0, boss.x, boss.y + 10, true);
    }
    return;
  }

  if (cs.phaseState === 'dash_xB1') {
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    cs.afterimages.push({ x: boss.x, y: boss.y, life: 0.26, max: 0.26, frame: 4, facingLeft: false });
    if (cs.timer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      cs.phaseState = 'tele_xB2';
      cs.timer = 0.24;
      cs.ang = -CENTAUR_CONSTANTS.DIAG_ANGLE;
      cs.facingLeft = false;
    }
    return;
  }

  if (cs.phaseState === 'tele_xB2') {
    if (cs.timer <= 0) {
      boss.x = cs.targetX - 118;
      boss.y = cs.targetY + 88;
      cs.ang = -CENTAUR_CONSTANTS.DIAG_ANGLE;
      cs.facingLeft = false;
      boss.vx = Math.cos(cs.ang) * CENTAUR_CONSTANTS.XB_SPEED;
      boss.vy = Math.sin(cs.ang) * CENTAUR_CONSTANTS.XB_SPEED;
      cs.phaseState = 'dash_xB2';
      cs.timer = 0.34;
      ctx.onCentaurImpact?.(4, 0, boss.x, boss.y + 10, true);
    }
    return;
  }

  if (cs.phaseState === 'dash_xB2') {
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    cs.afterimages.push({ x: boss.x, y: boss.y, life: 0.26, max: 0.26, frame: 4, facingLeft: false });
    if (cs.timer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      boss.attackAnimTimer = 0.4;
      cs.xMarks.length = 0;
      launchSequentialX(cs, cs.targetX, cs.targetY, CENTAUR_CONSTANTS.XB_HALF_LEN, CENTAUR_CONSTANTS.XB_THICK, true);
      cs.phaseState = 'idle';
      cs.punish = def.punishSeconds;
      boss.dashTimer = def.baseCooldown * 0.6;
    }
    return;
  }

  if (cs.phaseState === 'tele_sweep') {
    if (cs.timer <= 0) {
      const sweepDir = cs.sweepDir ?? 1;
      const sx = boss.x;
      const sy = boss.y - 6;
      cs.sweeps.push({
        x: sx,
        y: sy,
        ang: cs.ang,
        radius: CENTAUR_CONSTANTS.SWEEP_RADIUS,
        innerRadius: CENTAUR_CONSTANTS.SWEEP_INNER_RADIUS,
        outerRadius: CENTAUR_CONSTANTS.SWEEP_OUTER_RADIUS,
        halfArc: CENTAUR_CONSTANTS.SWEEP_HALF_ARC,
        sweepDir,
        t: 0,
        activeDur: CENTAUR_CONSTANTS.SWEEP_ACTIVE_DURATION,
        max: CENTAUR_CONSTANTS.SWEEP_VISUAL_LIFE,
        hit: false,
        peakImpactDone: false
      });
      cs.floorScars.push({
        kind: 'arc',
        x: sx,
        y: boss.y - 2,
        half: CENTAUR_CONSTANTS.SWEEP_OUTER_RADIUS,
        ang: cs.ang,
        halfArc: CENTAUR_CONSTANTS.SWEEP_HALF_ARC,
        radius: CENTAUR_CONSTANTS.SWEEP_RADIUS + 8,
        sweepDir,
        life: CENTAUR_CONSTANTS.SWEEP_SCAR_LIFE,
        max: CENTAUR_CONSTANTS.SWEEP_SCAR_LIFE
      });
      ctx.onCentaurImpact?.(6, 0, sx, sy, false);
      boss.attackAnimTimer = 0.42;
      cs.phaseState = 'sweep';
      cs.timer = CENTAUR_CONSTANTS.SWEEP_ACTIVE_DURATION + 0.14;
    }
    return;
  }

  if (cs.phaseState === 'sweep') {
    if (cs.timer <= 0) {
      cs.phaseState = 'idle';
      cs.punish = def.punishSeconds * 0.95;
      boss.dashTimer = def.baseCooldown * 0.6;
    }
  }
}
