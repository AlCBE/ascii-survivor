import {
  DAWN_PALETTE,
  EnemyKind,
  EnemyState,
  GameState,
  TouchOverlayState,
  VirtualStickState
} from '../models/game.models';
import { pixelSpriteStore } from './pixel-sprite-store';
import {
  DAWN_SPRITE_ATLAS,
  DawnSpriteFrame,
  DawnSpriteId,
  ENEMY_SPRITE_MAP,
  WEAPON_SPRITE_MAP
} from './sprite-atlas';

export interface RenderViewport {
  width: number;
  height: number;
  mouseX: number;
  mouseY: number;
  lightRadius: number;
  isTouchMode?: boolean;
  touchOverlay?: TouchOverlayState;
}

const FLOOR_TILE_SIZE = 288;
const CELL_SIZE = 72;
const TELEGRAPH_LINE_DASH: number[] = [5, 5];
const BOSS_TELEGRAPH_LINE_DASH: number[] = [10, 6];
const SOLID_LINE_DASH: number[] = [];
export const XP_GEM_FILL_COLOR = DAWN_PALETTE.cream;

/**
 * Caché de texturas pre-renderizadas para dibujar a 60-120 FPS con drawImage/pattern
 * en lugar de recalcular gradientes radiales, paths vectoriales y cientos de celdas por frame.
 */
class DawnRenderCache {
  private floorCanvas: HTMLCanvasElement | null = null;
  private floorPattern: CanvasPattern | null = null;
  private haloCanvas: HTMLCanvasElement | null = null;
  private smallGemCanvas: HTMLCanvasElement | null = null;
  private largeGemCanvas: HTMLCanvasElement | null = null;
  private superGemCanvas: HTMLCanvasElement | null = null;
  private enemySprites = new Map<string, HTMLCanvasElement>();

  getFloorPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.floorPattern) return this.floorPattern;
    if (typeof document === 'undefined') return null;

    const c = document.createElement('canvas');
    c.width = FLOOR_TILE_SIZE;
    c.height = FLOOR_TILE_SIZE;
    const fctx = c.getContext('2d');
    if (!fctx) return null;

    fctx.fillStyle = DAWN_PALETTE.slate;
    fctx.fillRect(0, 0, FLOOR_TILE_SIZE, FLOOR_TILE_SIZE);

    fctx.strokeStyle = 'rgba(37, 33, 48, 0.45)';
    fctx.lineWidth = 1;
    fctx.beginPath();
    for (let i = 0; i <= FLOOR_TILE_SIZE; i += CELL_SIZE) {
      fctx.moveTo(i, 0);
      fctx.lineTo(i, FLOOR_TILE_SIZE);
      fctx.moveTo(0, i);
      fctx.lineTo(FLOOR_TILE_SIZE, i);
    }
    fctx.stroke();

    // Detalles de bosque nocturno (#57705D) pre-dibujados una sola vez
    const tufts: [number, number][] = [
      [22, 42],
      [168, 114],
      [96, 258],
      [240, 186]
    ];
    fctx.fillStyle = DAWN_PALETTE.sage;
    for (const [tx, ty] of tufts) {
      fctx.beginPath();
      fctx.moveTo(tx, ty);
      fctx.lineTo(tx + 4, ty - 14);
      fctx.lineTo(tx + 8, ty);
      fctx.lineTo(tx + 14, ty - 11);
      fctx.lineTo(tx + 18, ty);
      fctx.closePath();
      fctx.fill();
    }

    const stones: [number, number][] = [
      [108, 38],
      [252, 252]
    ];
    for (const [sx, sy] of stones) {
      fctx.fillStyle = DAWN_PALETTE.void;
      fctx.beginPath();
      fctx.arc(sx, sy, 11, 0, Math.PI * 2);
      fctx.fill();
      fctx.fillStyle = DAWN_PALETTE.sage;
      fctx.beginPath();
      fctx.arc(sx - 2, sy - 3, 6, 0, Math.PI * 2);
      fctx.fill();
    }

    this.floorCanvas = c;
    this.floorPattern = ctx.createPattern(c, 'repeat');
    return this.floorPattern;
  }

  getHaloTexture(): HTMLCanvasElement | null {
    if (this.haloCanvas) return this.haloCanvas;
    if (typeof document === 'undefined') return null;

    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const hctx = c.getContext('2d');
    if (!hctx) return null;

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

  getGemSprite(large: boolean): HTMLCanvasElement | null {
    const cached = large ? this.largeGemCanvas : this.smallGemCanvas;
    if (cached) return cached;
    if (typeof document === 'undefined') return null;

    const size = large ? 22 : 16;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return null;

    const half = size / 2;
    const rx = large ? 5.8 : 4.2;
    const ry = large ? 7.6 : 5.5;

    // Halo sutil en el color más claro de la paleta (#F3D7BF) para destacar en la oscuridad
    gctx.fillStyle = large ? 'rgba(243, 215, 191, 0.30)' : 'rgba(243, 215, 191, 0.22)';
    gctx.beginPath();
    gctx.arc(half, half, large ? 9.5 : 6.8, 0, Math.PI * 2);
    gctx.fill();

    // Cristal de experiencia en rombo: relleno #F3D7BF (color más claro) y borde #252130
    gctx.fillStyle = XP_GEM_FILL_COLOR;
    gctx.strokeStyle = DAWN_PALETTE.void;
    gctx.lineWidth = large ? 1.8 : 1.5;
    gctx.beginPath();
    gctx.moveTo(half, half - ry);
    gctx.lineTo(half + rx, half);
    gctx.lineTo(half, half + ry);
    gctx.lineTo(half - rx, half);
    gctx.closePath();
    gctx.fill();
    gctx.stroke();

    // Destellos exteriores en gemas grandes para diferenciarlas manteniendo #F3D7BF
    if (large) {
      gctx.fillStyle = XP_GEM_FILL_COLOR;
      gctx.fillRect(half - 1, 1, 2, 2);
      gctx.fillRect(half - 1, size - 3, 2, 2);
      gctx.fillRect(1, half - 1, 2, 2);
      gctx.fillRect(size - 3, half - 1, 2, 2);
    }

    if (large) {
      this.largeGemCanvas = c;
    } else {
      this.smallGemCanvas = c;
    }
    return c;
  }

  getSuperGemSprite(): HTMLCanvasElement | null {
    if (this.superGemCanvas) return this.superGemCanvas;
    if (typeof document === 'undefined') return null;

    const size = 28;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return null;

    const half = size / 2;

    // Aura radiante carmesí + crema para distinguir la Super-Gema concentrada
    gctx.fillStyle = 'rgba(242, 80, 110, 0.34)';
    gctx.beginPath();
    gctx.arc(half, half, 12.5, 0, Math.PI * 2);
    gctx.fill();

    // Doble rombo (#F2506E exterior, #F3D7BF núcleo brillante)
    gctx.fillStyle = DAWN_PALETTE.crimson;
    gctx.strokeStyle = DAWN_PALETTE.void;
    gctx.lineWidth = 1.8;
    gctx.beginPath();
    gctx.moveTo(half, half - 10);
    gctx.lineTo(half + 8, half);
    gctx.lineTo(half, half + 10);
    gctx.lineTo(half - 8, half);
    gctx.closePath();
    gctx.fill();
    gctx.stroke();

    gctx.fillStyle = XP_GEM_FILL_COLOR;
    gctx.beginPath();
    gctx.moveTo(half, half - 6);
    gctx.lineTo(half + 4.8, half);
    gctx.lineTo(half, half + 6);
    gctx.lineTo(half - 4.8, half);
    gctx.closePath();
    gctx.fill();

    this.superGemCanvas = c;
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

  drawGroundFast(ctx, width, height, camX, camY);
  drawFrostZones(ctx, state, camX, camY);
  drawVortex(ctx, state, camX, camY);
  drawShockwaves(ctx, state, camX, camY);
  drawGems(ctx, state, camX, camY, width, height);
  drawChests(ctx, state, camX, camY);
  drawEnemiesCached(ctx, state, camX, camY, width, height);
  drawSummons(ctx, state, camX, camY);
  drawHero(ctx, state, camX, camY);
  drawBullets(ctx, state, camX, camY, width, height);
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

  drawGlowingEnemyEyesAndTelegraphs(ctx, state, camX, camY, width, height);
  drawEnemyBullets(ctx, state, camX, camY);
  drawLightningArcs(ctx, state, camX, camY);
  drawFloatingTexts(ctx, state, camX, camY);

  if (viewport.isTouchMode) {
    drawTouchJoysticks(ctx, viewport.touchOverlay, state);
  } else {
    drawReticle(ctx, mouseX, mouseY, state);
  }
}

function drawGroundFast(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  camY: number
): void {
  const pattern = renderCache.getFloorPattern(ctx);
  if (!pattern) {
    ctx.fillStyle = DAWN_PALETTE.slate;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const offsetX = -((camX % FLOOR_TILE_SIZE) + FLOOR_TILE_SIZE) % FLOOR_TILE_SIZE;
  const offsetY = -((camY % FLOOR_TILE_SIZE) + FLOOR_TILE_SIZE) % FLOOR_TILE_SIZE;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.fillStyle = pattern;
  ctx.fillRect(-offsetX, -offsetY, width, height);
  ctx.restore();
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
    const alpha = Math.max(0.1, (z.life / z.maxLife) * 0.35);
    const sx = z.x - camX;
    const sy = z.y - camY;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.beginPath();
    ctx.arc(sx, sy, z.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawVortex(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const v = state.vortex;
  if (!v) return;

  const sx = v.x - camX;
  const sy = v.y - camY;
  const spin = state.elapsedSeconds * 5;
  const ratio = Math.max(0, v.life / v.maxLife);

  ctx.globalAlpha = 0.28 + ratio * 0.35;
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.beginPath();
  ctx.arc(sx, sy, v.radius * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = DAWN_PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, v.radius, spin, spin + Math.PI * 1.4);
  ctx.stroke();

  ctx.strokeStyle = DAWN_PALETTE.crimson;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, v.radius * 0.5, -spin * 1.4, -spin * 1.4 + Math.PI * 1.3);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawShockwaves(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  if (state.shockwaves.length === 0) return;

  ctx.lineWidth = 3;
  for (let i = 0; i < state.shockwaves.length; i++) {
    const sw = state.shockwaves[i];
    ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife) * 0.8;
    ctx.strokeStyle = sw.color;
    ctx.beginPath();
    ctx.arc(sw.x - camX, sw.y - camY, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawGems(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const gems = state.gems;
  if (gems.length === 0) return;

  const smallSprite = renderCache.getGemSprite(false);
  const largeSprite = renderCache.getGemSprite(true);
  const superSprite = renderCache.getSuperGemSprite();

  if (smallSprite && largeSprite && superSprite) {
    const smallHalf = smallSprite.width / 2;
    const largeHalf = largeSprite.width / 2;
    const superHalf = superSprite.width / 2;

    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      const sx = g.x - camX;
      const sy = g.y - camY;
      if (sx < -18 || sx > width + 18 || sy < -18 || sy > height + 18) continue;

      if (g.superGem) {
        ctx.drawImage(superSprite, sx - superHalf, sy - superHalf);
      } else if (g.large) {
        ctx.drawImage(largeSprite, sx - largeHalf, sy - largeHalf);
      } else {
        ctx.drawImage(smallSprite, sx - smallHalf, sy - smallHalf);
      }
    }
    return;
  }

  // Fallback batched (entornos sin contexto 2D offscreen) usando borde #252130, #F2506E (Super-Gema) y #F3D7BF
  ctx.fillStyle = DAWN_PALETTE.void;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    const sx = g.x - camX;
    const sy = g.y - camY;
    if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
    const half = g.superGem ? 8 : g.large ? 6 : 4.5;
    ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
  }

  ctx.fillStyle = DAWN_PALETTE.crimson;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    if (!g.superGem) continue;
    const sx = g.x - camX;
    const sy = g.y - camY;
    if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
    ctx.fillRect(sx - 7, sy - 7, 14, 14);
  }

  ctx.fillStyle = XP_GEM_FILL_COLOR;
  for (let i = 0; i < gems.length; i++) {
    const g = gems[i];
    const sx = g.x - camX;
    const sy = g.y - camY;
    if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
    const half = g.superGem ? 4 : g.large ? 5 : 3.5;
    ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
  }
}

function drawAnchoredPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  frame: DawnSpriteFrame,
  x: number,
  y: number,
  facingLeft: boolean
): void {
  const drawW = frame.w * frame.scale;
  const drawH = frame.h * frame.scale;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const dx = -Math.round(drawW * frame.anchorX);
  const dy = -Math.round(drawH * frame.anchorY);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(rx, ry);
  if (facingLeft) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(sprite, dx, dy, drawW, drawH);
  ctx.restore();
}

function isEnemyFacingLeft(e: EnemyState, playerX: number): boolean {
  if (e.vx < -4) return true;
  if (e.vx > 4) return false;
  return playerX < e.x;
}

function drawChests(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  if (state.chests.length === 0) return;
  const floatY = Math.sin(state.elapsedSeconds * 4.5) * 3;
  const chestSprite = pixelSpriteStore.getSprite('chest', 'normal');
  const chestFrame = DAWN_SPRITE_ATLAS.chest;

  if (chestSprite) {
    for (let i = 0; i < state.chests.length; i++) {
      const c = state.chests[i];
      const sx = c.x - camX;
      const sy = c.y - camY;
      ctx.fillStyle = 'rgba(37, 33, 48, 0.58)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 16, 18, 6, 0, 0, Math.PI * 2);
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

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const sx = e.x - camX;
    const sy = e.y - camY;
    if (sx < -80 || sx > width + 80 || sy < -80 || sy > height + 80) continue;

    const bob = Math.sin(e.animPhase) * (e.kind === 'eyebat' || e.isBoss ? 3.0 : 2.0);
    const variant = e.hitFlashTimer > 0 ? 'flash' : e.chillTimer > 0 ? 'chill' : 'normal';

    if (usePixelArt) {
      const spriteId = ENEMY_SPRITE_MAP[e.kind];
      const sprite = pixelSpriteStore.getSprite(spriteId, variant);
      if (sprite) {
        const frame = DAWN_SPRITE_ATLAS[spriteId];
        const drawH = frame.h * frame.scale;
        const shadowY = sy + drawH * (1 - frame.anchorY) - (e.kind === 'eyebat' ? -8 : 2);
        ctx.fillStyle = 'rgba(37, 33, 48, 0.55)';
        ctx.beginPath();
        ctx.ellipse(sx, shadowY, e.radius * 0.9, Math.max(4, e.radius * 0.3), 0, 0, Math.PI * 2);
        ctx.fill();

        drawAnchoredPixelSprite(
          ctx,
          sprite,
          frame,
          sx,
          sy + bob,
          isEnemyFacingLeft(e, playerX)
        );

        if (e.isBoss) {
          drawBossHpBar(ctx, e, sx, sy, drawH * frame.anchorY + 12);
        }
        continue;
      }
    }

    const sprite = renderCache.getEnemySprite(e.kind, e.radius, variant);
    if (sprite) {
      ctx.drawImage(sprite, sx - sprite.width / 2, sy + bob - sprite.height / 2);
    }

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

  // Espíritu Nocturno (T1 Invocaciones)
  if ((p.upgrades.ghost_summon ?? 0) > 0) {
    const gx = px + Math.cos(p.ghostAngle) * 52;
    const gy = py + Math.sin(p.ghostAngle) * 52;
    const ghostSprite = pixelSpriteStore.getSprite('ghost_summon', 'normal');

    if (ghostSprite) {
      const floatBob = Math.sin(state.elapsedSeconds * 5) * 3;
      drawAnchoredPixelSprite(
        ctx,
        ghostSprite,
        DAWN_SPRITE_ATLAS.ghost_summon,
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

function drawHero(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const p = state.player;
  const sx = p.x - camX;
  const sy = p.y - camY;
  const bob = Math.sin(p.walkPhase) * 2.4;
  const blink = p.invulnerableTimer > 0 && Math.floor(p.invulnerableTimer * 16) % 2 === 0;
  const facingLeft = Math.cos(p.aimAngle) < 0;

  const isMoving = Math.abs(p.vx) > 8 || Math.abs(p.vy) > 8;
  const heroSpriteId: DawnSpriteId =
    isMoving && Math.floor(p.walkPhase / 2.2) % 2 === 1 ? 'hero_1' : 'hero_0';
  const heroSprite = pixelSpriteStore.getSprite(heroSpriteId, blink ? 'flash' : 'normal');
  const weaponSpriteId = WEAPON_SPRITE_MAP[p.weaponId];
  const weaponSprite = pixelSpriteStore.getSprite(weaponSpriteId, 'normal');

  ctx.fillStyle = 'rgba(37, 33, 48, 0.65)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + (heroSprite ? 20 : 15), heroSprite ? 16 : 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.holyShieldReady) {
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(sx, sy, heroSprite ? 29 : 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (heroSprite) {
    drawAnchoredPixelSprite(ctx, heroSprite, DAWN_SPRITE_ATLAS[heroSpriteId], sx, sy + bob, facingLeft);

    if (weaponSprite) {
      const wFrame = DAWN_SPRITE_ATLAS[weaponSpriteId];
      const drawW = wFrame.w * wFrame.scale;
      const drawH = wFrame.h * wFrame.scale;
      const gripOffsetX = -Math.round(drawW * wFrame.anchorX);
      const gripOffsetY = -Math.round(drawH * wFrame.anchorY);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(sx), Math.round(sy + bob + 4));
      ctx.rotate(p.aimAngle);
      if (facingLeft) {
        ctx.scale(1, -1);
      }
      const handX = 8 - p.recoil;
      ctx.drawImage(weaponSprite, Math.round(handX + gripOffsetX), gripOffsetY, drawW, drawH);

      if (p.muzzleFlashTimer > 0) {
        const mx = Math.round(handX + gripOffsetX + drawW * (wFrame.muzzleX ?? 0.96));
        const my = Math.round(gripOffsetY + drawH * (wFrame.muzzleY ?? 0.35));
        ctx.fillStyle = DAWN_PALETTE.cream;
        ctx.fillRect(mx - 4, my - 5, 10, 10);
        ctx.fillRect(mx + 4, my - 2, 4, 4);
        ctx.fillStyle = DAWN_PALETTE.crimson;
        ctx.fillRect(mx - 2, my - 2, 5, 5);
      }
      ctx.restore();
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

  // Batcheo por color (máx. 3 strokes + 2 pasadas de núcleos en lugar de 1 draw call por bala)
  ctx.lineCap = 'round';
  strokeBulletBatch(ctx, bullets, camX, camY, width, height, 'cream');
  strokeBulletBatch(ctx, bullets, camX, camY, width, height, 'sage');
  strokeBulletBatch(ctx, bullets, camX, camY, width, height, 'crimson');

  ctx.fillStyle = DAWN_PALETTE.cream;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (b.isFireball) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;
    const d = b.radius * 1.4;
    ctx.fillRect(sx - d * 0.5, sy - d * 0.5, d, d);
  }

  ctx.fillStyle = DAWN_PALETTE.crimson;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    if (!b.isFireball) continue;
    const sx = b.x - camX;
    const sy = b.y - camY;
    if (sx < -30 || sx > width + 30 || sy < -30 || sy > height + 30) continue;
    const d = b.radius * 1.4;
    ctx.fillRect(sx - d * 0.5, sy - d * 0.5, d, d);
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
    ctx.drawImage(halo, left, top, diameter, diameter);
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
      const floatY = Math.sin(state.elapsedSeconds * 4.5) * 3;
      for (let i = 0; i < state.chests.length; i++) {
        const c = state.chests[i];
        drawAnchoredPixelSprite(ctx, chestEmissive, DAWN_SPRITE_ATLAS.chest, c.x - camX, c.y - camY + floatY, false);
      }
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    const sx = e.x - camX;
    const sy = e.y - camY;
    if (sx < -80 || sx > width + 80 || sy < -80 || sy > height + 80) continue;

    const bob = Math.sin(e.animPhase) * (usePixelArt && (e.kind === 'eyebat' || e.isBoss) ? 3.0 : 2.0);

    if (usePixelArt) {
      const spriteId = ENEMY_SPRITE_MAP[e.kind];
      const emissive = pixelSpriteStore.getSprite(spriteId, 'emissive');
      if (emissive) {
        drawAnchoredPixelSprite(
          ctx,
          emissive,
          DAWN_SPRITE_ATLAS[spriteId],
          sx,
          sy + bob,
          isEnemyFacingLeft(e, playerX)
        );
      }
    } else if (e.kind === 'eyebat') {
      ctx.fillRect(sx - 3.5, sy + bob - 3.5, 7, 7);
    } else {
      const eyeOffset = e.isBoss ? 8 : 4;
      const eyeSize = e.isBoss ? 6 : 4;
      ctx.fillRect(sx - eyeOffset - eyeSize / 2, sy + bob - 5, eyeSize, eyeSize);
      ctx.fillRect(sx + eyeOffset - eyeSize / 2, sy + bob - 5, eyeSize, eyeSize);
    }

    if (e.burnTimer > 0) {
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(sx - 3, sy - e.radius - 9, 6, 4);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(sx - 1.5, sy - e.radius - 8, 3, 2);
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
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const sx = b.x - camX;
    const sy = b.y - camY;
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.beginPath();
    ctx.arc(sx, sy, b.radius + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
  }
}

function drawLightningArcs(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number
): void {
  const arcs = state.lightningArcs;
  if (arcs.length === 0) return;

  for (let i = 0; i < arcs.length; i++) {
    const arc = arcs[i];
    const x1 = arc.x1 - camX;
    const y1 = arc.y1 - camY;
    const x2 = arc.x2 - camX;
    const y2 = arc.y2 - camY;
    const midX = (x1 + x2) / 2 + (y2 - y1) * 0.14;
    const midY = (y1 + y2) / 2 - (x2 - x1) * 0.14;

    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(midX, midY);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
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
  ctx.fillStyle = DAWN_PALETTE.cream;

  for (let i = 0; i < list.length; i++) {
    const t = list[i];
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
