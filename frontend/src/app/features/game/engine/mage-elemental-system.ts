import {
  DAWN_PALETTE,
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState,
  MageElement,
  Rng
} from '../models/game.models';
import { BALANCE_LIMITS, calculateElementalDamage } from './combat-balance';
import { findNearestEnemy, pushPlayerBullet, spawnFloatingText } from './engine-effects';
import { computeLightningDamage, LightningExplosionFn, triggerLightningBurst } from './lightning-system';

export interface MageCastCallbacks {
  applyChill: (enemy: EnemyState, stats: EffectiveCombatStats) => void;
  triggerExplosion: LightningExplosionFn;
}

export function updateMageElementalCycle(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  callbacks: MageCastCallbacks
): void {
  const p = state.player;
  if (p.heroId !== 'mage') {
    return;
  }

  p.mageElementTimer -= dt;
  if (
    p.pendingMageElement === null &&
    p.mageElementTimer <= BALANCE_LIMITS.MAGE_ELEMENT_TELEGRAPH_SECONDS
  ) {
    const pool: MageElement[] = (['fire', 'frost', 'lightning', 'nature'] as MageElement[]).filter(
      (el) => el !== p.lastMageElement
    );
    const idx = Math.min(pool.length - 1, Math.floor(rng.next() * pool.length));
    p.pendingMageElement = pool[idx];
  }

  if (p.mageElementTimer > 0) {
    return;
  }

  const element = p.pendingMageElement ?? 'fire';
  p.lastMageElement = element;
  p.pendingMageElement = null;
  p.mageElementTimer = Math.max(2.0, BALANCE_LIMITS.MAGE_ELEMENT_INTERVAL * stats.cooldownMultiplier);
  castMageElement(state, rng, element, stats, sounds, callbacks);
}

function castMageElement(
  state: GameState,
  rng: Rng,
  element: MageElement,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  callbacks: MageCastCallbacks
): void {
  const p = state.player;
  const nearest = findNearestEnemy(state, p.x, p.y, 440);
  const baseAngle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : p.aimAngle;

  if (element === 'fire') {
    const flareDmg = Math.round(
      calculateElementalDamage(26, stats.totalShotDamage, 0.18, 22) *
        stats.elementalDamageMultiplier
    );
    for (const offset of [-0.22, 0, 0.22]) {
      const angle = baseAngle + offset;
      pushPlayerBullet(
        state,
        {
          id: state.nextEntityId++,
          x: p.x + Math.cos(angle) * 20,
          y: p.y + Math.sin(angle) * 20,
          prevX: p.x,
          prevY: p.y,
          vx: Math.cos(angle) * 420,
          vy: Math.sin(angle) * 420,
          radius: 8,
          damage: flareDmg,
          life: 1.05,
          pierce: 2,
          bouncesLeft: 0,
          knockback: 18,
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: true,
          isFrostShard: false,
          isSplinter: false,
          hitEnemyIds: []
        },
        false
      );
    }
    spawnFloatingText(state, p.x, p.y - 30, 'LLAMARADA', DAWN_PALETTE.crimson);
    pushMageCastBurst(state, DAWN_PALETTE.crimson);
    sounds.push('blast');
    return;
  }

  if (element === 'frost') {
    const chipDmg = Math.round(
      calculateElementalDamage(12, stats.totalShotDamage, 0.12, 14) *
        stats.elementalDamageMultiplier
    );
    const targets = pickScatteredEnemyPositions(state, 3, 155, baseAngle);
    for (let i = 0; i < targets.length; i++) {
      const pt = targets[i];
      if (state.frostZones.length >= BALANCE_LIMITS.MAX_FROST_ZONES) {
        state.frostZones.shift();
      }
      state.frostZones.push({
        x: pt.x,
        y: pt.y,
        radius: 62,
        life: 2.2,
        maxLife: 2.2
      });
      state.shockwaves.push({
        x: pt.x,
        y: pt.y,
        radius: 10,
        maxRadius: 62,
        color: DAWN_PALETTE.cream,
        life: 0.24,
        maxLife: 0.24
      });
      for (const enemy of state.enemies) {
        if (enemy.hp <= 0) continue;
        const dx = enemy.x - pt.x;
        const dy = enemy.y - pt.y;
        if (dx * dx + dy * dy <= 62 * 62) {
          enemy.hp -= chipDmg;
          enemy.hitFlashTimer = 0.08;
          callbacks.applyChill(enemy, stats);
        }
      }
    }
    spawnFloatingText(state, p.x, p.y - 30, 'ESCARCHA', DAWN_PALETTE.cream);
    pushMageCastBurst(state, DAWN_PALETTE.cream);
    if (!sounds.includes('blast')) sounds.push('blast');
    return;
  }

  if (element === 'lightning') {
    const dmg = computeLightningDamage(state, stats, 0.9);
    triggerLightningBurst(
      state,
      rng,
      p.x,
      p.y,
      3,
      dmg,
      stats,
      sounds,
      callbacks.triggerExplosion,
      nearest ?? undefined,
      true
    );
    spawnFloatingText(state, p.x, p.y - 30, 'TORMENTA', DAWN_PALETTE.cream);
    pushMageCastBurst(state, DAWN_PALETTE.cream);
    return;
  }

  // Naturaleza: Raíces del Pantano que inmovilizan comunes y ralentizan Jefes
  const roots = pickScatteredEnemyPositions(state, 2, 145, baseAngle);
  for (let i = 0; i < roots.length; i++) {
    const pt = roots[i];
    if (state.rootZones.length >= BALANCE_LIMITS.MAX_ROOT_ZONES) {
      state.rootZones.shift();
    }
    state.rootZones.push({
      x: pt.x,
      y: pt.y,
      radius: BALANCE_LIMITS.ROOT_ZONE_RADIUS,
      life: BALANCE_LIMITS.ROOT_ZONE_DURATION,
      maxLife: BALANCE_LIMITS.ROOT_ZONE_DURATION
    });
  }
  spawnFloatingText(state, p.x, p.y - 30, 'RAÍCES', DAWN_PALETTE.sage);
  pushMageCastBurst(state, DAWN_PALETTE.sage);
  if (!sounds.includes('blast')) sounds.push('blast');
}

function pushMageCastBurst(state: GameState, color: string): void {
  const p = state.player;
  const facingLeft = Math.cos(p.aimAngle) < 0;
  state.shockwaves.push({
    x: p.x + (facingLeft ? 28 : -28),
    y: p.y - 26,
    radius: 10,
    maxRadius: 46,
    color,
    life: 0.24,
    maxLife: 0.24
  });
}

function pickScatteredEnemyPositions(
  state: GameState,
  count: number,
  fallbackDist: number,
  fallbackAngle: number
): { x: number; y: number }[] {
  const p = state.player;
  const chosen: { x: number; y: number }[] = [];
  const alive = state.enemies
    .filter((e) => e.hp > 0)
    .sort(
      (a, b) =>
        (a.x - p.x) * (a.x - p.x) +
        (a.y - p.y) * (a.y - p.y) -
        ((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y))
    );

  for (let i = 0; i < alive.length && chosen.length < count; i++) {
    const e = alive[i];
    const tooClose = chosen.some(
      (c) => (c.x - e.x) * (c.x - e.x) + (c.y - e.y) * (c.y - e.y) < 76 * 76
    );
    if (!tooClose) {
      chosen.push({ x: e.x, y: e.y });
    }
  }

  while (chosen.length < count) {
    const step = chosen.length;
    const spreadAngle = fallbackAngle + (step === 0 ? 0 : step % 2 === 1 ? 0.55 : -0.55);
    chosen.push({
      x: p.x + Math.cos(spreadAngle) * (fallbackDist + step * 24),
      y: p.y + Math.sin(spreadAngle) * (fallbackDist + step * 24)
    });
  }
  return chosen;
}
