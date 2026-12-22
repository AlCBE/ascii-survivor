import {
  DAWN_PALETTE,
  GameState,
  PrimaryWeaponId,
  TouchOverlayState
} from '../models/game.models';

export type MobileAimShape = 'cone' | 'lane' | 'pierce_lane';
export type MobileAimTheme = 'demonic' | 'tribal' | 'divine' | 'eldritch';

export interface MobileAimSpec {
  readonly shape: MobileAimShape;
  readonly theme: MobileAimTheme;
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
  readonly shadowColor: string;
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
 * Calcula la geometría, temática ornamental y estilo del puntero direccional móvil
 * estilo Brawl Stars en estética oscura/ritual (5 colores oficiales):
 * - Revólver (`demonic`): bordes con púas/cuernos demoníacos, runas y ojo ocultista.
 * - Escopeta (`tribal`): cono con colmillos tribales, flamas dentadas y doble arco ritual.
 * - Subfusiles (`divine`): cono con muescas de alas celestiales, chispas y estrella divina.
 * - Ballesta (`eldritch`): corredor con lunas crecientes, muescas rúnicas y lanza abisal.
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
  let theme: MobileAimTheme = 'demonic';
  let baseRange = 216;
  let halfAngleRad = 0;
  let halfWidth = 7.5;

  if (weaponId === 'shotgun') {
    shape = 'cone';
    theme = 'tribal';
    baseRange = 182;
    halfAngleRad = Math.min(0.68, Math.max(0.22, effectiveSpread * 0.58));
  } else if (weaponId === 'smg') {
    shape = 'cone';
    theme = 'divine';
    baseRange = 198;
    halfAngleRad = Math.min(0.45, Math.max(0.09, effectiveSpread * 0.54));
  } else if (weaponId === 'crossbow') {
    shape = 'pierce_lane';
    theme = 'eldritch';
    baseRange = 256;
    halfWidth = 7.5;
  } else {
    shape = 'lane';
    theme = 'demonic';
    baseRange = 218;
    halfWidth = 7;
  }

  let strokeColor: string = DAWN_PALETTE.cream;
  let accentColor: string = DAWN_PALETTE.crimson;
  let fillColor = isManual ? 'rgba(243, 215, 191, 0.13)' : 'rgba(243, 215, 191, 0.05)';
  let lineAlpha = isManual ? 0.78 : 0.25;

  if (isReloading) {
    strokeColor = DAWN_PALETTE.sage;
    accentColor = DAWN_PALETTE.cream;
    fillColor = isManual ? 'rgba(87, 112, 93, 0.12)' : 'rgba(87, 112, 93, 0.04)';
    lineAlpha = isManual ? 0.56 : 0.17;
  } else if (isEmpowered && weaponId === 'revolver') {
    strokeColor = DAWN_PALETTE.crimson;
    accentColor = DAWN_PALETTE.cream;
    fillColor = isManual ? 'rgba(242, 80, 110, 0.20)' : 'rgba(242, 80, 110, 0.08)';
    lineAlpha = isManual ? 0.88 : 0.36;
  }

  return {
    shape,
    theme,
    range: Math.round(baseRange * lengthScale),
    startOffset: 26,
    halfAngleRad,
    halfWidth,
    isManual,
    isEmpowered,
    isReloading,
    strokeColor,
    fillColor,
    accentColor,
    shadowColor: DAWN_PALETTE.void,
    lineAlpha
  };
}

/**
 * Dibuja en el suelo de la arena el indicador direccional móvil estilo Brawl Stars
 * con bordes y sellos ornamentales demoníacos, tribales, divinos o abisales.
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
  // Latido calmo solo para brillo interno de runas (sin mover ni sacudir geometría)
  const pulse = 0.84 + 0.16 * Math.sin(state.elapsedSeconds * 5.2);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(aimAngle);

  if (spec.shape === 'cone') {
    drawConeAimGuide(ctx, spec, pulse);
  } else {
    drawLaneAimGuide(ctx, spec, pulse);
  }

  ctx.setLineDash(AIM_DASH_SOLID);
  ctx.restore();
}

function drawConeAimGuide(ctx: CanvasRenderingContext2D, spec: MobileAimSpec, pulse: number): void {
  const { startOffset, range, halfAngleRad } = spec;
  const cosA = Math.cos(halfAngleRad);
  const sinA = Math.sin(halfAngleRad);

  // 1. Relleno translúcido del sector
  ctx.fillStyle = spec.fillColor;
  ctx.beginPath();
  ctx.arc(0, 0, range, -halfAngleRad, halfAngleRad);
  ctx.arc(0, 0, startOffset, halfAngleRad, -halfAngleRad, true);
  ctx.closePath();
  ctx.fill();

  // 2. Contorno oscuro sutil (#252130) en manual para resaltar los grabados del borde
  if (spec.isManual) {
    ctx.setLineDash(AIM_DASH_SOLID);
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = spec.shadowColor;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(startOffset * cosA, -startOffset * sinA);
    ctx.lineTo(range * cosA, -range * sinA);
    ctx.moveTo(startOffset * cosA, startOffset * sinA);
    ctx.lineTo(range * cosA, range * sinA);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, range, -halfAngleRad, halfAngleRad);
    ctx.stroke();
  }

  // 3. Rieles laterales y arco frontal principales
  ctx.globalAlpha = spec.lineAlpha;
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = spec.isManual ? 2.1 : 1.4;
  ctx.setLineDash(
    spec.isReloading ? AIM_DASH_RELOAD : spec.isManual ? AIM_DASH_SOLID : AIM_DASH_SUBTLE
  );

  ctx.beginPath();
  ctx.moveTo(startOffset * cosA, -startOffset * sinA);
  ctx.lineTo(range * cosA, -range * sinA);
  ctx.moveTo(startOffset * cosA, startOffset * sinA);
  ctx.lineTo(range * cosA, range * sinA);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, range, -halfAngleRad, halfAngleRad);
  ctx.stroke();

  // 4. Filigrana ritual en bordes y arco (tribal en Escopeta / divina en Subfusiles)
  ctx.setLineDash(AIM_DASH_SOLID);
  drawConeBaseCollar(ctx, spec, cosA, sinA);

  if (spec.isManual) {
    // Arco interior ceremonial + dientes/plumas en los rieles laterales
    ctx.globalAlpha = spec.lineAlpha * 0.52;
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = spec.strokeColor;
    ctx.beginPath();
    ctx.arc(0, 0, range - 7, -halfAngleRad * 0.92, halfAngleRad * 0.92);
    ctx.stroke();

    drawConeRailOrnaments(ctx, spec, cosA, sinA, pulse);
    drawConeFrontRimOrnaments(ctx, spec, pulse);

    // Espina central guía con rombo rúnico
    ctx.setLineDash(AIM_DASH_SUBTLE);
    ctx.globalAlpha = spec.lineAlpha * 0.55;
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(startOffset + 8, 0);
    ctx.lineTo(range - 14, 0);
    ctx.stroke();
    ctx.setLineDash(AIM_DASH_SOLID);

    const midX = startOffset + (range - startOffset) * 0.52;
    ctx.globalAlpha = spec.lineAlpha * 0.85 * pulse;
    ctx.fillStyle = spec.accentColor;
    drawDiamond(ctx, midX, 0, 3.6, 2.4);
  }

  // 5. Emblema central en la punta del cono
  drawTipSigil(ctx, spec, pulse);
}

function drawConeBaseCollar(
  ctx: CanvasRenderingContext2D,
  spec: MobileAimSpec,
  cosA: number,
  sinA: number
): void {
  const { startOffset, halfAngleRad } = spec;
  ctx.globalAlpha = spec.lineAlpha * (spec.isManual ? 0.92 : 0.65);
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = spec.isManual ? 1.8 : 1.2;

  // Arco base de anclaje ritual
  ctx.beginPath();
  ctx.arc(0, 0, startOffset, -halfAngleRad, halfAngleRad);
  ctx.stroke();

  if (!spec.isManual) return;

  // Cuernos tribales (Escopeta) o alas celestiales (Subfusiles) en las esquinas de la base
  const bx = startOffset * cosA;
  const by = startOffset * sinA;
  const flare = spec.theme === 'tribal' ? 8 : 7.5;
  const sweepBack = spec.theme === 'tribal' ? 5.5 : 6.5;

  ctx.strokeStyle = spec.accentColor;
  ctx.lineWidth = 1.6;
  for (const sign of [-1, 1]) {
    const tx = cosA;
    const ty = sign * sinA;
    const nx = -sinA;
    const ny = sign * cosA;
    const cx = bx;
    const cy = sign * by;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + nx * flare - tx * sweepBack, cy + ny * flare - ty * sweepBack);
    ctx.lineTo(cx + nx * (flare * 0.45) + tx * 3, cy + ny * (flare * 0.45) + ty * 3);
    ctx.stroke();
  }
}

function drawConeRailOrnaments(
  ctx: CanvasRenderingContext2D,
  spec: MobileAimSpec,
  cosA: number,
  sinA: number,
  pulse: number
): void {
  const { startOffset, range, theme } = spec;
  const steps = theme === 'tribal' ? 4 : 3;
  const span = range - startOffset;

  for (let i = 1; i <= steps; i++) {
    const r = startOffset + (span * i) / (steps + 1);
    const rx = r * cosA;
    const ry = r * sinA;

    for (const sign of [-1, 1]) {
      const px = rx;
      const py = sign * ry;
      // Base ortogonal exacta sobre cada borde del cono: tangente (tx, ty) y normal saliente (nx, ny)
      const tx = cosA;
      const ty = sign * sinA;
      const nx = -sinA;
      const ny = sign * cosA;

      if (theme === 'tribal') {
        // Colmillos / púas tribales inclinadas hacia afuera del riel
        ctx.globalAlpha = spec.lineAlpha * 0.92;
        ctx.strokeStyle = spec.strokeColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px - tx * 5, py - ty * 5);
        ctx.lineTo(px + nx * 7 - tx * 2, py + ny * 7 - ty * 2);
        ctx.lineTo(px + tx * 4, py + ty * 4);
        ctx.stroke();

        // Pequeño rombo carmesí grabado por dentro del borde
        if (i === 2 || i === 3) {
          ctx.globalAlpha = spec.lineAlpha * pulse;
          ctx.fillStyle = spec.accentColor;
          drawDiamond(ctx, px - nx * 4.5, py - ny * 4.5, 2.2, 2.2);
        }
      } else {
        // Plumas/alas angulares divinas y chispas rúnicas a lo largo del riel
        ctx.globalAlpha = spec.lineAlpha * 0.9;
        ctx.strokeStyle = spec.strokeColor;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(px + tx * 5, py + ty * 5);
        ctx.lineTo(px + nx * 7.5 - tx * 4, py + ny * 7.5 - ty * 4);
        ctx.moveTo(px + tx * 1, py + ty * 1);
        ctx.lineTo(px + nx * 5 - tx * 5.5, py + ny * 5 - ty * 5.5);
        ctx.stroke();

        if (i === 2) {
          ctx.globalAlpha = spec.lineAlpha * pulse;
          ctx.fillStyle = spec.accentColor;
          drawDiamond(ctx, px + nx * 4 - tx, py + ny * 4 - ty, 2.4, 2.4);
        }
      }
    }
  }
}

function drawConeFrontRimOrnaments(
  ctx: CanvasRenderingContext2D,
  spec: MobileAimSpec,
  pulse: number
): void {
  const { range, halfAngleRad, theme } = spec;
  const rimAngles = [-halfAngleRad * 0.62, halfAngleRad * 0.62];

  for (const ang of rimAngles) {
    const cx = Math.cos(ang) * range;
    const cy = Math.sin(ang) * range;
    const dirX = Math.cos(ang);
    const dirY = Math.sin(ang);

    if (theme === 'tribal') {
      // Colmillos tribales sobresaliendo del arco frontal
      const perpX = -dirY;
      const perpY = dirX;
      ctx.globalAlpha = spec.lineAlpha * 0.92;
      ctx.strokeStyle = spec.strokeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - perpX * 4, cy - perpY * 4);
      ctx.lineTo(cx + dirX * 7, cy + dirY * 7);
      ctx.lineTo(cx + perpX * 4, cy + perpY * 4);
      ctx.stroke();

      ctx.globalAlpha = spec.lineAlpha * pulse;
      ctx.fillStyle = spec.accentColor;
      drawDiamond(ctx, cx - dirX * 3.5, cy - dirY * 3.5, 2.2, 2.2);
    } else {
      // Estrellas divinas ✦ en los flancos del arco frontal
      ctx.globalAlpha = spec.lineAlpha * pulse;
      ctx.fillStyle = spec.accentColor;
      drawFourPointStar(ctx, cx, cy, 4.8, 1.8);
    }
  }

  // Esquinas rematadas con púas o serafines en ±halfAngleRad
  for (const sign of [-1, 1]) {
    const ang = sign * halfAngleRad;
    const ex = Math.cos(ang) * range;
    const ey = Math.sin(ang) * range;
    ctx.globalAlpha = spec.lineAlpha * 0.95;
    ctx.fillStyle = spec.strokeColor;
    drawDiamond(ctx, ex, ey, 3.2, 3.2);
  }
}

function drawLaneAimGuide(ctx: CanvasRenderingContext2D, spec: MobileAimSpec, pulse: number): void {
  const { startOffset, range, halfWidth } = spec;
  const laneLen = Math.max(16, range - startOffset);

  // 1. Corredor translúcido
  ctx.fillStyle = spec.fillColor;
  ctx.fillRect(startOffset, -halfWidth, laneLen, halfWidth * 2);

  // 2. Doble borde oscuro de contraste en apuntado manual
  if (spec.isManual) {
    ctx.setLineDash(AIM_DASH_SOLID);
    ctx.globalAlpha = 0.48;
    ctx.strokeStyle = spec.shadowColor;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(startOffset, -halfWidth);
    ctx.lineTo(range - 10, -halfWidth);
    ctx.moveTo(startOffset, halfWidth);
    ctx.lineTo(range - 10, halfWidth);
    ctx.stroke();
  }

  // 3. Rieles paralelos principales
  ctx.globalAlpha = spec.lineAlpha;
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = spec.isManual ? 2 : 1.35;
  ctx.setLineDash(
    spec.isReloading ? AIM_DASH_RELOAD : spec.isManual ? AIM_DASH_SOLID : AIM_DASH_SUBTLE
  );

  ctx.beginPath();
  ctx.moveTo(startOffset, -halfWidth);
  ctx.lineTo(range - 10, -halfWidth);
  ctx.moveTo(startOffset, halfWidth);
  ctx.lineTo(range - 10, halfWidth);
  ctx.stroke();

  // 4. Ornamentos de origen (cuernos demoníacos o lunas crecientes abisales)
  ctx.setLineDash(AIM_DASH_SOLID);
  drawLaneBaseCollar(ctx, spec);

  // 5. Bordes ornamentados con púas demoníacas o muescas tribales-lunares
  if (spec.isManual) {
    drawLaneBorderOrnaments(ctx, spec, laneLen, pulse);
  }

  // 6. Detalles interiores (lanzas perforantes en Ballesta o eje rúnico en Revólver)
  if (spec.shape === 'pierce_lane') {
    const count = spec.isManual ? 3 : 2;
    ctx.strokeStyle = spec.isManual ? spec.accentColor : spec.strokeColor;
    ctx.fillStyle = spec.strokeColor;
    ctx.lineWidth = 1.75;
    for (let i = 1; i <= count; i++) {
      const cx = startOffset + (laneLen * i) / (count + 1);
      ctx.globalAlpha = spec.lineAlpha * (spec.isManual ? 0.95 : 0.72);
      ctx.beginPath();
      ctx.moveTo(cx - 5, -4.5);
      ctx.lineTo(cx + 3, 0);
      ctx.lineTo(cx - 5, 4.5);
      ctx.stroke();

      if (spec.isManual) {
        // Rombo lunar en el corazón de cada flecha perforante
        ctx.globalAlpha = spec.lineAlpha * pulse;
        drawDiamond(ctx, cx - 4.5, 0, 2.2, 1.8);
      }
    }
  } else if (spec.isManual) {
    // Línea ritual central + cuentas rúnicas del Revólver demoníaco
    ctx.setLineDash(AIM_DASH_SUBTLE);
    ctx.globalAlpha = spec.lineAlpha * 0.5;
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(startOffset + 8, 0);
    ctx.lineTo(range - 14, 0);
    ctx.stroke();
    ctx.setLineDash(AIM_DASH_SOLID);

    const midX = startOffset + laneLen * 0.5;
    ctx.globalAlpha = spec.lineAlpha * 0.9 * pulse;
    ctx.fillStyle = spec.accentColor;
    drawDiamond(ctx, midX, 0, 3.8, 2.2);
  }

  // 7. Sello / retícula en la punta
  drawTipSigil(ctx, spec, pulse);
}

function drawLaneBaseCollar(ctx: CanvasRenderingContext2D, spec: MobileAimSpec): void {
  const { startOffset, halfWidth, theme, isManual } = spec;
  ctx.globalAlpha = spec.lineAlpha * (isManual ? 0.95 : 0.65);
  ctx.strokeStyle = spec.strokeColor;
  ctx.lineWidth = isManual ? 1.8 : 1.2;

  if (theme === 'demonic') {
    // Cuernos gemelos curvados abrazando la base del corredor demoníaco
    ctx.beginPath();
    ctx.moveTo(startOffset, -halfWidth);
    ctx.lineTo(startOffset - 4, 0);
    ctx.lineTo(startOffset, halfWidth);
    ctx.stroke();

    if (!isManual) return;
    ctx.strokeStyle = spec.isEmpowered ? spec.strokeColor : spec.accentColor;
    ctx.lineWidth = 1.7;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(startOffset + 2, sign * halfWidth);
      ctx.lineTo(startOffset - 5, sign * (halfWidth + 6.5));
      ctx.lineTo(startOffset - 10, sign * (halfWidth + 3.5));
      ctx.stroke();
    }
  } else {
    // Media luna abisal abrazando la base de la Ballesta del Vacío
    ctx.beginPath();
    ctx.arc(startOffset + 3, 0, halfWidth + 1.5, Math.PI * 0.62, Math.PI * 1.38);
    ctx.stroke();

    if (!isManual) return;
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 1.5;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(startOffset - 1, sign * (halfWidth + 1.5));
      ctx.lineTo(startOffset + 6, sign * (halfWidth + 5.5));
      ctx.stroke();
    }
  }
}

function drawLaneBorderOrnaments(
  ctx: CanvasRenderingContext2D,
  spec: MobileAimSpec,
  laneLen: number,
  pulse: number
): void {
  const { startOffset, halfWidth, theme } = spec;
  const count = theme === 'eldritch' ? 4 : 3;

  for (let i = 1; i <= count; i++) {
    const x = startOffset + (laneLen * i) / (count + 1);

    for (const sign of [-1, 1]) {
      const y = sign * halfWidth;

      if (theme === 'demonic') {
        // Púas demoníacas inclinadas hacia atrás + muesca interior
        ctx.globalAlpha = spec.lineAlpha * 0.92;
        ctx.strokeStyle = spec.strokeColor;
        ctx.lineWidth = 1.55;
        ctx.beginPath();
        ctx.moveTo(x + 5, y);
        ctx.lineTo(x - 2, y + sign * 6.5);
        ctx.lineTo(x - 5, y);
        ctx.stroke();

        // Pequeño diamante rúnico carmesí sobre el riel
        ctx.globalAlpha = spec.lineAlpha * pulse;
        ctx.fillStyle = spec.accentColor;
        drawDiamond(ctx, x, y, 2.3, 2.3);
      } else {
        // Grabados tribales-lunares escalonados para la Ballesta
        ctx.globalAlpha = spec.lineAlpha * 0.88;
        ctx.strokeStyle = spec.strokeColor;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(x - 6, y + sign * 2.5);
        ctx.lineTo(x - 2, y + sign * 5.5);
        ctx.lineTo(x + 4, y + sign * 5.5);
        ctx.lineTo(x + 7, y + sign * 2.5);
        ctx.stroke();

        if (i % 2 === 1) {
          ctx.globalAlpha = spec.lineAlpha * pulse;
          ctx.fillStyle = spec.accentColor;
          drawDiamond(ctx, x + 1, y, 2.1, 2.1);
        }
      }
    }
  }
}

function drawTipSigil(ctx: CanvasRenderingContext2D, spec: MobileAimSpec, pulse: number): void {
  const { range, halfWidth, theme, isManual, isEmpowered } = spec;

  if (!isManual) {
    // Punta discreta en auto-aim
    ctx.globalAlpha = Math.min(1, spec.lineAlpha + 0.14);
    ctx.fillStyle = spec.strokeColor;
    drawDiamond(ctx, range, 0, 4.2, 2.8);
    return;
  }

  ctx.globalAlpha = Math.min(1, spec.lineAlpha + 0.16);

  if (theme === 'demonic') {
    // Sello demoníaco con cuernos en la punta + ojo romboidal en el centro
    const hornSpan = isEmpowered ? halfWidth + 7 : halfWidth + 4.5;
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(range - 10, -halfWidth);
    ctx.lineTo(range + 5, 0);
    ctx.lineTo(range - 10, halfWidth);
    ctx.stroke();

    // Cuernos laterales del sello final
    ctx.strokeStyle = isEmpowered ? spec.strokeColor : spec.accentColor;
    ctx.lineWidth = 1.8;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(range - 8, sign * (halfWidth + 1));
      ctx.lineTo(range - 2, sign * hornSpan);
      ctx.lineTo(range + 4, sign * (hornSpan - 2.5));
      ctx.stroke();
    }

    // Ojo / sello central carmesí + mira pixelada
    ctx.globalAlpha = Math.min(1, (spec.lineAlpha + 0.2) * pulse);
    ctx.fillStyle = spec.accentColor;
    drawDiamond(ctx, range - 1, 0, 4.4, 3.2);
    ctx.fillStyle = spec.shadowColor;
    ctx.fillRect(Math.round(range - 2), -1, 2, 2);
    ctx.fillStyle = spec.strokeColor;
    ctx.fillRect(Math.round(range + 6), -1, 4, 2);
  } else if (theme === 'tribal') {
    // Punta de lanza tribal de 3 dientes / flama coronada
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(range - 7, -7);
    ctx.lineTo(range + 8, 0);
    ctx.lineTo(range - 7, 7);
    ctx.stroke();

    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 1.6;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(range - 3, sign * 5);
      ctx.lineTo(range + 2, sign * 10);
      ctx.stroke();
    }

    ctx.globalAlpha = Math.min(1, (spec.lineAlpha + 0.18) * pulse);
    ctx.fillStyle = spec.accentColor;
    drawDiamond(ctx, range, 0, 4.2, 3);
  } else if (theme === 'divine') {
    // Estrella celestial ✦ escoltada por alas angulares divinas
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 1.8;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(range - 7, sign * 4);
      ctx.lineTo(range - 2, sign * 10);
      ctx.lineTo(range + 3, sign * 7);
      ctx.stroke();
    }

    ctx.globalAlpha = Math.min(1, (spec.lineAlpha + 0.2) * pulse);
    ctx.fillStyle = spec.accentColor;
    drawFourPointStar(ctx, range + 1, 0, 7, 2.4);
    ctx.fillStyle = spec.strokeColor;
    ctx.fillRect(Math.round(range), -1, 2, 2);
  } else {
    // Ballesta: lanza perforante abisal con media luna y ojo del vacío
    ctx.strokeStyle = spec.strokeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(range - 10, -halfWidth - 2);
    ctx.lineTo(range + 9, 0);
    ctx.lineTo(range - 10, halfWidth + 2);
    ctx.stroke();

    // Arco lunar rodeando el ojo perforante
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(range - 3, 0, halfWidth + 2.5, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    ctx.globalAlpha = Math.min(1, (spec.lineAlpha + 0.2) * pulse);
    ctx.fillStyle = spec.accentColor;
    drawDiamond(ctx, range - 1, 0, 4.2, 2.8);
    ctx.fillStyle = spec.strokeColor;
    ctx.fillRect(Math.round(range - 2), -1, 2, 2);
  }
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.lineTo(cx, cy - ry);
  ctx.closePath();
  ctx.fill();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  ctx.moveTo(cx + outerR, cy);
  ctx.lineTo(cx + innerR, cy + innerR);
  ctx.lineTo(cx, cy + outerR);
  ctx.lineTo(cx - innerR, cy + innerR);
  ctx.lineTo(cx - outerR, cy);
  ctx.lineTo(cx - innerR, cy - innerR);
  ctx.lineTo(cx, cy - outerR);
  ctx.lineTo(cx + innerR, cy - innerR);
  ctx.closePath();
  ctx.fill();
}
