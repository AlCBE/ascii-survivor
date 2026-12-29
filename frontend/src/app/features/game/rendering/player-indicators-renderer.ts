import { BALANCE_LIMITS } from '../engine/combat-balance';
import { DAWN_PALETTE, GameState, PlayerState } from '../models/game.models';

export interface DashIndicatorState {
  readonly charges: number;
  readonly maxCharges: number;
  readonly rechargeProgress: number;
}

const CREAM_R = 243;
const CREAM_G = 215;
const CREAM_B = 191;
const CREAM_RGB = `${CREAM_R}, ${CREAM_G}, ${CREAM_B}`;
const DASH_ARC_RADIUS = 19;
const DASH_ARC_OFFSET_Y = 16;
const DASH_ARC_START = Math.PI * 0.24;
const DASH_ARC_END = Math.PI * 0.76;
const DASH_ARC_GAP = 0.14;
const FATIGUE_RAMP_SECONDS = 1.0;
const FATIGUE_MIN_ALPHA = 0.13;
const FATIGUE_MAX_ALPHA = 0.22;
const VIGNETTE_TEXTURE_SIZE = 512;
const VIGNETTE_INNER_STOP = 0.36;

let cachedVignetteCanvas: HTMLCanvasElement | null = null;

/**
 * Interleaved Gradient Noise determinista en [-0.5, 0.5] para eliminar
 * banding de 8 bits en gradientes suaves de baja opacidad sin grano visible.
 */
export function interleavedGradientNoise(x: number, y: number): number {
  const frac = (0.06711056 * x + 0.00583715 * y) % 1;
  return ((52.9829189 * frac) % 1) - 0.5;
}

export function smoothstep01(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

function getDitheredVignetteTexture(): HTMLCanvasElement | null {
  if (cachedVignetteCanvas) return cachedVignetteCanvas;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = VIGNETTE_TEXTURE_SIZE;
  canvas.height = VIGNETTE_TEXTURE_SIZE;
  const vctx = canvas.getContext('2d');
  if (!vctx || typeof vctx.createImageData !== 'function') return null;

  const img = vctx.createImageData(VIGNETTE_TEXTURE_SIZE, VIGNETTE_TEXTURE_SIZE);
  const data = img.data;
  const half = (VIGNETTE_TEXTURE_SIZE - 1) * 0.5;
  const invSpan = 1 / (1 - VIGNETTE_INNER_STOP);

  for (let y = 0; y < VIGNETTE_TEXTURE_SIZE; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < VIGNETTE_TEXTURE_SIZE; x++) {
      const dx = (x - half) / half;
      const dist = Math.hypot(dx, dy);
      const s = smoothstep01((dist - VIGNETTE_INNER_STOP) * invSpan);
      const dither = interleavedGradientNoise(x, y) * 1.15;
      const a = Math.max(0, Math.min(255, Math.round(s * FATIGUE_MAX_ALPHA * 255 + dither)));
      const idx = (y * VIGNETTE_TEXTURE_SIZE + x) * 4;
      data[idx] = CREAM_R;
      data[idx + 1] = CREAM_G;
      data[idx + 2] = CREAM_B;
      data[idx + 3] = a;
    }
  }

  vctx.putImageData(img, 0, 0);
  cachedVignetteCanvas = canvas;
  return canvas;
}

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
 * Viñeta radial circular con curva smoothstep y micro-dithering IGN (cero bandas de 8 bits)
 * en color crema claro (#F3D7BF) cuando Aurel o Véspera entra en modo cansado.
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

  const cx = width * 0.5;
  const cy = height * 0.5;
  const outerR = Math.hypot(cx, cy);
  const texture = getDitheredVignetteTexture();

  if (texture) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha / FATIGUE_MAX_ALPHA));
    ctx.drawImage(texture, cx - outerR, cy - outerR, outerR * 2, outerR * 2);
    ctx.restore();
    return;
  }

  if (typeof ctx.createRadialGradient !== 'function') {
    return;
  }

  const innerR = outerR * VIGNETTE_INNER_STOP;
  const clear = `rgba(${CREAM_RGB}, 0)`;

  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, Math.max(innerR + 1, outerR));
  grad.addColorStop(0, clear);
  grad.addColorStop(0.35, `rgba(${CREAM_RGB}, ${(alpha * smoothstep01(0.35)).toFixed(3)})`);
  grad.addColorStop(0.68, `rgba(${CREAM_RGB}, ${(alpha * smoothstep01(0.68)).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${CREAM_RGB}, ${alpha.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
