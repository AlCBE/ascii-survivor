import {
  BulletState,
  DAWN_PALETTE,
  EffectiveCombatStats,
  EnemyState,
  GameState,
  GravityVortexState,
  Rng,
  UpgradeId
} from '../models/game.models';
import { BALANCE_LIMITS, calculateElementalDamage } from './combat-balance';
import { resolvePredatorEchoMultiplier } from './enemy-ai-system';
import { distSqPointToSegment, spawnFloatingText, spawnParticles } from './engine-effects';

export interface ArenaZoneCallbacks {
  applyBurn: (enemy: EnemyState) => void;
  applyChill: (enemy: EnemyState, stats: EffectiveCombatStats) => void;
  applyVenom: (enemy: EnemyState) => void;
}

function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return (state.player.upgrades[id] ?? 0) > 0;
}

export function updateVortexAndFrostZones(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  applyChill: (enemy: EnemyState, stats: EffectiveCombatStats) => void
): void {
  const vortices = state.vortices;
  if (vortices.length > 0) {
    let vWrite = 0;
    for (let i = 0; i < vortices.length; i++) {
      const vortex = vortices[i];
      vortex.life -= dt;
      if (vortex.life <= 0) {
        state.shockwaves.push({
          x: vortex.x,
          y: vortex.y,
          radius: 4,
          maxRadius: 32,
          color: DAWN_PALETTE.cream,
          life: 0.24,
          maxLife: 0.24,
          kind: 'vortex_collapse'
        });
        continue;
      }
      vortices[vWrite++] = vortex;
    }
    vortices.length = vWrite;

    if (vortices.length > 0) {
      applyVorticesToEnemies(state, rng, dt, vortices);
    }
  }

  const zones = state.frostZones;
  let writeIdx = 0;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    z.life -= dt;
    if (z.life <= 0) continue;

    const rSq = z.radius * z.radius;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - z.x;
      const dy = enemy.y - z.y;
      if (dx * dx + dy * dy <= rSq) {
        applyChill(enemy, stats);
      }
    }
    zones[writeIdx++] = z;
  }
  zones.length = writeIdx;
}

function applyVorticesToEnemies(
  state: GameState,
  rng: Rng,
  dt: number,
  vortices: GravityVortexState[]
): void {
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;

    let pullVx = 0;
    let pullVy = 0;
    let insideAnyVortex = false;

    for (let v = 0; v < vortices.length; v++) {
      const vortex = vortices[v];
      const dx = vortex.x - enemy.x;
      const dy = vortex.y - enemy.y;
      const dSq = dx * dx + dy * dy;
      const rSq = vortex.radius * vortex.radius;
      if (dSq > rSq) continue;

      insideAnyVortex = true;
      if (dSq <= 16) continue;

      const d = Math.sqrt(dSq);
      const prox = Math.max(0, 1 - d / vortex.radius);
      const singlePull = enemy.isBoss
        ? BALANCE_LIMITS.VORTEX_BOSS_PULL_SPEED
        : BALANCE_LIMITS.VORTEX_PULL_MIN_SPEED +
          (BALANCE_LIMITS.VORTEX_PULL_SPEED - BALANCE_LIMITS.VORTEX_PULL_MIN_SPEED) * prox;
      pullVx += (dx / d) * singlePull;
      pullVy += (dy / d) * singlePull;
    }

    if (!insideAnyVortex) {
      if (enemy.vortexExposureTimer > 0) {
        enemy.vortexExposureTimer = Math.max(
          0,
          enemy.vortexExposureTimer - dt * BALANCE_LIMITS.VORTEX_FATIGUE_DECAY_FACTOR
        );
      }
      continue;
    }

    // Fatiga Gravitatoria (anti-bucle): tras 1.5s atrapado rompe la órbita con 70% menos tracción
    if (enemy.vortexResistTimer <= 0) {
      enemy.vortexExposureTimer += dt;
      if (enemy.vortexExposureTimer >= BALANCE_LIMITS.VORTEX_FATIGUE_EXPOSURE_SECONDS) {
        enemy.vortexExposureTimer = 0;
        enemy.vortexResistTimer = BALANCE_LIMITS.VORTEX_RESIST_DURATION_SECONDS;
        spawnParticles(state, rng, enemy.x, enemy.y, DAWN_PALETTE.cream, 2, 70);
      }
    }

    if (pullVx === 0 && pullVy === 0) continue;

    const maxPull = enemy.isBoss
      ? BALANCE_LIMITS.VORTEX_BOSS_MAX_TOTAL_PULL_SPEED
      : BALANCE_LIMITS.VORTEX_MAX_TOTAL_PULL_SPEED;
    const mag = Math.hypot(pullVx, pullVy);
    if (mag > maxPull) {
      pullVx = (pullVx / mag) * maxPull;
      pullVy = (pullVy / mag) * maxPull;
    }

    const resistFactor =
      enemy.vortexResistTimer > 0 ? BALANCE_LIMITS.VORTEX_RESIST_PULL_FACTOR : 1;
    enemy.x += pullVx * resistFactor * dt;
    enemy.y += pullVy * resistFactor * dt;
  }
}

export function updateActiveFireHurricanes(
  state: GameState,
  dt: number,
  applyBurn: (enemy: EnemyState) => void
): void {
  const waves = state.shockwaves;
  for (let i = 0; i < waves.length; i++) {
    const sw = waves[i];
    if (
      sw.kind !== 'fire_hurricane' ||
      sw.life <= BALANCE_LIMITS.SHOTGUN_HURRICANE_ACTIVE_MIN_LIFE
    ) {
      continue;
    }

    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - sw.x;
      const dy = enemy.y - sw.y;
      const hitRadius = sw.maxRadius + enemy.radius;
      const dSq = dx * dx + dy * dy;
      if (dSq > hitRadius * hitRadius) continue;

      const d = Math.sqrt(dSq) || 1;
      const pushSpeed = enemy.isBoss
        ? BALANCE_LIMITS.SHOTGUN_HURRICANE_BOSS_PUSH_SPEED
        : BALANCE_LIMITS.SHOTGUN_HURRICANE_PUSH_SPEED;
      enemy.x += (dx / d) * pushSpeed * dt;
      enemy.y += (dy / d) * pushSpeed * dt;

      if (enemy.burnTimer <= 0) {
        applyBurn(enemy);
      }
    }
  }
}

export function extendFireTrailSegment(state: GameState, bullet: BulletState): void {
  const trails = state.fireTrails;
  if (bullet.trailSegmentId !== undefined) {
    for (let i = trails.length - 1; i >= 0; i--) {
      const seg = trails[i];
      if (seg.id === bullet.trailSegmentId) {
        seg.x2 = bullet.x;
        seg.y2 = bullet.y;
        return;
      }
    }
  }

  if (trails.length >= BALANCE_LIMITS.MAX_FIRE_TRAIL_SEGMENTS) {
    trails.shift();
  }
  const id = state.nextEntityId++;
  bullet.trailSegmentId = id;
  trails.push({
    id,
    bulletId: bullet.id,
    x1: bullet.prevX,
    y1: bullet.prevY,
    x2: bullet.x,
    y2: bullet.y,
    halfWidth: BALANCE_LIMITS.FIRE_TRAIL_HALF_WIDTH,
    life: BALANCE_LIMITS.FIRE_TRAIL_DURATION,
    maxLife: BALANCE_LIMITS.FIRE_TRAIL_DURATION
  });
}

export function updateFireTrailsAndRootZones(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  callbacks: ArenaZoneCallbacks
): void {
  // 1. Estelas de fuego de Ishamel — escalan 100% con Daño de Invocación (cero double-dip de bala)
  const trails = state.fireTrails;
  if (trails.length > 0) {
    let tWrite = 0;
    for (let i = 0; i < trails.length; i++) {
      const seg = trails[i];
      seg.life -= dt;
      if (seg.life > 0) {
        trails[tWrite++] = seg;
      }
    }
    trails.length = tWrite;

    if (trails.length > 0) {
      const elderBonus = hasUpgrade(state, 'elder_dragon') ? 1.2 : 1;
      const trailDmg = Math.max(
        1,
        Math.round(BALANCE_LIMITS.FIRE_TRAIL_BASE_DAMAGE * stats.summonDamageMultiplier * elderBonus)
      );
      const trailBurns = hasUpgrade(state, 'scorching_breath');
      const hasPyre = state.player.synergies.includes('draconic_pyre');
      for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
        const enemy = state.enemies[eIdx];
        if (enemy.hp <= 0 || enemy.dragonTrailCooldown > 0) continue;

        for (let sIdx = 0; sIdx < trails.length; sIdx++) {
          const seg = trails[sIdx];
          const hitR = enemy.radius + seg.halfWidth;
          if (distSqPointToSegment(enemy.x, enemy.y, seg.x1, seg.y1, seg.x2, seg.y2) <= hitR * hitR) {
            const predatorMult = resolvePredatorEchoMultiplier(state, enemy);
            const finalTrailDmg = Math.round(trailDmg * predatorMult);
            enemy.hp -= finalTrailDmg;
            enemy.hitFlashTimer = 0.08;
            enemy.dragonTrailCooldown = BALANCE_LIMITS.FIRE_TRAIL_HIT_COOLDOWN;
            if (trailBurns) callbacks.applyBurn(enemy);
            if (hasPyre && enemy.burnTimer > 0) {
              enemy.hp -= Math.round(14 * stats.elementalDamageMultiplier);
            }
            spawnFloatingText(state, enemy.x, enemy.y - enemy.radius - 4, `${finalTrailDmg}`, DAWN_PALETTE.crimson);
            spawnParticles(state, rng, enemy.x, enemy.y, DAWN_PALETTE.crimson, 1, 55);
            break;
          }
        }
      }
    }
  }

  // 2. Zonas de Raíces de Naturaleza (Mago Errante) — escalan con Daño Elemental
  const roots = state.rootZones;
  if (roots.length > 0) {
    let rWrite = 0;
    for (let i = 0; i < roots.length; i++) {
      const z = roots[i];
      z.life -= dt;
      if (z.life > 0) {
        roots[rWrite++] = z;
      }
    }
    roots.length = rWrite;

    if (roots.length > 0) {
      const rootDmg = Math.max(
        1,
        Math.round(
          calculateElementalDamage(10, stats.totalShotDamage, 0.1, 12) *
            stats.elementalDamageMultiplier
        )
      );
      for (let eIdx = 0; eIdx < state.enemies.length; eIdx++) {
        const enemy = state.enemies[eIdx];
        if (enemy.hp <= 0) continue;

        for (let zIdx = 0; zIdx < roots.length; zIdx++) {
          const z = roots[zIdx];
          const dx = enemy.x - z.x;
          const dy = enemy.y - z.y;
          const hitR = z.radius + enemy.radius * 0.5;
          if (dx * dx + dy * dy > hitR * hitR) continue;

          if (enemy.rootResistTimer <= 0) {
            if (enemy.isBoss) {
              enemy.chillTimer = Math.max(enemy.chillTimer, BALANCE_LIMITS.ROOT_BOSS_SLOW_DURATION);
              enemy.rootResistTimer = BALANCE_LIMITS.ROOT_BOSS_COOLDOWN;
            } else {
              enemy.rootTimer = BALANCE_LIMITS.ROOT_COMMON_DURATION;
              enemy.rootResistTimer = BALANCE_LIMITS.ROOT_RESIST_DURATION;
            }
          }
          if (hasUpgrade(state, 'venom_sprout')) {
            callbacks.applyVenom(enemy);
          }
          if (enemy.rootTickCooldown <= 0) {
            enemy.hp -= rootDmg;
            enemy.hitFlashTimer = 0.08;
            enemy.rootTickCooldown = BALANCE_LIMITS.ROOT_TICK_COOLDOWN;
            spawnFloatingText(state, enemy.x, enemy.y - enemy.radius - 6, `${rootDmg}`, DAWN_PALETTE.sage);
          }
          break;
        }
      }
    }
  }
}
