import {
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState,
  Rng,
  UpgradeId
} from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';
import { findSummonTarget, pushPlayerBullet } from './engine-effects';

export interface SummonElementCallbacks {
  applyBurn: (enemy: EnemyState) => void;
  applyChill: (enemy: EnemyState, stats: EffectiveCombatStats) => void;
}

function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return (state.player.upgrades[id] ?? 0) > 0;
}

export function updateSummons(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  callbacks: SummonElementCallbacks
): void {
  const p = state.player;

  if (stats.hasMagicLens) {
    p.lensAngle += dt * 1.15;
  }

  if (stats.hasScythes) {
    p.scytheAngle += dt * 3.1 * stats.summonFireRateMultiplier;
    applyOrbitalScytheHits(state, stats, sounds, callbacks);
  }

  if (stats.hasBabyDragon) {
    updateBabyDragonSummon(state, rng, dt, stats, sounds);
  }

  if (stats.hasDaggers) {
    updateErrantDaggersSummon(state, dt, stats, sounds);
  }

  if (!stats.hasGhost) {
    return;
  }

  p.ghostAngle += dt * 2.4;
  p.ghostCooldown -= dt;
  if (p.ghostCooldown > 0 || state.enemies.length === 0) {
    return;
  }

  const gx = p.x + Math.cos(p.ghostAngle) * 52;
  const gy = p.y + Math.sin(p.ghostAngle) * 52;
  const target = findSummonTarget(state, gx, gy, 380);
  if (!target) {
    return;
  }

  const angle = Math.atan2(target.y - gy, target.x - gx);
  const ghostDmg = Math.round(16 * stats.summonDamageMultiplier);

  pushPlayerBullet(
    state,
    {
      id: state.nextEntityId++,
      x: gx,
      y: gy,
      prevX: gx,
      prevY: gy,
      vx: Math.cos(angle) * 520,
      vy: Math.sin(angle) * 520,
      radius: 4.5,
      damage: ghostDmg,
      life: 0.9,
      pierce: 1,
      bouncesLeft: 0,
      knockback: 8,
      fromGhost: true,
      amplifiedByLens: false,
      isFireball: false,
      isFrostShard: false,
      isSplinter: false,
      hitEnemyIds: []
    },
    false
  );

  p.ghostCooldown = Math.max(0.24, 0.65 / stats.summonFireRateMultiplier);
  sounds.push('shoot');
}

export function spawnHomingDagger(
  state: GameState,
  ox: number,
  oy: number,
  target: EnemyState,
  stats: EffectiveCombatStats
): void {
  const angle = Math.atan2(target.y - oy, target.x - ox);
  const dmg = Math.round(BALANCE_LIMITS.DAGGER_BASE_DAMAGE * stats.summonDamageMultiplier);
  pushPlayerBullet(
    state,
    {
      id: state.nextEntityId++,
      x: ox,
      y: oy,
      prevX: ox,
      prevY: oy,
      vx: Math.cos(angle) * 610,
      vy: Math.sin(angle) * 610,
      radius: 4.5,
      damage: dmg,
      life: 0.9,
      pierce: 1,
      bouncesLeft: 0,
      knockback: 9,
      fromGhost: true,
      amplifiedByLens: false,
      isFireball: false,
      isFrostShard: false,
      isSplinter: false,
      isDagger: true,
      hitEnemyIds: []
    },
    false
  );
}

function updateBabyDragonSummon(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
): void {
  const p = state.player;
  p.babyDragonAngle += dt * 1.9;
  p.babyDragonCooldown -= dt;
  if (p.babyDragonCooldown > 0 || state.enemies.length === 0) {
    return;
  }

  const dx = p.x + Math.cos(p.babyDragonAngle) * 44;
  const dy = p.y + Math.sin(p.babyDragonAngle) * 44;
  const target = findSummonTarget(state, dx, dy, 410);
  if (!target) {
    return;
  }

  const isElder = hasUpgrade(state, 'elder_dragon');
  const baseAngle = Math.atan2(target.y - dy, target.x - dx);
  const breathDmg = Math.round(BALANCE_LIMITS.BABY_DRAGON_BASE_DAMAGE * stats.summonDamageMultiplier);
  const offsets = isElder ? [-0.12, 0.12] : [0];
  for (const off of offsets) {
    const a = baseAngle + off;
    pushPlayerBullet(
      state,
      {
        id: state.nextEntityId++,
        x: dx,
        y: dy,
        prevX: dx,
        prevY: dy,
        vx: Math.cos(a) * 510,
        vy: Math.sin(a) * 510,
        radius: isElder ? 7 : 5.5,
        damage: breathDmg,
        life: 1.0,
        pierce: isElder ? 2 : 1,
        bouncesLeft: 0,
        knockback: 10,
        fromGhost: true,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: false,
        isDragon: true,
        leavesFireTrail: rng.next() < BALANCE_LIMITS.DRAGON_FIRE_TRAIL_CHANCE,
        hitEnemyIds: []
      },
      false
    );
  }
  p.babyDragonCooldown = Math.max(0.32, BALANCE_LIMITS.BABY_DRAGON_COOLDOWN / stats.summonFireRateMultiplier);
  if (!sounds.includes('shoot')) sounds.push('shoot');
}

function updateErrantDaggersSummon(
  state: GameState,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
): void {
  const p = state.player;
  p.daggerAngle += dt * 2.8;
  p.daggerCooldown -= dt;
  if (p.daggerCooldown > 0 || state.enemies.length === 0) {
    return;
  }

  const daggerCount = hasUpgrade(state, 'soul_choir') ? 4 : 2;
  const hitIds: number[] = [];
  for (let i = 0; i < daggerCount; i++) {
    const target =
      findSummonTarget(state, p.x, p.y, 440, hitIds) ?? findSummonTarget(state, p.x, p.y, 440);
    if (!target) break;
    hitIds.push(target.id);
    const ox = p.x + Math.cos(p.daggerAngle + (i * Math.PI * 2) / daggerCount) * 34;
    const oy = p.y + Math.sin(p.daggerAngle + (i * Math.PI * 2) / daggerCount) * 34;
    spawnHomingDagger(state, ox, oy, target, stats);
  }
  p.daggerCooldown = Math.max(0.28, BALANCE_LIMITS.DAGGER_COOLDOWN / stats.summonFireRateMultiplier);
  if (!sounds.includes('shoot')) sounds.push('shoot');
}

function applyOrbitalScytheHits(
  state: GameState,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  callbacks: SummonElementCallbacks
): void {
  const p = state.player;
  const orbitRadius = 68;
  const scytheDmg = Math.round(18 * stats.summonDamageMultiplier);
  const inheritsElements = hasUpgrade(state, 'spectral_bond');

  for (let s = 0; s < 2; s++) {
    const angle = p.scytheAngle + s * Math.PI;
    const sx = p.x + Math.cos(angle) * orbitRadius;
    const sy = p.y + Math.sin(angle) * orbitRadius;

    for (const enemy of state.enemies) {
      if (enemy.hp <= 0 || enemy.scytheHitCooldown > 0) continue;
      const dx = enemy.x - sx;
      const dy = enemy.y - sy;
      const hitDist = enemy.radius + 15;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        enemy.hp -= scytheDmg;
        enemy.hitFlashTimer = 0.08;
        enemy.scytheHitCooldown = BALANCE_LIMITS.SCYTHE_HIT_COOLDOWN;

        const pushDx = enemy.x - p.x;
        const pushDy = enemy.y - p.y;
        const pushDist = Math.hypot(pushDx, pushDy) || 1;
        const push = enemy.isBoss ? 6 : 24;
        enemy.x += (pushDx / pushDist) * push;
        enemy.y += (pushDy / pushDist) * push;

        if (inheritsElements) {
          if (stats.hasFire) callbacks.applyBurn(enemy);
          if (stats.hasFrost) callbacks.applyChill(enemy, stats);
        }

        if (!sounds.includes('hit')) sounds.push('hit');
      }
    }
  }
}
