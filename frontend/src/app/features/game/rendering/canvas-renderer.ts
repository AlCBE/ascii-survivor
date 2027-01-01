import { BALANCE_LIMITS } from '../engine/combat-balance';
import {
  DAWN_PALETTE,
  EnemyKind,
  EnemyState,
  GameState,
  TouchOverlayState,
  VirtualStickState
} from '../models/game.models';
import {
  computeEclipseUnionLayout,
  drawEclipseEnemyMarks,
  drawEclipseHeroSprite
} from './eclipse-sprites';
import {
  drawGothicGround,
  drawGothicNightAtmosphere
} from './gothic-ground-renderer';
import {
  drawDragonBullet,
  drawEnemyRootOverlay,
  drawFireballBullet,
  drawFireTrails,
  drawFireTrailsEmissive,
  drawFrostZoneSprite,
  drawIshamelHeroSprite,
  drawMageElementTelegraph,
  drawNewSummonsOrbitals,
  drawRootZones
} from './hero-character-renderer';
import {
  drawMobileAimIndicator
} from './mobile-aim-renderer';
import { enemyGroundVfx } from './enemy-ground-vfx';
import {
  EnemyMotionPose,
  StripMotionPose,
  drawStripEnemyAttackFx,
  resolveAtlasEnemyMotion,
  resolveStripEnemyMotion
} from './enemy-motion-renderer';
import {
  ENEMY_STRIP_SPECS,
  StripEnemyKind,
  enemyStripStore,
  isStripEnemyKind
} from './enemy-strip-store';
import {
  BOSS_STRIP_SPECS,
  BossStripKey,
  bossStripStore,
  hasBossStripSpec,
  resolveBossStripFrameIndex
} from './boss-strip-store';
import { drawCentaurFloorVfx, drawCentaurOverlayVfx } from './centaur-vfx-renderer';
import { drawHeraldFloorVfx, drawHeraldOverlayVfx } from './herald-vfx-renderer';
import { pixelSpriteStore } from './pixel-sprite-store';
import {
  drawDiegeticDashIndicator,
  drawEclipseFatigueVignette,
  interleavedGradientNoise,
  smoothstep01
} from './player-indicators-renderer';
import {
  DAWN_SPRITE_ATLAS,
  DawnSpriteFrame,
  DawnSpriteId,
  ENEMY_ANIMATION_MAP,
  WEAPON_SPRITE_MAP
} from './sprite-atlas';
import {
  computeWeaponReloadPose,
  drawWeaponReloadOverlay
} from './weapon-reload-renderer';
import {
  drawAceImpactFlareVfx,
  drawCosmicVortexVfx,
  drawDemonicRevolverAura,
  drawDivineLightningArcs,
  drawEmpoweredFlameBullet,
  drawFireHurricaneVfx,
  drawIgnitedRevolverEffects,
  drawPixelFlamePlume,
  drawVortexCollapseVfx
} from './weapon-vfx-renderer';
import {
  XP_GEM_FILL_COLOR,
  drawXpGemNightGlints,
  drawXpGems
} from './xp-gem-renderer';

export { XP_GEM_FILL_COLOR };

export interface RenderViewport {
  width: number;
  height: number;
  mouseX: number;
  mouseY: number;
  lightRadius: number;
  isTouchMode?: boolean;
  isGamepadMode?: boolean;
  touchOverlay?: TouchOverlayState;
  aimSpreadRad?: number;
  dashMaxCooldown?: number;
}

const TELEGRAPH_LINE_DASH: number[] = [5, 5];
const BOSS_TELEGRAPH_LINE_DASH: number[] = [10, 6];
const SOLID_LINE_DASH: number[] = [];

/**
 * Caché de texturas pre-renderizadas para dibujar a 60-120 FPS con drawImage/pattern
 * en lugar de recalcular gradientes radiales, paths vectoriales y cientos de celdas por frame.
 */
class DawnRenderCache {
  private haloCanvas: HTMLCanvasElement | null = null;
  private enemySprites = new Map<string, HTMLCanvasElement>();

  getHaloTexture(): HTMLCanvasElement | null {
    if (this.haloCanvas) return this.haloCanvas;
    if (typeof document === 'undefined') return null;

    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const hctx = c.getContext('2d');
    if (!hctx) return null;

    if (typeof hctx.createImageData === 'function') {
      const img = hctx.createImageData(size, size);
      const data = img.data;
      const half = (size - 1) * 0.5;
      // Mezcla smoothstep con micro-dithering IGN para borrar aros de 8 bits en el halo nocturno
      for (let y = 0; y < size; y++) {
        const dy = (y - half) / half;
        for (let x = 0; x < size; x++) {
          const dx = (x - half) / half;
          const r = Math.hypot(dx, dy);
          const s = smoothstep01((r - 0.18) / 0.8);
          const dither = interleavedGradientNoise(x, y) * 1.1;
          const idx = (y * size + x) * 4;
          if (s <= 0.12) {
            const innerT = smoothstep01((r - 0.18) / 0.14);
            const alpha = Math.max(0, Math.min(255, Math.round((0.05 * (1 - innerT) + 0.04 * innerT) * 255 + dither)));
            data[idx] = Math.round(243 * (1 - innerT) + 37 * innerT);
            data[idx + 1] = Math.round(215 * (1 - innerT) + 33 * innerT);
            data[idx + 2] = Math.round(191 * (1 - innerT) + 48 * innerT);
            data[idx + 3] = alpha;
          } else {
            const outerT = (s - 0.12) / 0.88;
            const alpha = Math.max(0, Math.min(255, Math.round((0.04 + 0.82 * outerT) * 255 + dither)));
            data[idx] = 37;
            data[idx + 1] = 33;
            data[idx + 2] = 48;
            data[idx + 3] = r >= 0.995 ? 219 : alpha;
          }
        }
      }
      hctx.putImageData(img, 0, 0);
      this.haloCanvas = c;
      return c;
    }

    const half = size / 2;
    const grad = hctx.createRadialGradient(half, half, half * 0.2, half, half, half);
    grad.addColorStop(0, 'rgba(243, 215, 191, 0.05)');
    grad.addColorStop(0.55, 'rgba(37, 33, 48, 0.28)');
    grad.addColorStop(1, 'rgba(37, 33, 48, 0.86)');

    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, size, size);
    this.haloCanvas = c;
    return c;
  }

  getEnemySprite(kind: EnemyKind, radius: number, variant: 'normal' | 'flash' | 'chill'): HTMLCanvasElement | null {
    const key = `${kind}:${radius}:${variant}`;
    const cached = this.enemySprites.get(key);
    if (cached) return cached;
    if (typeof document === 'undefined') return null;

    const pad = 14;
    const size = Math.ceil((radius + pad) * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const sctx = c.getContext('2d');
    if (!sctx) return null;

    const cx = size / 2;
    const cy = size / 2;
    const flash = variant === 'flash';
    const chilled = variant === 'chill';

    // Sombra
    sctx.fillStyle = 'rgba(37, 33, 48, 0.55)';
    sctx.beginPath();
    sctx.ellipse(cx, cy + radius * 0.82, radius * 0.82, radius * 0.32, 0, 0, Math.PI * 2);
    sctx.fill();

    sctx.translate(cx, cy);

    if (kind === 'eyebat') {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle = chilled ? DAWN_PALETTE.sage : DAWN_PALETTE.cream;
      sctx.lineWidth = 1.5;

      sctx.beginPath();
      sctx.moveTo(-6, 0);
      sctx.lineTo(-22, -7);
      sctx.lineTo(-14, 7);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();

      sctx.beginPath();
      sctx.moveTo(6, 0);
      sctx.lineTo(22, -7);
      sctx.lineTo(14, 7);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();

      sctx.fillStyle = DAWN_PALETTE.cream;
      sctx.beginPath();
      sctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      sctx.fill();
      sctx.strokeStyle = DAWN_PALETTE.void;
      sctx.stroke();
    } else if (kind === 'cultist') {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle = chilled ? DAWN_PALETTE.cream : DAWN_PALETTE.sage;
      sctx.lineWidth = 2;
      sctx.beginPath();
      sctx.moveTo(0, -radius - 3);
      sctx.lineTo(radius, radius);
      sctx.lineTo(-radius, radius);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();
    } else if (kind === 'brute' || kind === 'boss') {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle =
        kind === 'boss' ? DAWN_PALETTE.crimson : chilled ? DAWN_PALETTE.cream : DAWN_PALETTE.sage;
      sctx.lineWidth = kind === 'boss' ? 3 : 2;
      sctx.beginPath();
      sctx.arc(0, 0, radius, 0, Math.PI * 2);
      sctx.fill();
      sctx.stroke();

      sctx.fillStyle = DAWN_PALETTE.cream;
      sctx.beginPath();
      sctx.moveTo(-radius * 0.5, -radius * 0.7);
      sctx.lineTo(-radius * 0.9, -radius * 1.2);
      sctx.lineTo(-radius * 0.15, -radius * 0.9);
      sctx.closePath();
      sctx.fill();

      sctx.beginPath();
      sctx.moveTo(radius * 0.5, -radius * 0.7);
      sctx.lineTo(radius * 0.9, -radius * 1.2);
      sctx.lineTo(radius * 0.15, -radius * 0.9);
      sctx.closePath();
      sctx.fill();
    } else if (kind === 'hound') {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle = chilled ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
      sctx.lineWidth = 1.6;
      sctx.beginPath();
      sctx.moveTo(-radius, 3);
      sctx.lineTo(-radius * 0.4, -radius * 0.55);
      sctx.lineTo(radius * 0.7, -radius * 0.45);
      sctx.lineTo(radius * 1.05, 0);
      sctx.lineTo(radius * 0.5, radius * 0.55);
      sctx.lineTo(-radius * 0.85, radius * 0.55);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();
    } else if (kind === 'abyssal_leech') {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle = chilled ? DAWN_PALETTE.cream : DAWN_PALETTE.sage;
      sctx.lineWidth = 1.8;
      sctx.beginPath();
      sctx.ellipse(0, 1, radius * 0.95, radius * 0.62, 0, 0, Math.PI * 2);
      sctx.fill();
      sctx.stroke();
      sctx.fillStyle = DAWN_PALETTE.crimson;
      sctx.fillRect(-4, -radius * 0.42, 4, 4);
    } else if (kind === 'bastion') {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.slate;
      sctx.strokeStyle = chilled ? DAWN_PALETTE.cream : DAWN_PALETTE.sage;
      sctx.lineWidth = 2;
      sctx.fillRect(-radius * 0.78, -radius * 0.86, radius * 1.15, radius * 1.72);
      sctx.strokeRect(-radius * 0.78, -radius * 0.86, radius * 1.15, radius * 1.72);
      // Escudo frontal orientado a la derecha (se invierte al mirar a la izquierda)
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle = DAWN_PALETTE.cream;
      sctx.fillRect(radius * 0.3, -radius * 0.96, radius * 0.52, radius * 1.92);
      sctx.strokeRect(radius * 0.3, -radius * 0.96, radius * 0.52, radius * 1.92);
    } else {
      sctx.fillStyle = flash ? DAWN_PALETTE.cream : DAWN_PALETTE.void;
      sctx.strokeStyle = chilled ? DAWN_PALETTE.cream : DAWN_PALETTE.sage;
      sctx.lineWidth = 1.8;
      sctx.beginPath();
      sctx.arc(0, -2, radius * 0.88, Math.PI, 0);
      sctx.lineTo(radius * 0.85, radius * 0.8);
      sctx.lineTo(0, radius * 0.45);
      sctx.lineTo(-radius * 0.85, radius * 0.8);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();
    }

    this.enemySprites.set(key, c);
    return c;
  }
}

const renderCache = new DawnRenderCache();

export function renderDawnFrame(
  ctx: CanvasRenderingContext2D,
  viewport: RenderViewport,
  state: Readonly<GameState>
): void {
  const { width, height, mouseX, mouseY, lightRadius } = viewport;

  const shakeX =
    state.shakeIntensity > 0.15
      ? Math.sin(state.elapsedSeconds * 95) * state.shakeIntensity
      : 0;
  const shakeY =
    state.shakeIntensity > 0.15
      ? Math.cos(state.elapsedSeconds * 112) * state.shakeIntensity
      : 0;

  const baseCamX = state.cameraX - width / 2;
  const baseCamY = state.cameraY - height / 2;
  const camX = baseCamX + shakeX;
  const camY = baseCamY + shakeY;

  drawGothicGround(ctx, width, height, camX, camY, state.elapsedSeconds);
  drawRootZones(ctx, state, camX, camY, width, height);
  drawFireTrails(ctx, state, camX, camY, width, height);
  drawFireTrailsEmissive(ctx, state, camX, camY, width, height);
  drawFrostZones(ctx, state, camX, camY);
  drawVortices(ctx, state, camX, camY, width, height);
  drawShockwaves(ctx, state, camX, camY);
  drawHazardZones(ctx, state, camX, camY);
  if (viewport.isTouchMode && !viewport.isGamepadMode) {
    drawMobileAimIndicator(ctx, state, camX, camY, viewport.touchOverlay, viewport.aimSpreadRad);
  }
  drawXpGems(ctx, state, camX, camY, width, height);
  drawChests(ctx, state, camX, camY);
  enemyGroundVfx.syncTime(state.elapsedSeconds);
  enemyGroundVfx.observeLeechBurstZones(state.hazardZones);
  enemyGroundVfx.draw(ctx, camX, camY);
  drawEnemiesCached(ctx, state, camX, camY, width, height);
  drawSummons(ctx, state, camX, camY);
  drawHero(ctx, state, camX, camY, viewport.dashMaxCooldown);
  drawBullets(ctx, state, camX, camY, width, height);
  drawImpactFlares(ctx, state, camX, camY);
  drawParticles(ctx, state, camX, camY);

  // Halo nocturno estable (sin pulso ni sacudida al disparar para evitar mareo)
  drawNightHaloFast(
    ctx,
    width,
    height,
    state.player.x - baseCamX,
    state.player.y - baseCamY,
    lightRadius
  );

  drawGothicNightAtmosphere(ctx, state, camX, camY, width, height);
  drawEmissiveDragonBullets(ctx, state, camX, camY, width, height);
  drawXpGemNightGlints(ctx, state, camX, camY, width, height);
  drawGlowingEnemyEyesAndTelegraphs(ctx, state, camX, camY, width, height);
  drawEnemyBullets(ctx, state, camX, camY);
  drawLightningArcs(ctx, state, camX, camY, height);
  drawFloatingTexts(ctx, state, camX, camY);
  drawEclipseFatigueVignette(ctx, width, height, state);

  if (viewport.isTouchMode && !viewport.isGamepadMode) {
    drawTouchJoysticks(ctx, viewport.touchOverlay, state);
  } else if (viewport.isGamepadMode) {
    const heroScreenX = state.player.x - baseCamX;
    const heroScreenY = state.player.y - baseCamY;
    const rx = heroScreenX + Math.cos(state.player.aimAngle) * 105;
    const ry = heroScreenY + Math.sin(state.player.aimAngle) * 105;
    drawReticle(ctx, rx, ry, state);
  } else {
    drawReticle(ctx, mouseX, mouseY, state);
  }
}

function drawFrostZones(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const zones = state.frostZones;
  if (zones.length === 0) return;

  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    drawFrostZoneSprite(ctx, z, z.x - camX, z.y - camY, i);
  }
}

function drawVortices(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const vortices = state.vortices;
  if (vortices.length === 0) return;

  for (let i = 0; i < vortices.length; i++) {
    const v = vortices[i];
    const sx = v.x - camX;
    const sy = v.y - camY;
    if (sx < -160 || sx > width + 160 || sy < -160 || sy > height + 160) continue;
    drawCosmicVortexVfx(ctx, sx, sy, v, state.elapsedSeconds);
  }
}

function drawHazardZones(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const zones = state.hazardZones;
  if (zones.length === 0) return;

  ctx.save();
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const sx = z.x - camX;
    const sy = z.y - camY;
    const progress = 1 - Math.max(0, z.telegraphTimer / Math.max(0.01, z.maxTelegraph));

    if (z.kind === 'leech_burst') {
      // Zona circular EXACTA (r = 60px, igual que el hitbox real en enemy-ai-system.ts)
      const cx = Math.round(sx);
      const cy = Math.round(sy);
      const r = z.radius;
      const fillR = Math.max(8, Math.round(r * progress));

      // 1. Sombra/relleno tenue del área total para leer el rango completo desde el frame 0
      ctx.globalAlpha = 0.12 + 0.08 * progress;
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // 2. Pulso interno creciente sincronizado con el tiempo restante hasta detonar
      ctx.globalAlpha = 0.2 + 0.18 * progress;
      ctx.beginPath();
      ctx.arc(cx, cy, fillR, 0, Math.PI * 2);
      ctx.fill();

      // 3. Borde pixelado nítido (pasos discretos de 3x3 sin suavizado) sobre el radio exacto
      ctx.globalAlpha = progress > 0.72 && Math.sin(state.elapsedSeconds * 48) > 0 ? 1 : 0.94;
      const rimSteps = 44;
      for (let d = 0; d < rimSteps; d++) {
        const a = (d / rimSteps) * Math.PI * 2;
        const px = Math.round(cx + Math.cos(a) * r);
        const py = Math.round(cy + Math.sin(a) * r);
        const isCardinal = d % 11 === 0;
        ctx.fillStyle = isCardinal && progress > 0.65 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
        const sz = isCardinal ? 4 : 3;
        ctx.fillRect(px - Math.floor(sz / 2), py - Math.floor(sz / 2), sz, sz);
      }

      // 4. Anillo interior fino de carga que avanza hacia el borde (al llegar al borde estalla)
      const innerSteps = 28;
      ctx.fillStyle = progress > 0.72 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
      ctx.globalAlpha = 0.78;
      for (let d = 0; d < innerSteps; d++) {
        const a = (d / innerSteps) * Math.PI * 2;
        const px = Math.round(cx + Math.cos(a) * fillR);
        const py = Math.round(cy + Math.sin(a) * fillR);
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
      ctx.globalAlpha = 1;

      const bubbleCount = Math.floor(2 + progress * 6);
      for (let b = 0; b < bubbleCount; b++) {
        const bx = Math.round(cx + Math.sin(b * 3.7 + state.elapsedSeconds * 4.5) * 20);
        const by = Math.round(cy - ((state.elapsedSeconds * 46 + b * 11) % 24));
        ctx.fillStyle = b % 2 === 0 ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
        ctx.fillRect(bx, by, 3, 3);
      }

      const fastFlash = progress > 0.7 && Math.sin(state.elapsedSeconds * 48) > 0;
      const leechFrame = enemyStripStore.getFrame(
        'abyssal_leech',
        3,
        fastFlash ? 'flash' : 'normal'
      );
      if (leechFrame) {
        const swell = 1 + Math.pow(progress, 2) * 0.36;
        const dw = Math.round(ENEMY_STRIP_SPECS.abyssal_leech.frameW * 1.45 * swell);
        const dh = Math.round(ENEMY_STRIP_SPECS.abyssal_leech.frameH * 1.45 * swell);
        if (ctx.imageSmoothingEnabled) ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 1 - Math.max(0, (progress - 0.92) / 0.08);
        ctx.drawImage(leechFrame, Math.round(cx - dw / 2), Math.round(cy - dh + 10), dw, dh);
        ctx.globalAlpha = 1;
      } else {
        const s = Math.round(6 + progress * 8);
        ctx.fillStyle = fastFlash ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
        ctx.fillRect(cx - s, cy - Math.round(s * 0.4), s * 2, Math.round(s * 0.8));
      }
      continue;
    }

    ctx.globalAlpha = 0.22 + 0.16 * progress;
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius * Math.max(0.25, progress), 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = z.kind === 'leap' ? 2.6 : 2;
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShockwaves(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  if (state.shockwaves.length === 0) return;

  for (let i = 0; i < state.shockwaves.length; i++) {
    const sw = state.shockwaves[i];
    if (sw.kind === 'ace_impact' || sw.kind === 'vortex_collapse') {
      continue;
    }
    const sx = sw.x - camX;
    const sy = sw.y - camY;
    if (sw.kind === 'fire_hurricane') {
      drawFireHurricaneVfx(ctx, sx, sy, sw, state.elapsedSeconds);
      continue;
    }
    ctx.lineWidth = 3;
    ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife) * 0.8;
    ctx.strokeStyle = sw.color;
    ctx.beginPath();
    ctx.arc(sx, sy, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawImpactFlares(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  if (state.shockwaves.length === 0) return;

  for (let i = 0; i < state.shockwaves.length; i++) {
    const sw = state.shockwaves[i];
    if (sw.kind === 'ace_impact') {
      drawAceImpactFlareVfx(ctx, sw.x - camX, sw.y - camY, sw, state.elapsedSeconds);
    } else if (sw.kind === 'vortex_collapse') {
      drawVortexCollapseVfx(ctx, sw.x - camX, sw.y - camY, sw);
    }
  }
}

interface EnemyRenderPose extends EnemyMotionPose {
  readonly spriteId: DawnSpriteId;
}

type SpriteFrameMetrics = Pick<DawnSpriteFrame, 'w' | 'h' | 'scale' | 'anchorX' | 'anchorY'>;

const STRIP_FRAME_METRICS: Readonly<Record<StripEnemyKind, SpriteFrameMetrics>> = {
  hound: {
    w: ENEMY_STRIP_SPECS.hound.frameW,
    h: ENEMY_STRIP_SPECS.hound.frameH,
    scale: ENEMY_STRIP_SPECS.hound.scale,
    anchorX: ENEMY_STRIP_SPECS.hound.anchorX,
    anchorY: ENEMY_STRIP_SPECS.hound.anchorY
  },
  abyssal_leech: {
    w: ENEMY_STRIP_SPECS.abyssal_leech.frameW,
    h: ENEMY_STRIP_SPECS.abyssal_leech.frameH,
    scale: ENEMY_STRIP_SPECS.abyssal_leech.scale,
    anchorX: ENEMY_STRIP_SPECS.abyssal_leech.anchorX,
    anchorY: ENEMY_STRIP_SPECS.abyssal_leech.anchorY
  },
  bastion: {
    w: ENEMY_STRIP_SPECS.bastion.frameW,
    h: ENEMY_STRIP_SPECS.bastion.frameH,
    scale: ENEMY_STRIP_SPECS.bastion.scale,
    anchorX: ENEMY_STRIP_SPECS.bastion.anchorX,
    anchorY: ENEMY_STRIP_SPECS.bastion.anchorY
  },
  cultist: {
    w: ENEMY_STRIP_SPECS.cultist.frameW,
    h: ENEMY_STRIP_SPECS.cultist.frameH,
    scale: ENEMY_STRIP_SPECS.cultist.scale,
    anchorX: ENEMY_STRIP_SPECS.cultist.anchorX,
    anchorY: ENEMY_STRIP_SPECS.cultist.anchorY
  },
  brute: {
    w: ENEMY_STRIP_SPECS.brute.frameW,
    h: ENEMY_STRIP_SPECS.brute.frameH,
    scale: ENEMY_STRIP_SPECS.brute.scale,
    anchorX: ENEMY_STRIP_SPECS.brute.anchorX,
    anchorY: ENEMY_STRIP_SPECS.brute.anchorY
  }
};

const BOSS_STRIP_FRAME_METRICS: Readonly<Record<BossStripKey, SpriteFrameMetrics>> = {
  thorn_colossus: {
    w: BOSS_STRIP_SPECS.thorn_colossus.frameW,
    h: BOSS_STRIP_SPECS.thorn_colossus.frameH,
    scale: BOSS_STRIP_SPECS.thorn_colossus.scale,
    anchorX: BOSS_STRIP_SPECS.thorn_colossus.anchorX,
    anchorY: BOSS_STRIP_SPECS.thorn_colossus.anchorY
  },
  thorn_colossus_p2: {
    w: BOSS_STRIP_SPECS.thorn_colossus_p2.frameW,
    h: BOSS_STRIP_SPECS.thorn_colossus_p2.frameH,
    scale: BOSS_STRIP_SPECS.thorn_colossus_p2.scale,
    anchorX: BOSS_STRIP_SPECS.thorn_colossus_p2.anchorX,
    anchorY: BOSS_STRIP_SPECS.thorn_colossus_p2.anchorY
  },
  thorn_colossus_p3: {
    w: BOSS_STRIP_SPECS.thorn_colossus_p3.frameW,
    h: BOSS_STRIP_SPECS.thorn_colossus_p3.frameH,
    scale: BOSS_STRIP_SPECS.thorn_colossus_p3.scale,
    anchorX: BOSS_STRIP_SPECS.thorn_colossus_p3.anchorX,
    anchorY: BOSS_STRIP_SPECS.thorn_colossus_p3.anchorY
  },
  eclipse_centaur: {
    w: BOSS_STRIP_SPECS.eclipse_centaur.frameW,
    h: BOSS_STRIP_SPECS.eclipse_centaur.frameH,
    scale: BOSS_STRIP_SPECS.eclipse_centaur.scale,
    anchorX: BOSS_STRIP_SPECS.eclipse_centaur.anchorX,
    anchorY: BOSS_STRIP_SPECS.eclipse_centaur.anchorY
  },
  night_herald: {
    w: BOSS_STRIP_SPECS.night_herald.frameW,
    h: BOSS_STRIP_SPECS.night_herald.frameH,
    scale: BOSS_STRIP_SPECS.night_herald.scale,
    anchorX: BOSS_STRIP_SPECS.night_herald.anchorX,
    anchorY: BOSS_STRIP_SPECS.night_herald.anchorY
  }
};

const HERO_WALK_SEQUENCE: readonly DawnSpriteId[] = ['hero_1', 'hero_0', 'hero_2', 'hero_0'];

function drawAnchoredPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  frame: SpriteFrameMetrics,
  x: number,
  y: number,
  facingLeft: boolean,
  tiltRad = 0,
  scaleX = 1,
  scaleY = 1,
  groundPivot = false
): void {
  const drawW = frame.w * frame.scale;
  const drawH = frame.h * frame.scale;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const dx = -Math.round(drawW * frame.anchorX);
  const dy = -Math.round(drawH * frame.anchorY);

  if (ctx.imageSmoothingEnabled) {
    ctx.imageSmoothingEnabled = false;
  }

  // Camino rápido sin save/restore ni matriz cuando no requiere rotación, escala ni espejo
  if (!facingLeft && tiltRad === 0 && scaleX === 1 && scaleY === 1) {
    ctx.drawImage(sprite, rx + dx, ry + dy, drawW, drawH);
    return;
  }

  const sx = facingLeft ? -scaleX : scaleX;
  ctx.save();
  if (groundPivot && (scaleX !== 1 || scaleY !== 1)) {
    const footOffset = Math.round(drawH * (1 - frame.anchorY));
    ctx.translate(rx, ry + footOffset);
    if (tiltRad !== 0) {
      ctx.rotate(tiltRad);
    }
    ctx.scale(sx, scaleY);
    ctx.drawImage(sprite, dx, -drawH, drawW, drawH);
  } else {
    ctx.translate(rx, ry);
    if (tiltRad !== 0) {
      ctx.rotate(tiltRad);
    }
    ctx.scale(sx, scaleY);
    ctx.drawImage(sprite, dx, dy, drawW, drawH);
  }
  ctx.restore();
}

function isEnemyFacingLeft(e: EnemyState, playerX: number): boolean {
  if (e.vx < -4) return true;
  if (e.vx > 4) return false;
  return playerX < e.x;
}

function resolveStripEnemyPose(e: EnemyState, playerX: number): StripMotionPose {
  return resolveStripEnemyMotion(e, isEnemyFacingLeft(e, playerX));
}

function resolveEnemyRenderPose(e: EnemyState, playerX: number): EnemyRenderPose {
  if (e.kind === 'hound' || e.kind === 'abyssal_leech' || e.kind === 'bastion') {
    throw new Error(`Strip enemy kind ${e.kind} must use resolveStripEnemyPose`);
  }
  const anim = ENEMY_ANIMATION_MAP[e.kind];
  const facingLeft = isEnemyFacingLeft(e, playerX);
  const isBossDashing = e.isBoss && (e.vx !== 0 || e.vy !== 0);
  const isAttacking =
    e.attackAnimTimer > 0 || e.shootTelegraphTimer > 0 || e.telegraphTimer > 0 || isBossDashing;

  const strideToggle = Math.floor(e.animPhase / Math.PI) % 2 === 1;
  const spriteId: DawnSpriteId = isAttacking
    ? anim.attack
    : strideToggle
      ? anim.frame1
      : anim.frame0;

  return {
    ...resolveAtlasEnemyMotion(e, facingLeft, {
      locMode: anim.locMode,
      isBossDashing,
      isAttacking
    }),
    spriteId
  };
}

function drawEnemyAttackFx(
  ctx: CanvasRenderingContext2D,
  e: EnemyState,
  sx: number,
  sy: number,
  pose: EnemyRenderPose
): void {
  if (!pose.isAttacking) return;
  const dir = pose.facingLeft ? -1 : 1;

  if (e.kind === 'shadow' && e.attackAnimTimer > 0 && e.attackAnimTimer <= 0.19) {
    // Zarpazo pixel-art en carmesí (#F2506E) y crema (#F3D7BF) frente a las garras durante el golpe
    const gx = Math.round(sx + pose.offsetX + dir * 24);
    const gy = Math.round(sy + pose.offsetY - 2);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(gx - 2, gy - 11, 4, 7);
    ctx.fillRect(gx + dir * 2 - 2, gy - 4, 4, 8);
    ctx.fillRect(gx - 2, gy + 4, 4, 7);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(gx + dir * 2 - 1, gy - 2, 2, 5);
    return;
  }

  if (e.kind === 'eyebat' && e.shootTelegraphTimer > 0) {
    const cx = Math.round(sx + pose.offsetX);
    const cy = Math.round(sy + pose.offsetY);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(cx - 6, cy - 1, 12, 2);
    ctx.fillRect(cx - 1, cy - 6, 2, 12);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    return;
  }

  if (e.kind === 'cultist') {
    // Destello ritual y chispas orbitando el báculo
    const ox = Math.round(sx + dir * 20);
    const oy = Math.round(sy + pose.offsetY - 26);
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

function drawChests(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  if (state.chests.length === 0) return;
  const floatWave = Math.sin(state.elapsedSeconds * 4.2);
  const floatY = -5 + floatWave * 4.5;
  const shadowScale = 0.88 + floatWave * 0.12;
  const chestSprite = pixelSpriteStore.getSprite('chest', 'normal');
  const chestFrame = DAWN_SPRITE_ATLAS.chest;

  if (chestSprite) {
    for (let i = 0; i < state.chests.length; i++) {
      const c = state.chests[i];
      const sx = c.x - camX;
      const sy = c.y - camY;
      ctx.fillStyle = 'rgba(37, 33, 48, 0.58)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 18, 18 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      drawAnchoredPixelSprite(ctx, chestSprite, chestFrame, sx, sy + floatY, false);
    }
    return;
  }

  const pulse = Math.sin(state.elapsedSeconds * 6) * 2;
  for (let i = 0; i < state.chests.length; i++) {
    const c = state.chests[i];
    const sx = c.x - camX;
    const sy = c.y - camY;
    const w = 24 + pulse;
    const h = 28 + pulse;

    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(sx - w / 2, sy - h / 2, w, h);
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - w / 2, sy - h / 2, w, h);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(sx - 5, sy - 5, 10, 10);
  }
}

function resolveHeavyGroundBossPose(
  e: EnemyState,
  facingLeft: boolean
): EnemyMotionPose {
  const base = resolveAtlasEnemyMotion(e, facingLeft, {
    locMode: 'walk',
    isBossDashing: e.vx !== 0 || e.vy !== 0,
    isAttacking: e.attackAnimTimer > 0
  });
  const step = Math.abs(Math.sin(e.animPhase));
  const impact = 1 - step;
  if (e.bossLeapPhase === 'coil') {
    return {
      ...base,
      offsetY: 6,
      tiltRad: 0,
      scaleX: 1.14,
      scaleY: 0.84,
      shadowScale: 1.14,
      groundPivot: true
    };
  }
  if (e.bossLeapPhase === 'air') {
    const dur = e.bossLeapDuration ?? 0.54;
    const u = dur > 0 ? 1 - (e.bossLeapTimer ?? 0) / dur : 0;
    const rising = u < 0.5;
    const maxH = Math.max(1, e.bossLeapHeight ?? 120);
    return {
      ...base,
      offsetY: -(e.bossLeapZ ?? 0),
      tiltRad: (facingLeft ? -1 : 1) * (rising ? -0.11 : 0.14),
      scaleX: rising ? 0.9 : 0.93,
      scaleY: rising ? 1.12 : 1.09,
      shadowScale: Math.max(0.45, 1 - ((e.bossLeapZ ?? 0) / maxH) * 0.52),
      groundPivot: true
    };
  }
  if (e.telegraphTimer > 0 || e.shootTelegraphTimer > 0) {
    return {
      ...base,
      offsetY: -5,
      tiltRad: 0,
      scaleX: 0.96,
      scaleY: 1.06,
      shadowScale: 0.94,
      groundPivot: true
    };
  }
  if (e.attackAnimTimer > 0) {
    return {
      ...base,
      offsetY: 3,
      tiltRad: 0,
      scaleX: 1.1,
      scaleY: 0.9,
      shadowScale: 1.18,
      groundPivot: true
    };
  }
  return {
    ...base,
    offsetY: -Math.pow(step, 0.48) * 5.6,
    tiltRad: Math.sin(e.animPhase) * 0.065,
    scaleX: 1 + impact * 0.11,
    scaleY: 1 - impact * 0.09,
    shadowScale: 0.95 + impact * 0.14,
    groundPivot: true
  };
}

function drawEnemiesCached(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const enemies = state.enemies;
  const usePixelArt = pixelSpriteStore.isReady();
  const playerX = state.player.x;
  if (usePixelArt) {
    enemyStripStore.ensureAllLoaded();
    bossStripStore.ensureAllLoaded();
  }

  let detailedBurnFlames = 0;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const sx = e.x - camX;
    const sy = e.y - camY;
    const cull =
      e.bossArchetype === 'eclipse_centaur' || e.bossArchetype === 'night_herald'
        ? 260
        : e.isBoss
          ? 136
          : 80;
    if (sx < -cull || sx > width + cull || sy < -cull || sy > height + cull) continue;

    const variant = e.hitFlashTimer > 0 ? 'flash' : e.chillTimer > 0 ? 'chill' : 'normal';

    if (usePixelArt && e.isBoss && hasBossStripSpec(e.bossArchetype)) {
      const frameIdx = resolveBossStripFrameIndex(e);
      const resolved = bossStripStore.getBossFrameWithFallback(
        e.bossArchetype,
        e.bossPhase,
        frameIdx,
        variant
      );
      if (resolved) {
        const frame = BOSS_STRIP_FRAME_METRICS[resolved.key];
        const bossSprite = resolved.sprite;
        const isGroundBoss =
          e.bossArchetype === 'thorn_colossus' || e.bossArchetype === 'eclipse_centaur';
        const facingLeft = e.centaur ? e.centaur.facingLeft : e.herald ? e.herald.facingLeft : playerX < e.x;
        const pose = isGroundBoss
          ? resolveHeavyGroundBossPose(e, facingLeft)
          : resolveEnemyRenderPose(e, playerX);
        const drawH = frame.h * frame.scale;
        const shadowOffset = isGroundBoss ? -2 : 4;
        const shadowY = sy + drawH * (1 - frame.anchorY) + shadowOffset;

        if (e.bossArchetype === 'eclipse_centaur') {
          drawCentaurFloorVfx(ctx, e, camX, camY, state.elapsedSeconds);
        } else if (e.bossArchetype === 'night_herald') {
          drawHeraldFloorVfx(ctx, e, camX, camY, state.elapsedSeconds);
        }

        if (isGroundBoss && e.bossArchetype === 'thorn_colossus') {
          enemyGroundVfx.observeThornColossus(
            e.id,
            e.x,
            e.y + drawH * (1 - frame.anchorY) + shadowOffset,
            e.animPhase,
            e.attackAnimTimer,
            e.telegraphTimer > 0 || e.shootTelegraphTimer > 0,
            facingLeft,
            state.elapsedSeconds,
            e.bossPhase ?? 1,
            e.bossLeapPhase === 'air'
          );
        }

        if (e.herald?.hidden) {
          drawBossHpBar(ctx, e, sx, sy, drawH * frame.anchorY + 14 + e.herald.z);
          continue;
        }

        const heraldOffsetY = e.herald ? -e.herald.z : 0;
        const heraldScale = e.herald ? e.herald.scale : 1;

        ctx.fillStyle =
          e.bossLeapPhase === 'air' ? 'rgba(37, 33, 48, 0.4)' : 'rgba(37, 33, 48, 0.55)';
        ctx.beginPath();
        ctx.ellipse(
          sx,
          shadowY,
          e.radius * (isGroundBoss ? 1.15 : 0.96) * pose.shadowScale * (e.herald ? Math.max(0.42, 1 - e.herald.z / 260) : 1),
          Math.max(5, e.radius * (isGroundBoss ? 0.34 : 0.3) * pose.shadowScale * (e.herald ? Math.max(0.42, 1 - e.herald.z / 260) : 1)),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        if (e.vx !== 0 || e.vy !== 0 || e.herald?.aura) {
          const echoResolved = bossStripStore.getBossFrameWithFallback(
            e.bossArchetype,
            e.bossPhase,
            frameIdx,
            'emissive'
          );
          if (echoResolved) {
            ctx.globalAlpha = e.herald?.aura ? 0.5 : 0.42;
            drawAnchoredPixelSprite(
              ctx,
              echoResolved.sprite,
              frame,
              sx - e.dashDirX * (e.herald?.aura ? 4 : 14),
              sy + pose.offsetY + heraldOffsetY - e.dashDirY * (e.herald?.aura ? 2 : 14),
              pose.facingLeft,
              pose.tiltRad,
              pose.scaleX * heraldScale,
              pose.scaleY * heraldScale,
              pose.groundPivot
            );
            ctx.globalAlpha = 1;
          }
        }

        drawAnchoredPixelSprite(
          ctx,
          bossSprite,
          frame,
          sx + pose.offsetX,
          sy + pose.offsetY + heraldOffsetY,
          pose.facingLeft,
          pose.tiltRad,
          pose.scaleX * heraldScale,
          pose.scaleY * heraldScale,
          pose.groundPivot
        );
        if (e.bossArchetype === 'eclipse_centaur') {
          drawCentaurOverlayVfx(ctx, e, camX, camY);
        } else if (e.bossArchetype === 'night_herald') {
          drawHeraldOverlayVfx(ctx, e, camX, camY);
        }
        drawEnemyRootOverlay(ctx, e, sx, sy);
        drawEclipseEnemyMarks(ctx, sx, sy, e.radius, e.angelMarkTimer, e.demonMarkTimer, state.elapsedSeconds);
        drawBossHpBar(ctx, e, sx, sy, drawH * frame.anchorY + 14 + (e.bossLeapZ ?? 0));
        continue;
      }
    }

    if (usePixelArt && isStripEnemyKind(e.kind)) {
      const pose = resolveStripEnemyPose(e, playerX);
      const sprite = enemyStripStore.getFrame(e.kind, pose.frameIndex, variant);
      if (sprite) {
        const frame = STRIP_FRAME_METRICS[e.kind];
        const drawH = frame.h * frame.scale;
        const shadowOffset =
          e.kind === 'bastion' || e.kind === 'brute' ? -3 : e.kind === 'hound' ? -2 : -1;
        const shadowY = sy + drawH * (1 - frame.anchorY) + shadowOffset;
        enemyGroundVfx.observeEnemy(
          e.id,
          e.kind,
          e.x,
          e.y + drawH * (1 - frame.anchorY) + shadowOffset,
          e.animPhase,
          e.attackAnimTimer,
          pose.facingLeft,
          state.elapsedSeconds
        );

        ctx.fillStyle = 'rgba(37, 33, 48, 0.55)';
        ctx.beginPath();
        ctx.ellipse(
          sx,
          shadowY,
          e.radius * 0.92 * pose.shadowScale,
          Math.max(4, e.radius * 0.3 * pose.shadowScale),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        drawAnchoredPixelSprite(
          ctx,
          sprite,
          frame,
          sx + pose.offsetX,
          sy + pose.offsetY,
          pose.facingLeft,
          pose.tiltRad,
          pose.scaleX,
          pose.scaleY,
          pose.groundPivot
        );
        drawStripEnemyAttackFx(ctx, e.kind, e, sx, sy, pose);
        drawEnemyRootOverlay(ctx, e, sx, sy);
        drawEclipseEnemyMarks(ctx, sx, sy, e.radius, e.angelMarkTimer, e.demonMarkTimer, state.elapsedSeconds);
        continue;
      }
    } else if (usePixelArt) {
      const pose = resolveEnemyRenderPose(e, playerX);
      const sprite = pixelSpriteStore.getSprite(pose.spriteId, variant);
      if (sprite) {
        const frame = DAWN_SPRITE_ATLAS[pose.spriteId];
        const drawH = frame.h * frame.scale;
        const shadowY =
          sy + drawH * (1 - frame.anchorY) + (e.kind === 'eyebat' ? 12 : e.isBoss ? 10 : -2);

        ctx.fillStyle = 'rgba(37, 33, 48, 0.55)';
        ctx.beginPath();
        ctx.ellipse(
          sx,
          shadowY,
          e.radius * 0.9 * pose.shadowScale,
          Math.max(4, e.radius * 0.3 * pose.shadowScale),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Estela carmesí durante la embestida del Jefe
        if (e.isBoss && (e.vx !== 0 || e.vy !== 0)) {
          const echo = pixelSpriteStore.getSprite(pose.spriteId, 'emissive');
          if (echo) {
            ctx.globalAlpha = 0.42;
            drawAnchoredPixelSprite(
              ctx,
              echo,
              frame,
              sx - e.dashDirX * 14,
              sy + pose.offsetY - e.dashDirY * 14,
              pose.facingLeft,
              pose.tiltRad,
              pose.scaleX,
              pose.scaleY,
              pose.groundPivot
            );
            ctx.globalAlpha = 1;
          }
        }

        drawAnchoredPixelSprite(
          ctx,
          sprite,
          frame,
          sx + pose.offsetX,
          sy + pose.offsetY,
          pose.facingLeft,
          pose.tiltRad,
          pose.scaleX,
          pose.scaleY,
          pose.groundPivot
        );
        drawEnemyAttackFx(ctx, e, sx, sy, pose);
        drawEnemyRootOverlay(ctx, e, sx, sy);
        drawEclipseEnemyMarks(ctx, sx, sy, e.radius, e.angelMarkTimer, e.demonMarkTimer, state.elapsedSeconds);

        if (e.isBoss) {
          drawBossHpBar(ctx, e, sx, sy, drawH * frame.anchorY + 18);
        }
        continue;
      }
    }

    const bob = Math.sin(e.animPhase) * (e.kind === 'eyebat' || e.isBoss ? 3.5 : 2.0);
    const sprite = renderCache.getEnemySprite(e.kind, e.radius, variant);
    if (sprite) {
      ctx.drawImage(sprite, sx - sprite.width / 2, sy + bob - sprite.height / 2);
    }
    drawEnemyRootOverlay(ctx, e, sx, sy);
    drawEclipseEnemyMarks(ctx, sx, sy, e.radius, e.angelMarkTimer, e.demonMarkTimer, state.elapsedSeconds);

    if (e.isBoss) {
      drawBossHpBar(ctx, e, sx, sy, e.radius + 22);
    }
  }
}

function drawBossHpBar(
  ctx: CanvasRenderingContext2D,
  boss: EnemyState,
  sx: number,
  sy: number,
  topOffset: number
): void {
  const barW = 78;
  const ratio = Math.max(0, boss.hp / boss.maxHp);
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fillRect(sx - barW / 2 - 2, sy - topOffset, barW + 4, 8);
  ctx.fillStyle = DAWN_PALETTE.crimson;
  ctx.fillRect(sx - barW / 2, sy - topOffset + 2, barW * ratio, 4);
}

function drawSummons(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const p = state.player;
  const px = p.x - camX;
  const py = p.y - camY;

  // Espíritu Nocturno (T1 Invocaciones — flotación suave y cola ondeante)
  if ((p.upgrades.ghost_summon ?? 0) > 0) {
    const gx = px + Math.cos(p.ghostAngle) * 52;
    const gy = py + Math.sin(p.ghostAngle) * 52;
    const ghostFrameId: DawnSpriteId =
      Math.floor(state.elapsedSeconds * 5) % 2 === 1 ? 'ghost_summon_1' : 'ghost_summon';
    const ghostSprite = pixelSpriteStore.getSprite(ghostFrameId, 'normal');

    if (ghostSprite) {
      const floatWave = Math.sin(state.elapsedSeconds * 4.8);
      const floatBob = -5 + floatWave * 4.5;
      const shScale = 0.85 + floatWave * 0.14;
      ctx.fillStyle = 'rgba(37, 33, 48, 0.45)';
      ctx.beginPath();
      ctx.ellipse(gx, gy + 18, 9 * shScale, 3.2 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      drawAnchoredPixelSprite(
        ctx,
        ghostSprite,
        DAWN_SPRITE_ATLAS[ghostFrameId],
        gx,
        gy + floatBob,
        Math.sin(p.ghostAngle) > 0
      );
    } else {
      ctx.fillStyle = DAWN_PALETTE.sage;
      ctx.beginPath();
      ctx.arc(gx, gy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.beginPath();
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Guadañas Orbitales (T2a Invocaciones)
  if ((p.upgrades.orbital_scythes ?? 0) > 0) {
    for (let i = 0; i < 2; i++) {
      const a = p.scytheAngle + i * Math.PI;
      const sx = px + Math.cos(a) * 68;
      const sy = py + Math.sin(a) * 68;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 12, -Math.PI * 0.65, Math.PI * 0.35);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Lente Mágico (T2b Invocaciones)
  if ((p.upgrades.magic_lens ?? 0) > 0) {
    const lx = px + Math.cos(p.lensAngle) * 82;
    const ly = py + Math.sin(p.lensAngle) * 82;
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(lx, ly, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = DAWN_PALETTE.sage;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(lx, ly, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawEquippedWeapon(
  ctx: CanvasRenderingContext2D,
  p: Readonly<GameState['player']>,
  weaponSprite: HTMLCanvasElement,
  weaponSpriteId: DawnSpriteId,
  wx: number,
  wy: number,
  aimAngle: number,
  facingLeft: boolean
): void {
  const wFrame = DAWN_SPRITE_ATLAS[weaponSpriteId];
  const drawW = wFrame.w * wFrame.scale;
  const drawH = wFrame.h * wFrame.scale;
  const gripOffsetX = -Math.round(drawW * wFrame.anchorX);
  const gripOffsetY = -Math.round(drawH * wFrame.anchorY);
  const reloadProgress = p.isReloading
    ? 1 - Math.max(0, p.reloadTimer / Math.max(0.01, p.reloadDuration))
    : 0;
  const reloadPose = p.isReloading
    ? computeWeaponReloadPose(p.weaponId, reloadProgress)
    : null;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(wx), Math.round(wy));
  ctx.rotate(aimAngle);
  if (facingLeft) {
    ctx.scale(1, -1);
  }
  if (reloadPose) {
    ctx.translate(Math.round(reloadPose.offsetX), Math.round(reloadPose.offsetY));
    ctx.rotate(reloadPose.angleDeltaRad);
  }
  const handX = 8 - p.recoil;
  const drawOriginX = Math.round(handX + gripOffsetX);
  ctx.drawImage(weaponSprite, drawOriginX, gripOffsetY, drawW, drawH);

  if (p.isReloading) {
    drawWeaponReloadOverlay(
      ctx,
      p.weaponId,
      reloadProgress,
      drawOriginX,
      gripOffsetY,
      drawW,
      drawH
    );
  } else if (p.muzzleFlashTimer > 0) {
    const mx = Math.round(drawOriginX + drawW * (wFrame.muzzleX ?? 0.96));
    const my = Math.round(gripOffsetY + drawH * (wFrame.muzzleY ?? 0.35));
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(mx - 4, my - 5, 10, 10);
    ctx.fillRect(mx + 4, my - 2, 4, 4);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(mx - 2, my - 2, 5, 5);
  }
  ctx.restore();
}

function drawHero(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  dashMaxCooldown?: number
): void {
  const p = state.player;
  const sx = p.x - camX;
  const sy = p.y - camY;
  const isMoving = Math.abs(p.vx) > 8 || Math.abs(p.vy) > 8;
  const isEclipse = p.heroId === 'eclipse';
  const bob = isMoving
    ? isEclipse
      ? 0
      : -Math.abs(Math.sin(p.walkPhase)) * 3.4
    : Math.sin(state.elapsedSeconds * 3.2) * 0.9;
  const heroTilt = isMoving ? (p.vx > 8 ? 0.05 : p.vx < -8 ? -0.05 : Math.sin(p.walkPhase) * 0.04) : 0;
  const blink = p.invulnerableTimer > 0 && Math.floor(p.invulnerableTimer * 16) % 2 === 0;
  const facingLeft = Math.cos(p.aimAngle) < 0;

  const walkBeat = Math.floor(Math.abs(p.walkPhase) / 1.55) % HERO_WALK_SEQUENCE.length;
  const heroSpriteId: DawnSpriteId = isMoving ? HERO_WALK_SEQUENCE[walkBeat] : 'hero_0';
  const isIshamel = p.heroId === 'ishamel';
  const heroSprite =
    isIshamel || isEclipse
      ? null
      : pixelSpriteStore.getSprite(heroSpriteId, blink ? 'flash' : 'normal');
  const weaponSpriteId = WEAPON_SPRITE_MAP[p.weaponId];
  const weaponSprite = pixelSpriteStore.getSprite(weaponSpriteId, 'normal');

  drawDemonicRevolverAura(ctx, sx, sy + bob, p.aimAngle, p, state.elapsedSeconds);
  drawMageElementTelegraph(ctx, sx, sy + bob, state);
  drawNewSummonsOrbitals(ctx, state, camX, camY);
  drawDiegeticDashIndicator(ctx, sx, sy, p, dashMaxCooldown);

  // Estela breve y anillo de i-frames durante el Dash estilo Hades (paleta oficial)
  if (p.dashIframesTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = DAWN_PALETTE.slate;
    ctx.fillRect(Math.round(sx - p.dashDirX * 18) - 8, Math.round(sy - p.dashDirY * 18) - 10, 16, 20);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (!(isEclipse && p.eclipseUnionTimer > 0)) {
    ctx.fillStyle = 'rgba(37, 33, 48, 0.65)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + (heroSprite || isIshamel || isEclipse ? 20 : 15), heroSprite || isIshamel || isEclipse ? 16 : 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Polvo discreto en los talones al caminar
  if ((heroSprite || isIshamel || isEclipse) && isMoving && Math.abs(Math.sin(p.walkPhase)) < 0.34) {
    const dustDir = p.vx > 8 ? -1 : p.vx < -8 ? 1 : facingLeft ? 1 : -1;
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.fillRect(Math.round(sx + dustDir * 10), Math.round(sy + 18), 4, 2);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(Math.round(sx + dustDir * 14), Math.round(sy + 17), 2, 2);
  }

  if (p.holyShieldReady) {
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(sx, sy, heroSprite ? 29 : 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const hideWeaponForEclipseIntro =
    isEclipse &&
    p.eclipseIntroTimer > 0 &&
    BALANCE_LIMITS.ECLIPSE_INTRO_SECONDS - p.eclipseIntroTimer <
      BALANCE_LIMITS.ECLIPSE_INTRO_SHRINK_END;

  if (heroSprite || isIshamel || isEclipse) {
    if (isEclipse) {
      drawEclipseHeroSprite(
        ctx,
        p,
        sx,
        sy + bob,
        walkBeat,
        isMoving,
        facingLeft,
        heroTilt,
        blink,
        state.elapsedSeconds
      );
    } else if (isIshamel) {
      drawIshamelHeroSprite(ctx, sx, sy + bob, walkBeat, isMoving, facingLeft, heroTilt, blink);
    } else if (heroSprite) {
      drawAnchoredPixelSprite(
        ctx,
        heroSprite,
        DAWN_SPRITE_ATLAS[heroSpriteId],
        sx,
        sy + bob,
        facingLeft,
        heroTilt
      );
    }

    if (weaponSprite && !hideWeaponForEclipseIntro) {
      if (isEclipse && p.eclipseUnionTimer > 0) {
        const layout = computeEclipseUnionLayout(p.aimAngle, sx, sy + bob);
        drawEquippedWeapon(
          ctx,
          p,
          weaponSprite,
          weaponSpriteId,
          layout.partnerX,
          layout.partnerY + 4,
          layout.partnerAimAngle,
          layout.partnerFacingLeft
        );
        drawEquippedWeapon(
          ctx,
          p,
          weaponSprite,
          weaponSpriteId,
          layout.activeX,
          layout.activeY + 4,
          p.aimAngle,
          layout.activeFacingLeft
        );
      } else {
        drawEquippedWeapon(
          ctx,
          p,
          weaponSprite,
          weaponSpriteId,
          sx,
          sy + bob + 4,
          p.aimAngle,
          facingLeft
        );
      }
    }
  } else {
    ctx.save();
    ctx.translate(sx, sy + bob);

    // Capa
    ctx.fillStyle = blink ? DAWN_PALETTE.crimson : DAWN_PALETTE.void;
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(13, 13);
    ctx.lineTo(-13, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cabeza y sombrero
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.beginPath();
    ctx.arc(0, -7, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(12, -10);
    ctx.lineTo(facingLeft ? 4 : -4, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const eyeX = facingLeft ? -2.5 : 2.5;
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(eyeX - 2, -8, 2.5, 3);
    ctx.fillRect(eyeX + 2, -8, 2.5, 3);

    // Arma 360° con retroceso
    ctx.rotate(p.aimAngle);
    const rx = 10 - p.recoil;
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.strokeStyle = DAWN_PALETTE.void;
    ctx.lineWidth = 1.6;
    ctx.fillRect(rx, -3, 16, 6);
    ctx.strokeRect(rx, -3, 16, 6);

    if (p.muzzleFlashTimer > 0) {
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.beginPath();
      ctx.arc(rx + 18, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.beginPath();
      ctx.arc(rx + 18, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawIgnitedRevolverEffects(ctx, sx, sy + bob, p.aimAngle, p.recoil, p, state.elapsedSeconds);

  if (p.isReloading) {
    const w = 38;
    const progress = 1 - Math.max(0, p.reloadTimer / Math.max(0.01, p.reloadDuration));
    const barY = heroSprite ? sy + 27 : sy + 22;
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(sx - w / 2 - 1, barY, w + 2, 7);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(sx - w / 2, barY + 1, w * progress, 5);
  }
}

function drawBullets(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const bullets = state.bullets;
  if (bullets.length === 0) return;

  // Batcheo por color: 2 contornos #252130 para separar balas del fuego/luz + 3 trazos de color + 2 pasadas de núcleos
  ctx.lineCap = 'round';
  strokeBulletCasingBatch(ctx, bullets, camX, camY, width, height, false);
  strokeBulletCasingBatch(ctx, bullets, camX, camY, width, height, true);
  strokeBulletBatch(ctx, bullets, camX, camY, width, height, 'cream');
  strokeBulletBatch(ctx, bullets, camX, camY, width, height, 'sage');
  strokeBulletBatch(ctx, bullets, camX, camY, width, height, 'crimson');

  ctx.fillStyle = DAWN_PALETTE.void;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (b.isFireball || b.isEmpowered || b.isDragon) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;
    const outer = b.radius * 1.4 + 4;
    ctx.fillRect(sx - outer * 0.5, sy - outer * 0.5, outer, outer);
  }

  ctx.fillStyle = DAWN_PALETTE.cream;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (b.isFireball || b.isEmpowered || b.isDragon) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;
    const d = b.radius * 1.4;
    ctx.fillRect(sx - d * 0.5, sy - d * 0.5, d, d);
  }

  // Bolas de fuego pixel-art (Mago Errante y mejoras isFireball; As bajo la Manga intacto)
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (!b.isFireball || b.isEmpowered || b.isDragon) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;
    drawFireballBullet(ctx, b, camX, camY, state.elapsedSeconds);
  }

  // Balas demoníacas "As bajo la Manga" (cometas en fuego rojo pixel-art)
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (!b.isEmpowered) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;
    drawEmpoweredFlameBullet(ctx, b, camX, camY, state.elapsedSeconds);
  }
}

/** Balas-dragón de Ishamel dibujadas sobre el velo nocturno (siempre debajo de orbes enemigos). */
function drawEmissiveDragonBullets(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const bullets = state.bullets;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (!b.isDragon || b.isEmpowered) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -48 || sx > width + 48 || sy < -48 || sy > height + 48) continue;
    drawDragonBullet(ctx, b, camX, camY, state.elapsedSeconds);
  }
}

function strokeBulletCasingBatch(
  ctx: CanvasRenderingContext2D,
  bullets: readonly GameState['bullets'][number][],
  camX: number,
  camY: number,
  width: number,
  height: number,
  isFireballGroup: boolean
): void {
  let hasAny = false;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (b.isEmpowered || b.isDragon) continue;
    if (Boolean(b.isFireball) !== isFireballGroup) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;
    if (!hasAny) {
      hasAny = true;
      ctx.strokeStyle = DAWN_PALETTE.void;
      ctx.lineWidth = isFireballGroup ? 13 : 8.5;
      ctx.beginPath();
    }
    ctx.moveTo(b.prevX - camX, b.prevY - camY);
    ctx.lineTo(sx, sy);
  }
  if (hasAny) {
    ctx.stroke();
  }
}

function strokeBulletBatch(
  ctx: CanvasRenderingContext2D,
  bullets: readonly GameState['bullets'][number][],
  camX: number,
  camY: number,
  width: number,
  height: number,
  group: 'cream' | 'sage' | 'crimson'
): void {
  let hasAny = false;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (b.isEmpowered || b.isDragon) continue;
    const bGroup = b.isFireball ? 'crimson' : b.fromGhost || b.isFrostShard ? 'sage' : 'cream';
    if (bGroup !== group) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;
    if (!hasAny) {
      hasAny = true;
      ctx.strokeStyle = DAWN_PALETTE[group];
      ctx.lineWidth = group === 'crimson' ? 9.5 : 5;
      ctx.beginPath();
    }
    ctx.moveTo(b.prevX - camX, b.prevY - camY);
    ctx.lineTo(sx, sy);
  }
  if (hasAny) {
    ctx.stroke();
  }
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const arr = state.particles;
  let lastColor = '';
  for (let i = 0; i < arr.length; i++) {
    const pt = arr[i];
    if (pt.color !== lastColor) {
      lastColor = pt.color;
      ctx.fillStyle = lastColor;
    }
    ctx.fillRect(pt.x - camX - pt.size / 2, pt.y - camY - pt.size / 2, pt.size, pt.size);
  }
}

function drawNightHaloFast(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  heroX: number,
  heroY: number,
  lightRadius: number
): void {
  const halo = renderCache.getHaloTexture();
  const radius = lightRadius * 1.55;
  const left = heroX - radius;
  const top = heroY - radius;
  const diameter = radius * 2;

  // Rellenar bordes oscuros fuera del halo en 4 rectángulos rápidos + 1 blit del halo pre-renderizado
  ctx.fillStyle = 'rgba(37, 33, 48, 0.86)';
  if (top > 0) ctx.fillRect(0, 0, width, top);
  if (top + diameter < height) ctx.fillRect(0, top + diameter, width, height - (top + diameter));
  if (left > 0) ctx.fillRect(0, Math.max(0, top), left, Math.min(height, diameter));
  if (left + diameter < width) {
    ctx.fillRect(left + diameter, Math.max(0, top), width - (left + diameter), Math.min(height, diameter));
  }

  if (halo) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(halo, left, top, diameter, diameter);
    ctx.restore();
  }
}

function drawGlowingEnemyEyesAndTelegraphs(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const enemies = state.enemies;
  const usePixelArt = pixelSpriteStore.isReady();
  const playerX = state.player.x;
  ctx.fillStyle = DAWN_PALETTE.crimson;

  // Sello carmesí brillante de los Cofres de Jefe visible incluso en la oscuridad
  if (usePixelArt && state.chests.length > 0) {
    const chestEmissive = pixelSpriteStore.getSprite('chest', 'emissive');
    if (chestEmissive) {
      const floatY = -5 + Math.sin(state.elapsedSeconds * 4.2) * 4.5;
      for (let i = 0; i < state.chests.length; i++) {
        const c = state.chests[i];
        drawAnchoredPixelSprite(ctx, chestEmissive, DAWN_SPRITE_ATLAS.chest, c.x - camX, c.y - camY + floatY, false);
      }
    }
  }

  let detailedBurnFlames = 0;

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const sx = e.x - camX;
    const sy = e.y - camY;
    const cull =
      e.bossArchetype === 'eclipse_centaur' || e.bossArchetype === 'night_herald'
        ? 260
        : e.isBoss
          ? 136
          : 80;
    if (sx < -cull || sx > width + cull || sy < -cull || sy > height + cull) continue;

    if (usePixelArt && e.isBoss && hasBossStripSpec(e.bossArchetype)) {
      const frameIdx = resolveBossStripFrameIndex(e);
      const resolved = bossStripStore.getBossFrameWithFallback(
        e.bossArchetype,
        e.bossPhase,
        frameIdx,
        'emissive'
      );
      if (resolved) {
        const frame = BOSS_STRIP_FRAME_METRICS[resolved.key];
        const pose =
          e.bossArchetype === 'thorn_colossus' || e.bossArchetype === 'eclipse_centaur'
            ? resolveHeavyGroundBossPose(e, e.centaur ? e.centaur.facingLeft : playerX < e.x)
            : resolveEnemyRenderPose(e, playerX);
        if (!e.herald?.hidden) {
          drawAnchoredPixelSprite(
            ctx,
            resolved.sprite,
            frame,
            sx + pose.offsetX,
            sy + pose.offsetY - (e.herald?.z ?? 0),
            e.herald ? e.herald.facingLeft : pose.facingLeft,
            pose.tiltRad,
            pose.scaleX * (e.herald?.scale ?? 1),
            pose.scaleY * (e.herald?.scale ?? 1),
            pose.groundPivot
          );
        }
        if (e.bossArchetype === 'eclipse_centaur') {
          drawCentaurOverlayVfx(ctx, e, camX, camY);
        } else if (e.bossArchetype === 'night_herald') {
          drawHeraldOverlayVfx(ctx, e, camX, camY);
        }
        continue;
      }
    }

    if (usePixelArt && isStripEnemyKind(e.kind)) {
      const pose = resolveStripEnemyPose(e, playerX);
      const emissive = enemyStripStore.getFrame(e.kind, pose.frameIndex, 'emissive');
      if (emissive) {
        drawAnchoredPixelSprite(
          ctx,
          emissive,
          STRIP_FRAME_METRICS[e.kind],
          sx + pose.offsetX,
          sy + pose.offsetY,
          pose.facingLeft,
          pose.tiltRad,
          pose.scaleX,
          pose.scaleY,
          pose.groundPivot
        );
      }
    } else if (usePixelArt) {
      const pose = resolveEnemyRenderPose(e, playerX);
      const emissive = pixelSpriteStore.getSprite(pose.spriteId, 'emissive');
      if (emissive) {
        drawAnchoredPixelSprite(
          ctx,
          emissive,
          DAWN_SPRITE_ATLAS[pose.spriteId],
          sx + pose.offsetX,
          sy + pose.offsetY,
          pose.facingLeft,
          pose.tiltRad,
          pose.scaleX,
          pose.scaleY,
          pose.groundPivot
        );
      }
    } else {
      const bob = Math.sin(e.animPhase) * (e.kind === 'eyebat' || e.isBoss ? 3.5 : 2.0);
      if (e.kind === 'eyebat') {
        ctx.fillRect(sx - 3.5, sy + bob - 3.5, 7, 7);
      } else if (e.kind === 'hound') {
        ctx.fillRect(sx + 4, sy + bob - 2, 3, 3);
      } else if (e.kind === 'abyssal_leech') {
        ctx.fillRect(sx - 2, sy + bob - 4, 4, 4);
      } else if (e.kind === 'bastion') {
        ctx.fillRect(sx - 7, sy + bob - 5, 4, 4);
        ctx.fillRect(sx + 3, sy + bob - 5, 4, 4);
      } else {
        const eyeOffset = e.isBoss ? 8 : 4;
        const eyeSize = e.isBoss ? 6 : 4;
        ctx.fillRect(sx - eyeOffset - eyeSize / 2, sy + bob - 5, eyeSize, eyeSize);
        ctx.fillRect(sx + eyeOffset - eyeSize / 2, sy + bob - 5, eyeSize, eyeSize);
      }
    }

    if (e.burnTimer > 0) {
      if (detailedBurnFlames < 16) {
        detailedBurnFlames += 1;
        drawPixelFlamePlume(
          ctx,
          sx,
          sy - e.radius - 4,
          6 + Math.sin(state.elapsedSeconds * 15 + e.id) * 1.2,
          state.elapsedSeconds * 14 + e.id
        );
      } else {
        const flick = (Math.floor(state.elapsedSeconds * 14 + e.id) % 2) * 2;
        ctx.fillStyle = DAWN_PALETTE.crimson;
        ctx.fillRect(sx - 3, sy - e.radius - 10 - flick, 6, 5);
        ctx.fillStyle = DAWN_PALETTE.cream;
        ctx.fillRect(sx - 1.5, sy - e.radius - 8 - flick, 3, 2);
      }
      ctx.fillStyle = DAWN_PALETTE.crimson;
    }

    if (e.shootTelegraphTimer > 0) {
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.setLineDash(TELEGRAPH_LINE_DASH);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + e.telegraphAimX * 85, sy + e.telegraphAimY * 85);
      ctx.stroke();
      ctx.setLineDash(SOLID_LINE_DASH);

      ctx.beginPath();
      ctx.arc(sx, sy, e.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (e.isBoss && e.telegraphTimer > 0) {
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 4;
      ctx.setLineDash(BOSS_TELEGRAPH_LINE_DASH);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + e.dashDirX * 260, sy + e.dashDirY * 260);
      ctx.stroke();
      ctx.setLineDash(SOLID_LINE_DASH);
    }
  }
}

function drawEnemyBullets(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const list = state.enemyBullets;
  ctx.globalAlpha = 1;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const sx = b.x - camX;
    const sy = b.y - camY;
    // Borde oscuro #252130 para que los orbes enemigos nunca se confundan con el fuego del suelo
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.beginPath();
    ctx.arc(sx, sy, b.radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.beginPath();
    ctx.arc(sx, sy, b.radius + 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
}

function drawLightningArcs(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  viewportHeight: number
): void {
  drawDivineLightningArcs(
    ctx,
    state.lightningArcs,
    camX,
    camY,
    viewportHeight,
    state.elapsedSeconds
  );
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const list = state.floatingTexts;
  if (list.length === 0) return;

  ctx.font = '700 13px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  let lastColor = '';

  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.color !== lastColor) {
      lastColor = t.color;
      ctx.fillStyle = lastColor;
    }
    ctx.fillText(t.text, t.x - camX, t.y - camY);
  }
}

function drawReticle(
  ctx: CanvasRenderingContext2D,
  mouseX: number,
  mouseY: number,
  state: Readonly<GameState>
): void {
  if (state.phase !== 'playing') return;

  const p = state.player;
  if (p.isReloading) {
    const progress = 1 - Math.max(0, p.reloadTimer / Math.max(0.01, p.reloadDuration));
    ctx.strokeStyle = DAWN_PALETTE.slate;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, 12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.beginPath();
    ctx.arc(mouseX, mouseY, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    return;
  }

  ctx.strokeStyle = DAWN_PALETTE.crimson;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mouseX, mouseY, 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = DAWN_PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(mouseX - 14, mouseY);
  ctx.lineTo(mouseX - 5, mouseY);
  ctx.moveTo(mouseX + 5, mouseY);
  ctx.lineTo(mouseX + 14, mouseY);
  ctx.moveTo(mouseX, mouseY - 14);
  ctx.lineTo(mouseX, mouseY - 5);
  ctx.moveTo(mouseX, mouseY + 5);
  ctx.lineTo(mouseX, mouseY + 14);
  ctx.stroke();
}

function drawTouchJoysticks(
  ctx: CanvasRenderingContext2D,
  overlay: TouchOverlayState | undefined,
  state: Readonly<GameState>
): void {
  if (!overlay || state.phase !== 'playing') return;

  drawSingleVirtualStick(ctx, overlay.moveStick, DAWN_PALETTE.cream, overlay.alwaysVisible, 'move');
  drawSingleVirtualStick(ctx, overlay.aimStick, DAWN_PALETTE.crimson, overlay.alwaysVisible, 'aim');
}

function drawSingleVirtualStick(
  ctx: CanvasRenderingContext2D,
  stick: VirtualStickState,
  accentColor: string,
  alwaysVisible: boolean,
  kind: 'move' | 'aim'
): void {
  if (!stick.active && !alwaysVisible) return;

  const isIdleFixed = !stick.active && alwaysVisible;

  ctx.save();
  // Aro exterior translúcido (muy discreto en reposo para no estorbar la visibilidad)
  ctx.globalAlpha = isIdleFixed ? 0.2 : 0.34;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(stick.originX, stick.originY, stick.maxRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = isIdleFixed ? 0.08 : 0.16;
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fill();

  // Botón interno
  ctx.globalAlpha = isIdleFixed ? 0.26 : 0.56;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(stick.currentX, stick.currentY, 17, 0, Math.PI * 2);
  ctx.fill();

  // Símbolo mínimo de orientación en reposo (cruz mover / punto mira)
  if (isIdleFixed) {
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = DAWN_PALETTE.void;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (kind === 'move') {
      ctx.moveTo(stick.originX - 6, stick.originY);
      ctx.lineTo(stick.originX + 6, stick.originY);
      ctx.moveTo(stick.originX, stick.originY - 6);
      ctx.lineTo(stick.originX, stick.originY + 6);
    } else {
      ctx.arc(stick.originX, stick.originY, 4.5, 0, Math.PI * 2);
    }
    ctx.stroke();
  }
  ctx.restore();
}
