import { EnemyState, HeraldRuntimeState } from '../models/game.models';
import { pointToSegmentDist } from './boss-centaur';
import { BALANCE_LIMITS } from './combat-balance';
import type { BossAIContext, BossDefinition } from './boss-patterns';

export const HERALD_CONSTANTS = {
  GUILLOTINE_TELEGRAPH: 0.6,
  GUILLOTINE_LEN: 380,
  GUILLOTINE_HALF_W: 24,
  DIVEDASH_TELEGRAPH: 0.56,
  DIVEDASH_DROP_DUR: 0.2,
  DIVEDASH_SKID_DUR: 0.42,
  DIVEDASH_SKID_SPEED: 520,
  DIVE_RISE_DUR: 0.34,
  DIVE_REBOUND_DUR: 0.26,
  DIVE_LOCK_DUR: 0.54,
  DIVE_LOCK_DUR_P3: 0.6,
  DIVE_SLAM_DUR: 0.14,
  DIVE_RADIUS_P2: 68,
  DIVE_RADIUS_P3: 82,
  ZBLINK_TELE_DUR: 0.46,
  ZBLINK_DASH_DUR: 0.2,
  CLONE_TELE_DUR: 0.48,
  CLONE_DASH_DUR: 0.32,
  CLONE_FINAL_TELE: 0.46,
  CLONE_FINAL_DASH: 0.32,
  BLACKSUN_CHARGE_DUR: 0.85,
  BLACKSUN_ORBS_INTERVAL: 0.15,
  BLACKSUN_WAVE_COUNT: 8,
  BLACKSUN_ORB_SPEED: 145
} as const;

export function ensureHeraldState(boss: EnemyState): HeraldRuntimeState {
  if (!boss.herald) {
    boss.herald = {
      phaseState: 'idle',
      timer: 0,
      punish: 0.35,
      ang: Math.PI,
      z: 0,
      scale: 1,
      hidden: false,
      facingLeft: true,
      aura: false,
      startX: boss.x,
      startY: boss.y,
      targetX: boss.x,
      targetY: boss.y,
      diveCount: 0,
      diveDouble: false,
      zSegments: [],
      zIndex: 0,
      clones: [],
      cloneFinalHit: false,
      spiralTimer: 0,
      spiralStep: 0,
      skidTrailTimer: 0,
      lines: [],
      scars: [],
      rings: [],
      afterimages: []
    };
  }
  return boss.herald;
}

function pushHeraldOrb(
  ctx: BossAIContext,
  x: number,
  y: number,
  angle: number,
  speed: number
): void {
  if (ctx.enemyBullets.length >= BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS) return;
  ctx.enemyBullets.push({
    id: ctx.nextEntityId(),
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: 7,
    life: 4.5,
    fromBoss: true
  });
}

function tickHeraldVfx(
  boss: EnemyState,
  hs: HeraldRuntimeState,
  dt: number,
  ctx: BossAIContext
): void {
  const px = ctx.player.x;
  const py = ctx.player.y;
  const heroHitR = BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS;

  for (let i = hs.lines.length - 1; i >= 0; i--) {
    hs.lines[i].t += dt;
    if (hs.lines[i].t >= hs.lines[i].max) hs.lines.splice(i, 1);
  }
  for (let i = hs.scars.length - 1; i >= 0; i--) {
    hs.scars[i].life -= dt;
    if (hs.scars[i].life <= 0) hs.scars.splice(i, 1);
  }
  for (let i = hs.rings.length - 1; i >= 0; i--) {
    hs.rings[i].t += dt;
    if (hs.rings[i].t >= hs.rings[i].max) hs.rings.splice(i, 1);
  }
  for (let i = hs.afterimages.length - 1; i >= 0; i--) {
    hs.afterimages[i].life -= dt;
    if (hs.afterimages[i].life <= 0) hs.afterimages.splice(i, 1);
  }

  for (let i = hs.clones.length - 1; i >= 0; i--) {
    const cl = hs.clones[i];
    cl.t += dt;
    if (cl.t >= cl.teleDur && cl.t <= cl.teleDur + cl.dashDur && !cl.hit) {
      const u = (cl.t - cl.teleDur) / cl.dashDur;
      const cx = cl.sx + (cl.tx - cl.sx) * u;
      const cy = cl.sy + (cl.ty - cl.sy) * u;
      if (Math.hypot(px - cx, py - cy) < 26 + heroHitR) {
        cl.hit = true;
        ctx.onPlayerHazardHit?.();
      }
    }
    if (cl.t >= cl.teleDur + cl.dashDur) {
      hs.clones.splice(i, 1);
    }
  }
  void boss;
}

function buildZSegments(bossX: number, bossY: number, px: number, py: number): { x1: number; y1: number; x2: number; y2: number }[] {
  const ang = Math.atan2(py - bossY, px - bossX);
  const perp = ang + Math.PI / 2;
  const dist = 165;
  const p0 = { x: px + Math.cos(ang + 0.55) * dist, y: py + Math.sin(ang + 0.55) * dist };
  const p1 = { x: px + Math.cos(ang + Math.PI - 0.35) * dist, y: py + Math.sin(ang + Math.PI - 0.35) * dist };
  const p2 = { x: px + Math.cos(perp) * 145, y: py + Math.sin(perp) * 145 };
  const p3 = { x: px + Math.cos(ang - 0.1) * 90, y: py + Math.sin(ang - 0.1) * 90 };
  return [
    { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y },
    { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y },
    { x1: p2.x, y1: p2.y, x2: p3.x, y2: p3.y }
  ];
}

function startHeraldMove(
  boss: EnemyState,
  hs: HeraldRuntimeState,
  kind: 'guillotine' | 'divedash' | 'dive' | 'zblink' | 'clones' | 'blacksun',
  px: number,
  py: number,
  phase3: boolean
): void {
  boss.vx = 0;
  boss.vy = 0;
  hs.punish = 0;
  hs.hidden = false;
  hs.scale = 1;
  hs.ang = Math.atan2(py - boss.y, px - boss.x);
  hs.facingLeft = Math.cos(hs.ang) < 0;

  if (kind === 'guillotine') {
    hs.phaseState = 'tele_guillotine';
    hs.timer = HERALD_CONSTANTS.GUILLOTINE_TELEGRAPH;
    return;
  }
  if (kind === 'divedash') {
    hs.phaseState = 'tele_divedash';
    hs.timer = HERALD_CONSTANTS.DIVEDASH_TELEGRAPH;
    hs.startX = boss.x;
    hs.startY = boss.y;
    hs.z = 68;
    hs.ang = Math.atan2(py - boss.y, px - boss.x);
    hs.facingLeft = Math.cos(hs.ang) < 0;
    return;
  }
  if (kind === 'dive') {
    hs.phaseState = 'dive_rise';
    hs.timer = HERALD_CONSTANTS.DIVE_RISE_DUR;
    hs.diveCount = 1;
    hs.diveDouble = phase3;
    hs.targetX = px;
    hs.targetY = py;
    return;
  }
  if (kind === 'zblink') {
    hs.zSegments = buildZSegments(boss.x, boss.y, px, py);
    hs.zIndex = 0;
    const first = hs.zSegments[0];
    boss.x = first.x1;
    boss.y = first.y1;
    hs.ang = Math.atan2(first.y2 - first.y1, first.x2 - first.x1);
    hs.facingLeft = Math.cos(hs.ang) < 0;
    hs.phaseState = 'zblink_tele';
    hs.timer = HERALD_CONSTANTS.ZBLINK_TELE_DUR;
    return;
  }
  if (kind === 'clones') {
    hs.clones = [];
    hs.cloneFinalHit = false;
    const offsets = [0.65, Math.PI - 0.5, -Math.PI / 2];
    for (let i = 0; i < offsets.length; i++) {
      const a = offsets[i];
      const sx = px + Math.cos(a) * 235;
      const sy = py + Math.sin(a) * 165;
      const tx = px - Math.cos(a) * 215;
      const ty = py - Math.sin(a) * 145;
      hs.clones.push({
        sx,
        sy,
        tx,
        ty,
        t: -i * 0.34,
        teleDur: HERALD_CONSTANTS.CLONE_TELE_DUR,
        dashDur: HERALD_CONSTANTS.CLONE_DASH_DUR,
        hit: false,
        facingLeft: tx < sx
      });
    }
    hs.phaseState = 'clones_cast';
    hs.timer = 1.48;
    hs.z = 18;
    return;
  }
  hs.phaseState = 'blacksun_charge';
  hs.timer = HERALD_CONSTANTS.BLACKSUN_CHARGE_DUR;
  hs.z = 18;
  hs.spiralStep = 0;
  hs.spiralTimer = 0;
}

function chooseHeraldMove(
  phaseNum: 1 | 2 | 3,
  step: number
): 'guillotine' | 'divedash' | 'dive' | 'zblink' | 'clones' | 'blacksun' {
  if (phaseNum === 1) {
    return step % 2 === 0 ? 'guillotine' : 'divedash';
  }
  if (phaseNum === 2) {
    const rot: readonly ('guillotine' | 'divedash' | 'dive' | 'zblink')[] = [
      'dive',
      'zblink',
      'guillotine',
      'divedash'
    ];
    return rot[step % rot.length];
  }
  const rot: readonly ('blacksun' | 'clones' | 'dive' | 'zblink' | 'guillotine' | 'divedash')[] = [
    'blacksun',
    'clones',
    'dive',
    'zblink',
    'guillotine',
    'divedash'
  ];
  return rot[step % rot.length];
}

function emitDiveImpact(
  boss: EnemyState,
  hs: HeraldRuntimeState,
  isSecondStar: boolean,
  ctx: BossAIContext
): void {
  const rad = isSecondStar ? HERALD_CONSTANTS.DIVE_RADIUS_P3 : HERALD_CONSTANTS.DIVE_RADIUS_P2;
  hs.scars.push({
    kind: isSecondStar ? 'star8' : 'x',
    x: boss.x,
    y: boss.y + 4,
    ang: 0.56,
    halfLen: isSecondStar ? 132 : 104,
    life: 2.2,
    max: 2.2
  });
  hs.rings.push({
    x: boss.x,
    y: boss.y + 4,
    r: 22,
    maxR: isSecondStar ? 168 : 132,
    t: 0,
    max: isSecondStar ? 0.62 : 0.54,
    crimson: false
  });
  if (isSecondStar) {
    hs.rings.push({
      x: boss.x,
      y: boss.y + 4,
      r: 14,
      maxR: 120,
      t: 0,
      max: 0.48,
      crimson: true
    });
  }
  ctx.onCentaurImpact?.(isSecondStar ? 15 : 12, isSecondStar ? 0.09 : 0.065, boss.x, boss.y + 4, true);
  if (Math.hypot(ctx.player.x - boss.x, ctx.player.y - boss.y) <= rad + BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS) {
    ctx.onPlayerHazardHit?.();
  }
}

/**
 * IA exclusiva del Jefe Final (18:30) — Heraldo de la Noche (3 Fases):
 * - F1 (100–66%): Guillotina del Eclipse + Dive-Dash (0 orbes).
 * - F2 (66–33%): suma Descenso del Arcángel (simple) + Triple Blink Z (0 orbes).
 * - F3 (<33%): aura carmesí, abre con Sol Negro (16 orbes lentos), Ecos Gemelos y Descenso Doble (estrella 8 fisuras).
 */
export function updateHeraldBossAI(
  boss: EnemyState,
  dt: number,
  nx: number,
  ny: number,
  chillFactor: number,
  phaseNum: 1 | 2 | 3,
  def: BossDefinition,
  ctx: BossAIContext,
  forceBlackSunOpener = false
): void {
  const hs = ensureHeraldState(boss);
  const px = ctx.player.x;
  const py = ctx.player.y;
  const phase3 = phaseNum === 3;
  const heroHitR = BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS;

  hs.aura = phase3;
  tickHeraldVfx(boss, hs, dt, ctx);

  if (forceBlackSunOpener) {
    startHeraldMove(boss, hs, 'blacksun', px, py, true);
    return;
  }

  if (hs.phaseState === 'idle') {
    boss.vx = 0;
    boss.vy = 0;
    hs.z = 0;
    hs.hidden = false;
    hs.scale = 1;
    if (hs.punish > 0) {
      hs.punish = Math.max(0, hs.punish - dt);
      return;
    }
    const spdMul = phase3 ? 1.28 : phaseNum === 2 ? 1.16 : 1;
    boss.x += nx * boss.speed * spdMul * chillFactor * dt;
    boss.y += ny * boss.speed * spdMul * chillFactor * dt;
    hs.facingLeft = px < boss.x;
    boss.dashTimer -= dt;
    if (boss.dashTimer > 0) return;

    const step = boss.bossPatternIndex ?? 0;
    boss.bossPatternIndex = step + 1;
    startHeraldMove(boss, hs, chooseHeraldMove(phaseNum, step), px, py, phase3);
    return;
  }

  hs.timer -= dt;
  boss.telegraphTimer =
    hs.phaseState.startsWith('tele_') || hs.phaseState === 'zblink_tele' || hs.phaseState === 'dive_lock'
      ? Math.max(0.05, hs.timer)
      : 0;

  if (hs.phaseState === 'tele_guillotine') {
    if (hs.timer <= 0) {
      const x1 = boss.x;
      const y1 = boss.y;
      const x2 = x1 + Math.cos(hs.ang) * HERALD_CONSTANTS.GUILLOTINE_LEN;
      const y2 = y1 + Math.sin(hs.ang) * HERALD_CONSTANTS.GUILLOTINE_LEN;
      hs.lines.push({
        x1,
        y1,
        x2,
        y2,
        ang: hs.ang,
        halfLen: HERALD_CONSTANTS.GUILLOTINE_LEN / 2,
        thick: 34,
        t: 0,
        max: 0.62
      });
      hs.scars.push({
        kind: 'line',
        x: (x1 + x2) / 2,
        y: (y1 + y2) / 2,
        ang: hs.ang,
        halfLen: HERALD_CONSTANTS.GUILLOTINE_LEN / 2,
        life: 1.7,
        max: 1.7
      });
      if (pointToSegmentDist(px, py, x1, y1, x2, y2) <= HERALD_CONSTANTS.GUILLOTINE_HALF_W + heroHitR) {
        ctx.onPlayerHazardHit?.();
      }
      ctx.onCentaurImpact?.(12, 0.06, x1, y1, true);
      boss.attackAnimTimer = 0.45;
      hs.phaseState = 'guillotine';
      hs.timer = 0.34;
    }
    return;
  }

  if (hs.phaseState === 'guillotine') {
    if (hs.timer <= 0) finishMove(boss, hs, def, phaseNum, 1);
    return;
  }

  if (hs.phaseState === 'tele_divedash') {
    hs.z = 68 + Math.sin(hs.timer * 10) * 5;
    if (hs.timer <= 0) {
      hs.phaseState = 'divedash_drop';
      hs.timer = HERALD_CONSTANTS.DIVEDASH_DROP_DUR;
      hs.startX = boss.x;
      hs.startY = boss.y;
      hs.targetX = boss.x + Math.cos(hs.ang) * 95;
      hs.targetY = boss.y + Math.sin(hs.ang) * 55;
    }
    return;
  }

  if (hs.phaseState === 'divedash_drop') {
    const u = Math.max(0, Math.min(1, 1 - hs.timer / HERALD_CONSTANTS.DIVEDASH_DROP_DUR));
    boss.x = hs.startX + (hs.targetX - hs.startX) * u;
    boss.y = hs.startY + (hs.targetY - hs.startY) * u;
    hs.z = (1 - u) * 68;
    hs.afterimages.push({ x: boss.x, y: boss.y, z: hs.z, life: 0.22, max: 0.22, frame: 4, facingLeft: hs.facingLeft });
    if (hs.timer <= 0) {
      hs.z = 0;
      const spd = phase3 ? HERALD_CONSTANTS.DIVEDASH_SKID_SPEED * 1.12 : HERALD_CONSTANTS.DIVEDASH_SKID_SPEED;
      boss.vx = Math.cos(hs.ang) * spd;
      boss.vy = Math.sin(hs.ang) * spd;
      hs.phaseState = 'divedash_skid';
      hs.timer = HERALD_CONSTANTS.DIVEDASH_SKID_DUR;
      hs.skidTrailTimer = 0;
      ctx.onCentaurImpact?.(10, 0.05, boss.x, boss.y, false);
    }
    return;
  }

  if (hs.phaseState === 'divedash_skid') {
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    hs.afterimages.push({ x: boss.x, y: boss.y, z: 0, life: 0.24, max: 0.24, frame: 2, facingLeft: hs.facingLeft });
    hs.skidTrailTimer -= dt;
    if (hs.skidTrailTimer <= 0) {
      hs.skidTrailTimer = 0.07;
      hs.scars.push({ kind: 'crater', x: boss.x, y: boss.y + 4, ang: 0, halfLen: 22, life: 1.0, max: 1.0 });
    }
    if (hs.timer <= 0) {
      boss.vx = 0;
      boss.vy = 0;
      boss.attackAnimTimer = 0.26;
      finishMove(boss, hs, def, phaseNum, 0.92);
    }
    return;
  }

  if (hs.phaseState === 'dive_rise') {
    const dur = hs.diveCount === 2 ? HERALD_CONSTANTS.DIVE_REBOUND_DUR : HERALD_CONSTANTS.DIVE_RISE_DUR;
    const u = Math.max(0, Math.min(1, 1 - hs.timer / dur));
    hs.z = u * 185;
    hs.scale = 1 - u * 0.24;
    hs.targetX += (px - hs.targetX) * Math.min(1, dt * 6);
    hs.targetY += (py - hs.targetY) * Math.min(1, dt * 6);
    if (hs.timer <= 0) {
      hs.hidden = true;
      hs.phaseState = 'dive_lock';
      hs.timer = hs.diveCount === 2 ? HERALD_CONSTANTS.DIVE_LOCK_DUR_P3 : HERALD_CONSTANTS.DIVE_LOCK_DUR;
    }
    return;
  }

  if (hs.phaseState === 'dive_lock') {
    if (hs.timer <= 0) {
      hs.hidden = false;
      hs.scale = 1;
      boss.x = hs.targetX;
      boss.y = hs.targetY;
      hs.z = 195;
      hs.phaseState = 'dive_slam';
      hs.timer = HERALD_CONSTANTS.DIVE_SLAM_DUR;
    }
    return;
  }

  if (hs.phaseState === 'dive_slam') {
    const u = Math.max(0, Math.min(1, 1 - hs.timer / HERALD_CONSTANTS.DIVE_SLAM_DUR));
    hs.z = (1 - u) * 195;
    hs.afterimages.push({ x: boss.x, y: boss.y, z: hs.z, life: 0.22, max: 0.22, frame: 4, facingLeft: hs.facingLeft });
    if (hs.timer <= 0) {
      hs.z = 0;
      boss.attackAnimTimer = 0.42;
      emitDiveImpact(boss, hs, hs.diveCount === 2, ctx);
      if (hs.diveDouble && hs.diveCount === 1) {
        hs.diveCount = 2;
        hs.phaseState = 'dive_rise';
        hs.timer = HERALD_CONSTANTS.DIVE_REBOUND_DUR;
        hs.targetX = px;
        hs.targetY = py;
        return;
      }
      hs.phaseState = 'dive_recover';
      hs.timer = 0.34;
    }
    return;
  }

  if (hs.phaseState === 'dive_recover') {
    if (hs.timer <= 0) finishMove(boss, hs, def, phaseNum, 1.05);
    return;
  }

  if (hs.phaseState === 'zblink_tele') {
    if (hs.timer <= 0) {
      const seg = hs.zSegments[hs.zIndex];
      if (!seg) {
        finishMove(boss, hs, def, phaseNum, 0.9);
        return;
      }
      hs.startX = seg.x1;
      hs.startY = seg.y1;
      hs.targetX = seg.x2;
      hs.targetY = seg.y2;
      hs.ang = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      hs.facingLeft = Math.cos(hs.ang) < 0;
      hs.phaseState = 'zblink_dash';
      hs.timer = HERALD_CONSTANTS.ZBLINK_DASH_DUR;
      ctx.onCentaurImpact?.(8, 0, seg.x1, seg.y1, false);
    }
    return;
  }

  if (hs.phaseState === 'zblink_dash') {
    const u = Math.max(0, Math.min(1, 1 - hs.timer / HERALD_CONSTANTS.ZBLINK_DASH_DUR));
    boss.x = hs.startX + (hs.targetX - hs.startX) * u;
    boss.y = hs.startY + (hs.targetY - hs.startY) * u;
    hs.afterimages.push({ x: boss.x, y: boss.y, z: 0, life: 0.28, max: 0.28, frame: 2, facingLeft: hs.facingLeft });
    if (hs.timer <= 0) {
      hs.zIndex += 1;
      if (hs.zIndex < hs.zSegments.length) {
        const nextSeg = hs.zSegments[hs.zIndex];
        boss.x = nextSeg.x1;
        boss.y = nextSeg.y1;
        hs.ang = Math.atan2(nextSeg.y2 - nextSeg.y1, nextSeg.x2 - nextSeg.x1);
        hs.facingLeft = Math.cos(hs.ang) < 0;
        hs.phaseState = 'zblink_tele';
        hs.timer = HERALD_CONSTANTS.ZBLINK_TELE_DUR;
      } else {
        boss.attackAnimTimer = 0.28;
        finishMove(boss, hs, def, phaseNum, 0.96);
      }
    }
    return;
  }

  if (hs.phaseState === 'clones_cast') {
    if (hs.timer <= 0) {
      hs.startX = boss.x;
      hs.startY = boss.y;
      hs.targetX = px;
      hs.targetY = py;
      hs.ang = Math.atan2(py - boss.y, px - boss.x);
      hs.facingLeft = Math.cos(hs.ang) < 0;
      hs.phaseState = 'clones_final_tele';
      hs.timer = HERALD_CONSTANTS.CLONE_FINAL_TELE;
    }
    return;
  }

  if (hs.phaseState === 'clones_final_tele') {
    if (hs.timer <= 0) {
      hs.z = 0;
      hs.phaseState = 'clones_final_dash';
      hs.timer = HERALD_CONSTANTS.CLONE_FINAL_DASH;
      ctx.onCentaurImpact?.(11, 0.04, boss.x, boss.y, true);
    }
    return;
  }

  if (hs.phaseState === 'clones_final_dash') {
    const u = Math.max(0, Math.min(1, 1 - hs.timer / HERALD_CONSTANTS.CLONE_FINAL_DASH));
    boss.x = hs.startX + (hs.targetX - hs.startX) * u;
    boss.y = hs.startY + (hs.targetY - hs.startY) * u;
    hs.afterimages.push({ x: boss.x, y: boss.y, z: 0, life: 0.28, max: 0.28, frame: 2, facingLeft: hs.facingLeft });
    if (!hs.cloneFinalHit && Math.hypot(px - boss.x, py - boss.y) < 30 + heroHitR) {
      hs.cloneFinalHit = true;
      ctx.onPlayerHazardHit?.();
    }
    if (hs.timer <= 0) {
      boss.attackAnimTimer = 0.28;
      finishMove(boss, hs, def, phaseNum, 1.05);
    }
    return;
  }

  if (hs.phaseState === 'blacksun_charge') {
    if (hs.timer <= 0) {
      hs.rings.push({ x: boss.x, y: boss.y - 18, r: 24, maxR: 185, t: 0, max: 0.56, crimson: false });
      hs.rings.push({ x: boss.x, y: boss.y - 18, r: 16, maxR: 130, t: 0, max: 0.48, crimson: true });
      ctx.onCentaurImpact?.(14, 0.08, boss.x, boss.y - 18, true);
      if (Math.hypot(px - boss.x, py - boss.y) <= 125) {
        ctx.onPlayerHazardHit?.();
      }
      hs.phaseState = 'blacksun_emit';
      hs.timer = 1.45;
      hs.spiralTimer = 0;
      hs.spiralStep = 0;
    }
    return;
  }

  if (hs.phaseState === 'blacksun_emit') {
    hs.spiralTimer -= dt;
    if (hs.spiralStep < HERALD_CONSTANTS.BLACKSUN_WAVE_COUNT && hs.spiralTimer <= 0) {
      hs.spiralTimer = HERALD_CONSTANTS.BLACKSUN_ORBS_INTERVAL;
      const st = hs.spiralStep++;
      for (const base of [0, Math.PI]) {
        pushHeraldOrb(ctx, boss.x, boss.y - 18, base + st * 0.42, HERALD_CONSTANTS.BLACKSUN_ORB_SPEED);
      }
    }
    if (hs.timer <= 0) {
      hs.z = 0;
      finishMove(boss, hs, def, phaseNum, 1.15);
    }
  }
}

function finishMove(
  boss: EnemyState,
  hs: HeraldRuntimeState,
  def: BossDefinition,
  phaseNum: 1 | 2 | 3,
  punishScale: number
): void {
  boss.vx = 0;
  boss.vy = 0;
  hs.z = 0;
  hs.scale = 1;
  hs.hidden = false;
  hs.phaseState = 'idle';
  const phasePunish = phaseNum === 3 ? 0.72 : phaseNum === 2 ? 0.85 : 1;
  const phaseCd = phaseNum === 3 ? 0.62 : phaseNum === 2 ? 0.76 : 0.92;
  hs.punish = def.punishSeconds * phasePunish * punishScale;
  boss.dashTimer = def.baseCooldown * phaseCd;
}
