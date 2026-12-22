import {
  DAWN_PALETTE,
  GameState,
  PrimaryWeaponId,
  TouchOverlayState
} from '../models/game.models';

export type MobileAimShape = 'cone' | 'lane' | 'pierce_lane';

export interface MobileAimSpec {
  readonly shape: MobileAimShape;
  readonly range: number;
  readonly startOffset: number;
  readonly halfAngleRad: number;
  readonly halfWidth: number;
  readonly isManual: boolean;
  readonly isEmpowered: boolean;
  readonly isReloading: boolean;
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly accentColor: string;
  readonly lineAlpha: number;
}

const AIM_DASH_RELOAD: number[] = [6, 5];
const AIM_DASH_SUBTLE: number[] = [5, 6];
const AIM_DASH_SOLID: number[] = [];

const BASE_WEAPON_SPREAD: Readonly<Record<PrimaryWeaponId, number>> = {
  revolver: 0.04,
  shotgun: 0.42,
  crossbow: 0.02,
  smg: 0.16
};

/**
 * Calcula la geometría y estilo del puntero direccional móvil estilo Brawl Stars
 * sincronizado con el arma activa, su dispersión real (`spreadRad`), modo manual/auto-aim
 * y estados especiales (recargando o As bajo la Manga).
 */
export function resolveMobileAimSpec(
  weaponId: PrimaryWeaponId,
  spreadRad: number | undefined,
  isManual: boolean,
  isEmpowered: boolean,
  isReloading: boolean
): MobileAimSpec {
  const effectiveSpread = Math.max(0.02, spreadRad ?? BASE_WEAPON_SPREAD[weaponId]);
  const lengthScale = isManual ? 1.0 : 0.56;

  let shape: MobileAimShape = 'lane';
  let baseRange = 210;
  let halfAngleRad = 0;
  let halfWidth = 7;

  if (weaponId === 'shotgun') {
    shape = 'cone';
    baseRange = 178;
    halfAngleRad = Math.min(0.68, Math.max(0.22, effectiveSpread * 0.58));
  } else if (weaponId === 'smg') {
    shape = 'cone';
    baseRange = 196;
    halfAngleRad = Math.min(0.45, Math.max(0.09, effectiveSpread * 0.54));
  } else if (weaponId === 'crossbow') {
    shape = 'pierce_lane';
    baseRange = 252;
    halfWidth = 6.5;
  } else {
    shape = 'lane';
    baseRange = 216;
    halfWidth = 6;
  }

  let strokeColor: string = DAWN_PALETTE.cream;
  let accentColor: string = DAWN_PALETTE.crimson;
  let fillColor = isManual ? 'rgba(243, 215, 191, 0.13)' : 'rgba(243, 215, 191, 0.05)';
  let lineAlpha = isManual ? 0.72 : 0.24;

  if (isReloading) {
    strokeColor = DAWN_PALETTE.sage;
    accentColor = DAWN_PALETTE.cream;
    fillColor = isManual ? 'rgba(87, 112, 93, 0.12)' : 'rgba(87, 112, 93, 0.04)';
    lineAlpha = isManual ? 0.52 : 0.16;
  } else if (isEmpowered && weaponId === 'revolver') {
    strokeColor = DAWN_PALETTE.crimson;
    accentColor = DAWN_PALETTE.cream;
    fillColor = isManual ? 'rgba(242, 80, 110, 0.18)' : 'rgba(242, 80, 110, 0.08)';
    lineAlpha = isManual ? 0.85 : 0.34;
  }

  return {
    shape,
    range: Math.round(baseRange * lengthScale),
    startOffset: 24,
    halfAngleRad,
    halfWidth,
    isManual,
    isEmpowered,
    isReloading,
    strokeColor,
    fillColor,
    accentColor,
    lineAlpha
  };
}

/**
 * Dibuja en el suelo de la arena el indicador direccional móvil estilo Brawl Stars:
 * - Cono real para Escopeta y Subfusiles (sincronizado con spreadRad).
 * - Corredor perforante largo con marcas `>>` para Ballesta.
 * - Línea precisa con retícula final para Revólver (carmesí en As bajo la Manga).
 * Fuerte al arrastrar el joystick derecho y sutil en auto-apuntado.
 */
export function drawMobileAimIndicator(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  touchOverlay: TouchOverlayState | undefined,
  spreadRad: number | undefined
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
  const spec = resolveMobileAimSpec(
    p.weaponId,
    spreadRad,
    isManual,
    p.empoweredMagShots > 0,
    p.isReloading
  );

  const sx = p.x - camX;
  const sy = p.y - camY;

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(aimAngle);

  if (spec.shape === 'cone') {
    drawConeAimGuide(ctx, spec);
  } else {
    drawLaneAimGuide(ctx, spec);
  }

  ctx.setLineDash(AIM_DASH_SOLID);
  ctx.restore();
}

function drawConeAimGuide(ctx: CanvasRenderingContext2D, spec: MobileAimSpec): void {
  const { startOffset, range, halfAngleRad } = spec;

  // Relleno translúcido en sector circular (estilo cono de Shelly / Bull)
  ctx.fillStyle = spec.fillColor;
  ctx.beginPath();
  ctx.arc(0, 0, range, -halfAngleRad, halfAngleRad);
  ctx.arc(0, 0, startOffset, halfAngleRad, -halfAngleRad, true);
  ctx.closePath();
  ctx.fill();

  // Rieles laterales y arco frontal nítidos
  ctx.globalAlpha = spec.lineAlpha;
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = spec.isManual ? 2.2 : 1.5;
  ctx.setLineDash(spec.isReloading ? AIM_DASH_RELOAD : spec.isManual ? AIM_DASH_SOLID : AIM_DASH_SUBTLE);

  const cosA = Math.cos(halfAngleRad);
  const sinA = Math.sin(halfAngleRad);
  ctx.beginPath();
  ctx.moveTo(startOffset * cosA, -startOffset * sinA);
  ctx.lineTo(range * cosA, -range * sinA);
  ctx.moveTo(startOffset * cosA, startOffset * sinA);
  ctx.lineTo(range * cosA, range * sinA);
  ctx.stroke();

  // Arco frontal del alcance
  ctx.beginPath();
  ctx.arc(0, 0, range, -halfAngleRad, halfAngleRad);
  ctx.stroke();

  // Línea central guía y marcas de abanico en apuntado manual
  ctx.setLineDash(AIM_DASH_SUBTLE);
  ctx.globalAlpha = spec.lineAlpha * 0.65;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(startOffset + 4, 0);
  ctx.lineTo(range - 8, 0);
  ctx.stroke();

  // Punta central de dirección al frente del cono
  ctx.setLineDash(AIM_DASH_SOLID);
  ctx.globalAlpha = Math.min(1, spec.lineAlpha + 0.12);
  ctx.fillStyle = spec.isManual ? spec.accentColor : spec.strokeColor;
  ctx.fillRect(Math.round(range - 4), -2, 6, 4);
}

function drawLaneAimGuide(ctx: CanvasRenderingContext2D, spec: MobileAimSpec): void {
  const { startOffset, range, halfWidth } = spec;
  const laneLen = Math.max(16, range - startOffset);

  // Corredor translúcido estilo Piper / Colt
  ctx.fillStyle = spec.fillColor;
  ctx.fillRect(startOffset, -halfWidth, laneLen, halfWidth * 2);

  // Rieles paralelos exteriores
  ctx.globalAlpha = spec.lineAlpha;
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = spec.isManual ? 2 : 1.4;
  ctx.setLineDash(spec.isReloading ? AIM_DASH_RELOAD : spec.isManual ? AIM_DASH_SOLID : AIM_DASH_SUBTLE);

  ctx.beginPath();
  ctx.moveTo(startOffset, -halfWidth);
  ctx.lineTo(range - 8, -halfWidth);
  ctx.moveTo(startOffset, halfWidth);
  ctx.lineTo(range - 8, halfWidth);
  ctx.stroke();

  // Marcas perforantes `>>` a lo largo del corredor en Ballesta (o línea central en Revólver)
  ctx.setLineDash(AIM_DASH_SOLID);
  if (spec.shape === 'pierce_lane') {
    const count = spec.isManual ? 3 : 2;
    ctx.strokeStyle = spec.isManual ? spec.accentColor : spec.strokeColor;
    ctx.lineWidth = 1.8;
    for (let i = 1; i <= count; i++) {
      const cx = startOffset + (laneLen * i) / (count + 1);
      ctx.beginPath();
      ctx.moveTo(cx - 4, -4);
      ctx.lineTo(cx + 2, 0);
      ctx.lineTo(cx - 4, 4);
      ctx.stroke();
    }
  } else if (spec.isManual) {
    ctx.setLineDash(AIM_DASH_SUBTLE);
    ctx.globalAlpha = spec.lineAlpha * 0.55;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(startOffset + 6, 0);
    ctx.lineTo(range - 12, 0);
    ctx.stroke();
    ctx.setLineDash(AIM_DASH_SOLID);
  }

  // Punta/retícula final del puntero estilo Brawl Stars
  ctx.globalAlpha = Math.min(1, spec.lineAlpha + 0.14);
  ctx.strokeStyle = spec.strokeColor;
  ctx.fillStyle = spec.isManual ? spec.accentColor : spec.strokeColor;
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(range - 8, -halfWidth - 2);
  ctx.lineTo(range + 2, 0);
  ctx.lineTo(range - 8, halfWidth + 2);
  ctx.stroke();

  if (spec.isManual) {
    // Retícula pixelada nítida en la punta del disparo manual
    ctx.fillRect(Math.round(range - 1), -2, 4, 4);
    ctx.fillStyle = spec.strokeColor;
    ctx.fillRect(Math.round(range - 7), -1, 4, 2);
    ctx.fillRect(Math.round(range + 5), -1, 4, 2);
  }
}
