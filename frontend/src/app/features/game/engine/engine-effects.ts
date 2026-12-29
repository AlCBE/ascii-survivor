import { BulletState, EnemyState, GameState, Rng } from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';

export function compactParticles(state: GameState, dt: number): void {
  const arr = state.particles;
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const pt = arr[i];
    pt.life -= dt;
    if (pt.life <= 0) continue;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
    arr[w++] = pt;
  }
  arr.length = w;
}

export function compactFloatingTexts(state: GameState, dt: number): void {
  const arr = state.floatingTexts;
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    t.life -= dt;
    if (t.life <= 0) continue;
    t.y -= 32 * dt;
    arr[w++] = t;
  }
  arr.length = w;
}

export function compactLightningArcs(state: GameState, dt: number): void {
  const arr = state.lightningArcs;
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const arc = arr[i];
    arc.life -= dt;
    if (arc.life > 0) arr[w++] = arc;
  }
  arr.length = w;
}

export function compactShockwaves(state: GameState, dt: number): void {
  const arr = state.shockwaves;
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const sw = arr[i];
    sw.life -= dt;
    if (sw.life <= 0) continue;
    const progress = 1 - sw.life / sw.maxLife;
    sw.radius = sw.maxRadius * progress;
    arr[w++] = sw;
  }
  arr.length = w;
}

export function findSummonTarget(
  state: GameState,
  x: number,
  y: number,
  maxRange: number,
  excludeIds: readonly number[] = []
): EnemyState | null {
  const rangeSq = maxRange * maxRange;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (!e.isBoss || e.hp <= 0 || excludeIds.includes(e.id)) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    if (dx * dx + dy * dy <= rangeSq) {
      return e;
    }
  }
  return findNearestEnemy(state, x, y, maxRange, excludeIds);
}

export function findNearestEnemy(
  state: GameState,
  x: number,
  y: number,
  maxRange: number,
  excludeIds: readonly number[] = []
): EnemyState | null {
  let best: EnemyState | null = null;
  let bestDistSq = maxRange * maxRange;

  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0 || excludeIds.includes(e.id)) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = e;
    }
  }

  return best;
}

export function spawnParticles(
  state: GameState,
  rng: Rng,
  x: number,
  y: number,
  color: string,
  count: number,
  maxSpeed: number
): void {
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= BALANCE_LIMITS.MAX_PARTICLES) break;
    const angle = rng.next() * Math.PI * 2;
    const speed = 35 + rng.next() * maxSpeed;
    const life = 0.2 + rng.next() * 0.22;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      size: 2.5 + rng.next() * 2.5,
      life,
      maxLife: life
    });
  }
}

export function pushPlayerBullet(state: GameState, bullet: BulletState, isPrimary: boolean): void {
  const bullets = state.bullets;
  if (bullets.length < BALANCE_LIMITS.MAX_PLAYER_BULLETS) {
    bullets.push(bullet);
    return;
  }
  if (!isPrimary) {
    return;
  }
  // El disparo principal siempre entra: reemplaza la esquirla más vieja si el pool está lleno
  const splinterIdx = bullets.findIndex((b) => b.isSplinter);
  bullets[splinterIdx >= 0 ? splinterIdx : 0] = bullet;
}

export function spawnFloatingText(
  state: GameState,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  if (state.floatingTexts.length >= BALANCE_LIMITS.MAX_FLOATING_TEXTS) {
    state.floatingTexts.shift();
  }
  state.floatingTexts.push({ x, y, text, color, life: 0.42, maxLife: 0.42 });
}

export function addShake(state: GameState, amount: number): void {
  state.shakeIntensity = Math.min(10, Math.max(state.shakeIntensity, amount));
}

export function clearEnemyBulletsInRadius(
  state: GameState,
  x: number,
  y: number,
  radius: number
): void {
  const rSq = radius * radius;
  const bullets = state.enemyBullets;
  let writeIdx = 0;
  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy > rSq) {
      bullets[writeIdx++] = b;
    }
  }
  bullets.length = writeIdx;
}

export function distSqPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) {
    const dx = px - x1;
    const dy = py - y1;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}
