import {
  DAWN_PALETTE,
  GameState,
  PlayerState,
  PrimaryWeaponId,
  TouchOverlayState
} from '../models/game.models';
import {
  AIM_GUIDE_ATLAS,
  AimGuideSpriteId,
  aimGuideSpriteStore
} from './aim-guide-sprite-store';

export type MobileAimShape = 'cone' | 'lane' | 'pierce_lane';
export type MobileAimAlignment = 'demon' | 'angel';

export interface MobileAimHitboxInput {
  readonly spreadRad?: number;
  readonly bulletRadius?: number;
  readonly projectilesPerShot?: number;
}

export interface MobileAimSpec {
  readonly shape: MobileAimShape;
  readonly alignment: MobileAimAlignment;
  readonly guideId: AimGuideSpriteId;
  readonly muzzleOffset: number;
  readonly range: number;
  readonly hitboxHalfAngleRad: number;
  readonly hitboxHalfWidth: number;
  readonly hitboxTipHalfWidth: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly isManual: boolean;
  readonly isEmpowered: boolean;
  readonly isReloading: boolean;
  readonly spriteAlpha: number;
  readonly hitboxAlpha: number;
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly accentColor: string;
}

const AIM_DASH_RELOAD: number[] = [6, 5];
const AIM_DASH_HITBOX: number[] = [5, 5];
const AIM_DASH_SOLID: number[] = [];

const MUZZLE_OFFSET_PX = 20;

const BASE_WEAPON_SPREAD: Readonly<Record<PrimaryWeaponId, number>> = {
  revolver: 0.04,
  shotgun: 0.42,
  crossbow: 0.02,
  smg: 0.16
};

const BASE_WEAPON_BULLET_RADIUS: Readonly<Record<PrimaryWeaponId, number>> = {
  revolver: 5,
  shotgun: 4.5,
  crossbow: 6,
  smg: 4
};

const BASE_WEAPON_PROJECTILES: Readonly<Record<PrimaryWeaponId, number>> = {
  revolver: 1,
  shotgun: 5,
  crossbow: 1,
  smg: 1
};

const BASE_WEAPON_RANGE: Readonly<Record<PrimaryWeaponId, number>> = {
  revolver: 224,
  shotgun: 184,
  crossbow: 260,
  smg: 202
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Determina si el personaje/build utiliza la lámina **Demon Tribal** o **Angel / Divine Tribal**:
 * - **Demon:** armas con poder demoníaco/infernal innato (`revolver` con As bajo la Manga,
 *   `shotgun` con Onda Incendiaria) o cualquier jugador que haya firmado un Pacto Maldito
 *   (`pact_*` en `bossTomes`) o tomado `glass_heart` / `dark_heart`.
 * - **Angel:** armas celestiales/puras (`smg` con Relámpago Divino, `crossbow` sin pactos oscuros).
 */
export function resolveAimAlignment(
  player: Pick<PlayerState, 'weaponId' | 'bossTomes' | 'upgrades'>
): MobileAimAlignment {
  if (player.weaponId === 'revolver' || player.weaponId === 'shotgun') {
    return 'demon';
  }
  if (player.bossTomes.some((tome) => tome.startsWith('pact_'))) {
    return 'demon';
  }
  if ((player.upgrades.glass_heart ?? 0) > 0 || (player.upgrades.dark_heart ?? 0) > 0) {
    return 'demon';
  }
  return 'angel';
}

/**
 * Calcula el sprite tribal exacto (Demon / Angel), su escala calibrada a la hitbox real de
 * disparo (`spreadRad`, `bulletRadius`, `projectilesPerShot`) y su nivel de sutileza visual.
 */
export function resolveMobileAimSpec(
  player: Pick<
    PlayerState,
    'weaponId' | 'empoweredMagShots' | 'isReloading' | 'bossTomes' | 'upgrades'
  >,
  hitbox: MobileAimHitboxInput,
  isManual: boolean
): MobileAimSpec {
  const weaponId = player.weaponId;
  const isEmpowered = player.empoweredMagShots > 0;
  const isReloading = player.isReloading;
  const alignment = resolveAimAlignment(player);

  const spreadRad = Math.max(0.02, hitbox.spreadRad ?? BASE_WEAPON_SPREAD[weaponId]);
  const bulletRadius = Math.max(3, hitbox.bulletRadius ?? BASE_WEAPON_BULLET_RADIUS[weaponId]);
  const projectilesPerShot = Math.max(
    1,
    hitbox.projectilesPerShot ?? BASE_WEAPON_PROJECTILES[weaponId]
  );

  const isConeShot = weaponId === 'shotgun' || projectilesPerShot >= 2;
  const shape: MobileAimShape = isConeShot
    ? 'cone'
    : weaponId === 'crossbow'
      ? 'pierce_lane'
      : 'lane';

  let guideId: AimGuideSpriteId;
  if (alignment === 'demon') {
    if (isConeShot) {
      guideId = 'demon_cone';
    } else if (weaponId === 'crossbow') {
      guideId = 'demon_pierce';
    } else if (weaponId === 'revolver' && isEmpowered) {
      guideId = 'demon_empowered';
    } else {
      guideId = 'demon_lane';
    }
  } else {
    if (isConeShot) {
      guideId = 'angel_cone';
    } else if (weaponId === 'crossbow') {
      guideId = 'angel_pierce';
    } else {
      guideId = 'angel_lane';
    }
  }

  const lengthScale = isManual ? 1.0 : 0.6;
  const range = Math.round(BASE_WEAPON_RANGE[weaponId] * lengthScale);
  const frame = AIM_GUIDE_ATLAS[guideId];
  const scaleX = range / frame.reach;

  // Hitbox física real sincronizada con firePlayerWeapon() en game-engine.ts:
  // - Abanico real en multidisparo/escopeta: ±0.5 * spread + mitad del jitter (±0.06 * spread)
  // - Corredor real en disparo único: ±bulletRadius en boca y ±(bulletRadius + dist * 0.11 * spread) en punta
  const hitboxHalfAngleRad = isConeShot
    ? clamp(spreadRad * 0.56 + Math.atan2(bulletRadius, range), 0.11, 0.68)
    : 0;
  const hitboxHalfWidth = bulletRadius;
  const hitboxTipHalfWidth = Math.max(
    hitboxHalfWidth,
    bulletRadius + Math.max(0, range - MUZZLE_OFFSET_PX) * (spreadRad * 0.11)
  );

  let scaleY: number;
  if (isConeShot) {
    const coneRatio = clamp(
      Math.tan(hitboxHalfAngleRad) / Math.tan(frame.nativeConeHalfAngleRad),
      0.62,
      1.48
    );
    scaleY = scaleX * coneRatio;
  } else {
    const bulletScale = clamp(bulletRadius / 5, 0.8, 1.46);
    const jitterBoost = clamp(hitboxTipHalfWidth / Math.max(6, bulletRadius * 1.4), 0.92, 1.32);
    scaleY = scaleX * frame.defaultAspectY * bulletScale * jitterBoost;
  }

  // Sutileza cuidada: la filigrana tribal se luce sin tapar enemigos, balas ni gemas
  let spriteAlpha = isManual ? 0.56 : 0.22;
  let hitboxAlpha = isManual ? 0.28 : 0.13;
  let strokeColor: string = DAWN_PALETTE.cream;
  let accentColor: string = DAWN_PALETTE.crimson;
  let fillColor = isManual ? 'rgba(243, 215, 191, 0.09)' : 'rgba(243, 215, 191, 0.04)';

  if (isReloading) {
    spriteAlpha = isManual ? 0.3 : 0.14;
    hitboxAlpha = isManual ? 0.24 : 0.11;
    strokeColor = DAWN_PALETTE.sage;
    accentColor = DAWN_PALETTE.cream;
    fillColor = isManual ? 'rgba(87, 112, 93, 0.08)' : 'rgba(87, 112, 93, 0.03)';
  } else if (isEmpowered && weaponId === 'revolver') {
    spriteAlpha = isManual ? 0.68 : 0.3;
    hitboxAlpha = isManual ? 0.34 : 0.16;
    strokeColor = DAWN_PALETTE.crimson;
    accentColor = DAWN_PALETTE.cream;
    fillColor = isManual ? 'rgba(242, 80, 110, 0.12)' : 'rgba(242, 80, 110, 0.05)';
  }

  return {
    shape,
    alignment,
    guideId,
    muzzleOffset: MUZZLE_OFFSET_PX,
    range,
    hitboxHalfAngleRad,
    hitboxHalfWidth,
    hitboxTipHalfWidth,
    scaleX,
    scaleY,
    isManual,
    isEmpowered,
    isReloading,
    spriteAlpha,
    hitboxAlpha,
    strokeColor,
    fillColor,
    accentColor
  };
}

/**
 * Dibuja en el suelo de la arena el puntero direccional móvil estilo Brawl Stars:
 * - Sprite tribal Demon (Revólver, Escopeta o Pactos Malditos) o Angel (Subfusiles/Ballesta puros)
 *   extraído de las láminas Nano Banana en la paleta estricta de 5 colores.
 * - Opacidad sutil para nunca tapar el combate + guías internas exactas de la hitbox física de disparo.
 */
export function drawMobileAimIndicator(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  touchOverlay: TouchOverlayState | undefined,
  hitbox: MobileAimHitboxInput = {}
): void {
  if (state.phase !== 'playing') {
    return;
  }

  const p = state.player;
  const aimStick = touchOverlay?.aimStick;
  const isManual = Boolean(aimStick?.active);
  const aimAngle =
    aimStick?.active && (aimStick.dx !== 0 || aimStick.dy !== 0)
      ? Math.atan2(aimStick.dy, aimStick.dx)
      : p.aimAngle;

  const spec = resolveMobileAimSpec(p, hitbox, isManual);
  const sx = p.x - camX;
  const sy = p.y - camY;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(aimAngle);

  // 1. Capa de hitbox física real (sutil, fiel al ancho de bala o cono real de perdigones)
  drawRealShotHitboxGuide(ctx, spec);

  // 2. Capa ornamental tribal Demon / Angel (pre-horneada en 5 colores con fondo transparente)
  const variant = spec.isReloading ? 'reload' : 'normal';
  const sprite = aimGuideSpriteStore.getSprite(spec.guideId, variant);
  if (sprite) {
    const frame = AIM_GUIDE_ATLAS[spec.guideId];
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = spec.spriteAlpha;
    ctx.drawImage(
      sprite,
      -frame.pivotX * spec.scaleX,
      -frame.pivotY * spec.scaleY,
      frame.w * spec.scaleX,
      frame.h * spec.scaleY
    );
    ctx.imageSmoothingEnabled = prevSmooth;
  } else {
    drawFallbackHitboxOutline(ctx, spec);
  }

  ctx.setLineDash(AIM_DASH_SOLID);
  ctx.restore();
}

function drawRealShotHitboxGuide(ctx: CanvasRenderingContext2D, spec: MobileAimSpec): void {
  const { muzzleOffset, range } = spec;

  if (spec.shape === 'cone') {
    const halfA = spec.hitboxHalfAngleRad;
    const cosA = Math.cos(halfA);
    const sinA = Math.sin(halfA);

    // Sombra muy suave del área exacta donde impactarán los proyectiles del abanico
    ctx.globalAlpha = 1;
    ctx.fillStyle = spec.fillColor;
    ctx.beginPath();
    ctx.arc(0, 0, range, -halfA, halfA);
    ctx.arc(0, 0, muzzleOffset, halfA, -halfA, true);
    ctx.closePath();
    ctx.fill();

    // Límites angulares exactos del abanico real de disparos
    ctx.globalAlpha = spec.hitboxAlpha;
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 1.15;
    ctx.setLineDash(spec.isReloading ? AIM_DASH_RELOAD : AIM_DASH_HITBOX);
    ctx.beginPath();
    ctx.moveTo(muzzleOffset * cosA, -muzzleOffset * sinA);
    ctx.lineTo(range * cosA, -range * sinA);
    ctx.moveTo(muzzleOffset * cosA, muzzleOffset * sinA);
    ctx.lineTo(range * cosA, range * sinA);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, range, -halfA, halfA);
    ctx.stroke();
    return;
  }

  // Corredor exacto del diámetro real de la bala (boca -> punta con dispersión real)
  const nearW = spec.hitboxHalfWidth;
  const farW = spec.hitboxTipHalfWidth;

  ctx.globalAlpha = 1;
  ctx.fillStyle = spec.fillColor;
  ctx.beginPath();
  ctx.moveTo(muzzleOffset, -nearW);
  ctx.lineTo(range, -farW);
  ctx.lineTo(range, farW);
  ctx.lineTo(muzzleOffset, nearW);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = spec.hitboxAlpha;
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = 1.1;
  ctx.setLineDash(spec.isReloading ? AIM_DASH_RELOAD : AIM_DASH_HITBOX);
  ctx.beginPath();
  ctx.moveTo(muzzleOffset, -nearW);
  ctx.lineTo(range, -farW);
  ctx.moveTo(muzzleOffset, nearW);
  ctx.lineTo(range, farW);
  ctx.stroke();
}

function drawFallbackHitboxOutline(ctx: CanvasRenderingContext2D, spec: MobileAimSpec): void {
  // Respaldo limpio mientras termina de cargar el PNG (o en entornos headless sin canvas de imagen)
  const { muzzleOffset, range } = spec;
  ctx.globalAlpha = spec.spriteAlpha;
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = spec.isManual ? 1.8 : 1.2;
  ctx.setLineDash(spec.isReloading ? AIM_DASH_RELOAD : AIM_DASH_SOLID);

  if (spec.shape === 'cone') {
    const halfA = spec.hitboxHalfAngleRad;
    const cosA = Math.cos(halfA);
    const sinA = Math.sin(halfA);
    ctx.beginPath();
    ctx.moveTo(muzzleOffset * cosA, -muzzleOffset * sinA);
    ctx.lineTo(range * cosA, -range * sinA);
    ctx.moveTo(muzzleOffset * cosA, muzzleOffset * sinA);
    ctx.lineTo(range * cosA, range * sinA);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, range, -halfA, halfA);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(muzzleOffset, -spec.hitboxHalfWidth);
    ctx.lineTo(range, -spec.hitboxTipHalfWidth);
    ctx.moveTo(muzzleOffset, spec.hitboxHalfWidth);
    ctx.lineTo(range, spec.hitboxTipHalfWidth);
    ctx.stroke();
  }
}
