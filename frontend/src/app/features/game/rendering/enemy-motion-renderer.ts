import { DAWN_PALETTE, EnemyState } from '../models/game.models';
import { StripEnemyKind } from './enemy-strip-store';

export interface EnemyMotionPose {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly tiltRad: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly shadowScale: number;
  readonly facingLeft: boolean;
  readonly isAttacking: boolean;
  readonly groundPivot: boolean;
}

export interface StripMotionPose extends EnemyMotionPose {
  readonly frameIndex: 0 | 1 | 2 | 3;
}

export interface AtlasMotionInput {
  readonly locMode: 'walk' | 'float';
  readonly isBossDashing: boolean;
  readonly isAttacking: boolean;
}

const HIT_FLASH_MAX_SECONDS = 0.085;

function applyHitRecoil(
  base: EnemyMotionPose,
  hitFlashTimer: number
): EnemyMotionPose {
  if (hitFlashTimer <= 0) {
    return base;
  }
  const t = Math.min(1, hitFlashTimer / HIT_FLASH_MAX_SECONDS);
  const pushDir = base.facingLeft ? 1 : -1;
  return {
    ...base,
    offsetX: base.offsetX + pushDir * t * 3.5,
    tiltRad: base.tiltRad + pushDir * t * 0.09,
    scaleX: base.scaleX * (1 + t * 0.08),
    scaleY: base.scaleY * (1 - t * 0.07)
  };
}

function getIdVariance(id: number): number {
  return 1 + ((Math.abs(id) % 5) - 2) * 0.025;
}

/**
 * Calcula la pose animada mejorada (squash & stretch sutil, anticipación/recuperación
 * y retroceso elástico al impacto) para los 5 enemigos de tiras de 4 frames.
 */
export function resolveStripEnemyMotion(
  e: Pick<
    EnemyState,
    'id' | 'kind' | 'animPhase' | 'attackAnimTimer' | 'hitFlashTimer'
  > & { readonly shootTelegraphTimer?: number },
  facingLeft: boolean
): StripMotionPose {
  const dir = facingLeft ? -1 : 1;
  const phase = e.animPhase;
  const v = getIdVariance(e.id);
  const isAttacking = e.attackAnimTimer > 0 || (e.shootTelegraphTimer ?? 0) > 0;
  const frameIndex: 0 | 1 | 2 | 3 = isAttacking
    ? 3
    : ((Math.floor(Math.max(0, phase) / (Math.PI * 0.67)) % 3) as 0 | 1 | 2);

  let pose: EnemyMotionPose;

  if (e.kind === 'hound') {
    const wave = Math.sin(phase);
    const air = Math.max(0, wave);
    if (isAttacking) {
      const windup = e.attackAnimTimer > 0.16;
      pose = {
        offsetX: windup ? -dir * 3 : dir * 7.5,
        offsetY: windup ? 0.5 : -2.6,
        tiltRad: windup ? -dir * 0.07 : dir * 0.16,
        scaleX: windup ? 0.94 : 1.11,
        scaleY: windup ? 1.06 : 0.91,
        shadowScale: windup ? 1.04 : 0.9,
        facingLeft,
        isAttacking,
        groundPivot: true
      };
    } else {
      pose = {
        offsetX: 0,
        offsetY: -air * 5.2 * v,
        tiltRad: dir * air * 0.07 + Math.cos(phase) * 0.03,
        scaleX: air > 0 ? 1 + air * 0.1 : 1.04,
        scaleY: air > 0 ? 1 - air * 0.06 : 0.94,
        shadowScale: air > 0 ? Math.max(0.76, 1 - air * 0.2) : 1.05,
        facingLeft,
        isAttacking,
        groundPivot: true
      };
    }
  } else if (e.kind === 'abyssal_leech') {
    const stretch = Math.sin(phase);
    if (isAttacking) {
      const swell = 0.5 + 0.5 * Math.sin(phase * 3);
      pose = {
        offsetX: Math.sin(phase * 5) * 1.2,
        offsetY: -1.4,
        tiltRad: Math.sin(phase * 2) * 0.03,
        scaleX: 1.08 + swell * 0.04,
        scaleY: 1.06 + swell * 0.04,
        shadowScale: 1.1,
        facingLeft,
        isAttacking,
        groundPivot: true
      };
    } else {
      pose = {
        offsetX: 0,
        offsetY: Math.max(0, -stretch) * 1.2,
        tiltRad: Math.sin(phase * 0.5) * 0.045,
        scaleX: 1 + stretch * 0.11 * v,
        scaleY: 1 - stretch * 0.09 * v,
        shadowScale: 1 + stretch * 0.08,
        facingLeft,
        isAttacking,
        groundPivot: true
      };
    }
  } else if (e.kind === 'cultist') {
    const step = Math.abs(Math.sin(phase));
    pose = isAttacking
      ? {
          offsetX: 0,
          offsetY: -4 + Math.sin(phase * 2) * 2.0,
          tiltRad: 0,
          scaleX: 0.94,
          scaleY: 1.08,
          shadowScale: 0.95,
          facingLeft,
          isAttacking,
          groundPivot: true
        }
      : {
          offsetX: 0,
          offsetY: -Math.pow(step, 0.85) * 2.8 * v,
          tiltRad: Math.sin(phase) * 0.04,
          scaleX: 1 + (step - 0.5) * 0.06,
          scaleY: 1 - (step - 0.5) * 0.06,
          shadowScale: 1,
          facingLeft,
          isAttacking,
          groundPivot: true
        };
  } else if (e.kind === 'brute') {
    const step = Math.abs(Math.sin(phase));
    const impact = 1 - step;
    if (isAttacking) {
      const windup = e.attackAnimTimer > 0.18;
      pose = {
        offsetX: windup ? -dir * 2 : dir * 4,
        offsetY: windup ? -7 : 3,
        tiltRad: windup ? -dir * 0.12 : dir * 0.14,
        scaleX: windup ? 0.93 : 1.12,
        scaleY: windup ? 1.1 : 0.88,
        shadowScale: windup ? 0.92 : 1.14,
        facingLeft,
        isAttacking,
        groundPivot: true
      };
    } else {
      // Pisotón pesado: sube con inercia y cae seco contra el suelo
      pose = {
        offsetX: 0,
        offsetY: -Math.pow(step, 0.52) * 5.0 * v,
        tiltRad: Math.sin(phase) * 0.085,
        scaleX: 1 + impact * 0.11,
        scaleY: 1 - impact * 0.09,
        shadowScale: 0.92 + impact * 0.14,
        facingLeft,
        isAttacking,
        groundPivot: true
      };
    }
  } else {
    // Bastión del Umbral: marcha pesada con aplastamiento seco al pisar y postura firme al bloquear
    const step = Math.abs(Math.sin(phase));
    const impact = 1 - step;
    pose = isAttacking
      ? {
          offsetX: dir * 3.5,
          offsetY: 2.2,
          tiltRad: 0,
          scaleX: 1.09,
          scaleY: 0.91,
          shadowScale: 1.15,
          facingLeft,
          isAttacking,
          groundPivot: true
        }
      : {
          offsetX: 0,
          offsetY: -Math.pow(step, 0.56) * 3.1 * v,
          tiltRad: Math.sin(phase) * 0.05,
          scaleX: 1 + impact * 0.08,
          scaleY: 1 - impact * 0.08,
          shadowScale: 0.94 + impact * 0.12,
          facingLeft,
          isAttacking,
          groundPivot: true
        };
  }

  return {
    ...applyHitRecoil(pose, e.hitFlashTimer),
    frameIndex
  };
}

/**
 * Calcula la pose animada mejorada para los 5 enemigos del atlas base (`dawn-entities.png`).
 */
export function resolveAtlasEnemyMotion(
  e: Pick<EnemyState, 'id' | 'kind' | 'isBoss' | 'animPhase' | 'attackAnimTimer' | 'shootTelegraphTimer' | 'telegraphTimer' | 'hitFlashTimer'>,
  facingLeft: boolean,
  input: AtlasMotionInput
): EnemyMotionPose {
  const dir = facingLeft ? -1 : 1;
  const phase = e.animPhase;
  const v = getIdVariance(e.id);
  const { locMode, isBossDashing, isAttacking } = input;
  let pose: EnemyMotionPose;

  if (locMode === 'float') {
    const hoverAmp = e.isBoss ? 8.0 : 7.2;
    const baseAltitude = e.isBoss ? -7 : -6;
    const hover = Math.sin(phase) * hoverAmp * v;
    const flap = Math.cos(phase);
    const isTelegraphing = e.shootTelegraphTimer > 0 || e.telegraphTimer > 0;

    if (e.isBoss && isBossDashing) {
      pose = {
        offsetX: 0,
        offsetY: baseAltitude + hover * 0.4,
        tiltRad: facingLeft ? -0.15 : 0.15,
        scaleX: 1.1,
        scaleY: 0.92,
        shadowScale: 0.88,
        facingLeft,
        isAttacking,
        groundPivot: false
      };
    } else if (isTelegraphing) {
      pose = {
        offsetX: Math.sin(phase * 4) * 1.1,
        offsetY: baseAltitude + hover * 0.5,
        tiltRad: 0,
        scaleX: 0.94,
        scaleY: 1.07,
        shadowScale: 0.92,
        facingLeft,
        isAttacking,
        groundPivot: false
      };
    } else if (e.isBoss) {
      const breath = Math.sin(phase * 1.5);
      pose = {
        offsetX: 0,
        offsetY: baseAltitude + hover,
        tiltRad: flap * 0.05,
        scaleX: 1 + breath * 0.045,
        scaleY: 1 - breath * 0.045,
        shadowScale: Math.max(0.68, Math.min(1.08, 0.88 + hover / 32)),
        facingLeft,
        isAttacking,
        groundPivot: false
      };
    } else {
      pose = {
        offsetX: 0,
        offsetY: baseAltitude + hover,
        tiltRad: flap * 0.09,
        scaleX: 1 - flap * 0.09,
        scaleY: 1 + flap * 0.11,
        shadowScale: Math.max(0.66, Math.min(1.1, 0.88 + hover / 30)),
        facingLeft,
        isAttacking,
        groundPivot: false
      };
    }
  } else {
    const step = Math.abs(Math.sin(phase));
    const impact = 1 - step;
    const isBrute = e.kind === 'brute';
    const hopAmp = isBrute ? 4.4 : e.kind === 'shadow' ? 3.8 : 3.0;
    const hopExp = isBrute ? 0.72 : 0.82;

    pose = {
      offsetX: 0,
      offsetY: -Math.pow(step, hopExp) * hopAmp * v,
      tiltRad: Math.sin(phase) * (isBrute ? 0.075 : 0.045) + (e.kind === 'shadow' ? dir * 0.05 : 0),
      scaleX: isBrute ? 1 + impact * 0.09 : 1 + (step - 0.5) * 0.07,
      scaleY: isBrute ? 1 - impact * 0.08 : 1 - (step - 0.5) * 0.08,
      shadowScale: isBrute ? 0.94 + impact * 0.1 : 1,
      facingLeft,
      isAttacking,
      groundPivot: true
    };

    if (isAttacking) {
      if (e.kind === 'shadow' && e.attackAnimTimer > 0) {
        const windup = e.attackAnimTimer > 0.19;
        pose = {
          ...pose,
          offsetX: windup ? -dir * 3 : dir * 7.5,
          offsetY: windup ? 0.5 : -2.4,
          tiltRad: windup ? -dir * 0.06 : dir * 0.18,
          scaleX: windup ? 0.93 : 1.1,
          scaleY: windup ? 1.07 : 0.92
        };
      } else if (isBrute && e.attackAnimTimer > 0) {
        const windup = e.attackAnimTimer > 0.18;
        pose = {
          ...pose,
          offsetX: windup ? -dir * 2 : dir * 4,
          offsetY: windup ? -7 : 3,
          tiltRad: windup ? -dir * 0.12 : dir * 0.14,
          scaleX: windup ? 0.93 : 1.12,
          scaleY: windup ? 1.1 : 0.88,
          shadowScale: windup ? 0.92 : 1.14
        };
      } else if (e.kind === 'cultist') {
        pose = {
          ...pose,
          offsetY: -4 + Math.sin(phase * 2) * 2.0,
          tiltRad: 0,
          scaleX: 0.94,
          scaleY: 1.08
        };
      }
    }
  }

  return applyHitRecoil(pose, e.hitFlashTimer);
}

/**
 * Dibuja micro-VFX de ataque/bloqueo para los enemigos de tiras de 4 frames (sin manchas en los pies).
 */
export function drawStripEnemyAttackFx(
  ctx: CanvasRenderingContext2D,
  kind: StripEnemyKind,
  e: Pick<EnemyState, 'animPhase' | 'attackAnimTimer'>,
  sx: number,
  sy: number,
  pose: StripMotionPose
): void {
  if (!pose.isAttacking) return;
  const dir = pose.facingLeft ? -1 : 1;

  if (kind === 'hound' && e.attackAnimTimer <= 0.16) {
    const fx = Math.round(sx + pose.offsetX + dir * 24);
    const fy = Math.round(sy + pose.offsetY - 2);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(fx - 2, fy - 7, 3, 4);
    ctx.fillRect(fx + dir * 2 - 1, fy - 2, 4, 3);
    ctx.fillRect(fx - 2, fy + 3, 3, 4);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(fx + dir * 2 - 1, fy - 1, 2, 2);
    return;
  }

  if (kind === 'abyssal_leech') {
    const lift = Math.round((Math.sin(e.animPhase * 4) * 0.5 + 0.5) * 6);
    const ox = Math.round(sx + pose.offsetX);
    const oy = Math.round(sy + pose.offsetY - 14 - lift);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(ox - 6, oy, 3, 3);
    ctx.fillRect(ox + 4, oy - 3, 3, 3);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(ox - 5, oy + 1, 1, 1);
    ctx.fillRect(ox + 5, oy - 2, 1, 1);
    return;
  }

  if (kind === 'cultist') {
    const ox = Math.round(sx + dir * 21);
    const oy = Math.round(sy + pose.offsetY - 29);
    const orbitX = Math.round(Math.cos(e.animPhase * 3) * 7);
    const orbitY = Math.round(Math.sin(e.animPhase * 3) * 5);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(ox - 5, oy - 1, 10, 2);
    ctx.fillRect(ox - 1, oy - 5, 2, 10);
    ctx.fillRect(ox + orbitX - 1, oy + orbitY - 1, 2, 2);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(ox - 1, oy - 1, 2, 2);
  }
}
