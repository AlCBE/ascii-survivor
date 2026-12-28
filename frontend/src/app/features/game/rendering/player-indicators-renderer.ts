import { BALANCE_LIMITS } from '../engine/combat-balance';
import { DAWN_PALETTE, GameState, PlayerState } from '../models/game.models';

export interface DashIndicatorState {
  readonly charges: number;
  readonly maxCharges: number;
  readonly rechargeProgress: number;
}

const CREAM_RGB = '243, 215, 191';
const DASH_ARC_RADIUS = 19;
const DASH_ARC_OFFSET_Y = 16;
const DASH_ARC_START = Math.PI * 0.24;
const DASH_ARC_END = Math.PI * 0.76;
const DASH_ARC_GAP = 0.14;
const FATIGUE_RAMP_SECONDS = 1.0;
const FATIGUE_MIN_ALPHA = 0.11;
const FATIGUE_MAX_ALPHA = 0.2;

export function computeDashIndicatorState(
  player: Pick<PlayerState, 'dashCharges' | 'dashMaxCharges' | 'dashCooldown'>,
  dashMaxCooldown?: number
): DashIndicatorState {
  const maxCharges = Math.max(1, player.dashMaxCharges);
  const charges = Math.max(0, Math.min(maxCharges, player.dashCharges));
  if (charges >= maxCharges) {
    return { charges, maxCharges, rechargeProgress: 1 };
  }

  const fallbackCooldown =
    maxCharges > 1 ? BALANCE_LIMITS.DASH_TWO_CHARGE_COOLDOWN : BALANCE_LIMITS.DASH_BASE_COOLDOWN;
  const effectiveMax = Math.max(0.01, dashMaxCooldown ?? fallbackCooldown, player.dashCooldown);
  const rawProgress = 1 - Math.max(0, player.dashCooldown) / effectiveMax;
  return {
    charges,
    maxCharges,
    rechargeProgress: Math.max(0, Math.min(1, rawProgress))
  };
}

/**
 * Arco diegético minimalista bajo los pies del jugador:
 * - Crema sólido (#F3D7BF): dash disponible
 * - Pista salvia + llenado crema progresivo: dash recargando
 */
export function drawDiegeticDashIndicator(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  player: Pick<PlayerState, 'dashCharges' | 'dashMaxCharges' | 'dashCooldown'>,
  dashMaxCooldown?: number
): void {
  const status = computeDashIndicatorState(player, dashMaxCooldown);
  const cy = sy + DASH_ARC_OFFSET_Y;
  const totalSpan = DASH_ARC_END - DASH_ARC_START;
  const gapTotal = status.maxCharges > 1 ? DASH_ARC_GAP * (status.maxCharges - 1) : 0;
  const segSpan = (totalSpan - gapTotal) / status.maxCharges;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.8;

  for (let i = 0; i < status.maxCharges; i++) {
    // Invertimos orden para que la recarga avance de izquierda a derecha en la zona inferior
    const endAngle = DASH_ARC_END - i * (segSpan + DASH_ARC_GAP);
    const startAngle = endAngle - segSpan;

    // Pista base discreta
    ctx.strokeStyle = 'rgba(87, 112, 93, 0.38)';
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sx, cy, DASH_ARC_RADIUS, startAngle, endAngle);
    ctx.stroke();

    if (i < status.charges) {
      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(sx, cy, DASH_ARC_RADIUS, startAngle, endAngle);
      ctx.stroke();
    } else if (i === status.charges && status.rechargeProgress > 0.02) {
      const fillEnd = startAngle + segSpan * status.rechargeProgress;
      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.globalAlpha = 0.56;
      ctx.beginPath();
      ctx.arc(sx, cy, DASH_ARC_RADIUS, startAngle, fillEnd);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function computeEclipseFatigueVignetteAlpha(state: Readonly<GameState>): number {
  const p = state.player;
  if (p.heroId !== 'eclipse' || p.eclipseUnionTimer > 0) {
    return 0;
  }
  const over = p.eclipseStanceTime - BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS;
  if (over <= 0) {
    return 0;
  }
  const ramp = Math.min(1, over / FATIGUE_RAMP_SECONDS);
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsedSeconds * 2.4);
  return (FATIGUE_MIN_ALPHA + (FATIGUE_MAX_ALPHA - FATIGUE_MIN_ALPHA) * pulse) * ramp;
}

/**
 * Resplandor periférico sutil en color crema claro (#F3D7BF) cuando Aurel o Véspera
 * entra en modo cansado, para no confundirlo nunca con daño/poca vida (carmesí).
 */
export function drawEclipseFatigueVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: Readonly<GameState>
): void {
  const alpha = computeEclipseFatigueVignetteAlpha(state);
  if (alpha <= 0.005 || width <= 0 || height <= 0) {
    return;
  }
  if (typeof ctx.createLinearGradient !== 'function') {
    return;
  }

  const edge = Math.max(36, Math.min(110, Math.min(width, height) * 0.16));
  const outer = `rgba(${CREAM_RGB}, ${alpha.toFixed(3)})`;
  const clear = `rgba(${CREAM_RGB}, 0)`;

  ctx.save();

  const topGrad = ctx.createLinearGradient(0, 0, 0, edge);
  topGrad.addColorStop(0, outer);
  topGrad.addColorStop(1, clear);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, edge);

  const bottomGrad = ctx.createLinearGradient(0, height, 0, height - edge);
  bottomGrad.addColorStop(0, outer);
  bottomGrad.addColorStop(1, clear);
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, height - edge, width, edge);

  const leftGrad = ctx.createLinearGradient(0, 0, edge, 0);
  leftGrad.addColorStop(0, outer);
  leftGrad.addColorStop(1, clear);
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, edge, height);

  const rightGrad = ctx.createLinearGradient(width, 0, width - edge, 0);
  rightGrad.addColorStop(0, outer);
  rightGrad.addColorStop(1, clear);
  ctx.fillStyle = rightGrad;
  ctx.fillRect(width - edge, 0, edge, height);

  ctx.restore();
}
