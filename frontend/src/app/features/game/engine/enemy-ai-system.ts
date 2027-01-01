import {
  DAWN_PALETTE,
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState,
  Rng,
  UpgradeId
} from '../models/game.models';
import { updateUniqueBossAI } from './boss-patterns';
import { BALANCE_LIMITS } from './combat-balance';
import { addShake } from './engine-effects';
import { createEnemyForWave } from './wave-spawner';

function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return (state.player.upgrades[id] ?? 0) > 0;
}

export function resolvePredatorEchoMultiplier(state: GameState, enemy: EnemyState): number {
  if (!hasUpgrade(state, 'predator_echo')) {
    return 1;
  }
  if (enemy.isBoss || enemy.kind === 'brute') {
    return 1.55;
  }
  if (enemy.burnTimer > 0 || enemy.chillTimer > 0 || enemy.rootTimer > 0) {
    return 1.35;
  }
  return 1;
}

export function relocateFarEnemy(state: GameState, rng: Rng, enemy: EnemyState): void {
  const p = state.player;
  const moving = Math.hypot(p.vx, p.vy) > 25;
  const baseAngle = moving ? Math.atan2(p.vy, p.vx) : rng.next() * Math.PI * 2;
  const spread = moving ? (rng.next() - 0.5) * Math.PI * 1.15 : 0;
  const angle = baseAngle + spread;
  const spawnDist = 460 + rng.next() * 200;

  enemy.x = p.x + Math.cos(angle) * spawnDist;
  enemy.y = p.y + Math.sin(angle) * spawnDist;
  enemy.vx = 0;
  enemy.vy = 0;
  enemy.telegraphTimer = 0;
  enemy.shootTelegraphTimer = 0;
}

export function tickEnemyStatuses(
  state: GameState,
  enemy: EnemyState,
  dt: number,
  stats: EffectiveCombatStats
): void {
  if (enemy.hitFlashTimer > 0) enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
  if (enemy.attackAnimTimer > 0) enemy.attackAnimTimer = Math.max(0, enemy.attackAnimTimer - dt);
  if (enemy.meleeAnimCooldown > 0) {
    enemy.meleeAnimCooldown = Math.max(0, enemy.meleeAnimCooldown - dt);
  }
  if (enemy.chillTimer > 0) enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);
  if (enemy.frostbiteCooldown > 0) {
    enemy.frostbiteCooldown = Math.max(0, enemy.frostbiteCooldown - dt);
  }
  if (enemy.scytheHitCooldown > 0) {
    enemy.scytheHitCooldown = Math.max(0, enemy.scytheHitCooldown - dt);
  }
  if (enemy.dragonTrailCooldown > 0) {
    enemy.dragonTrailCooldown = Math.max(0, enemy.dragonTrailCooldown - dt);
  }
  if (enemy.rootTimer > 0) {
    enemy.rootTimer = Math.max(0, enemy.rootTimer - dt);
  }
  if (enemy.rootResistTimer > 0) {
    enemy.rootResistTimer = Math.max(0, enemy.rootResistTimer - dt);
  }
  if (enemy.rootTickCooldown > 0) {
    enemy.rootTickCooldown = Math.max(0, enemy.rootTickCooldown - dt);
  }
  if (enemy.angelMarkTimer > 0) {
    enemy.angelMarkTimer = Math.max(0, enemy.angelMarkTimer - dt);
  }
  if (enemy.demonMarkTimer > 0) {
    enemy.demonMarkTimer = Math.max(0, enemy.demonMarkTimer - dt);
  }
  if (enemy.vortexResistTimer > 0) {
    enemy.vortexResistTimer = Math.max(0, enemy.vortexResistTimer - dt);
  } else if (state.vortices.length === 0 && enemy.vortexExposureTimer > 0) {
    enemy.vortexExposureTimer = Math.max(
      0,
      enemy.vortexExposureTimer - dt * BALANCE_LIMITS.VORTEX_FATIGUE_DECAY_FACTOR
    );
  }

  if (enemy.burnTimer > 0 && enemy.burnStacks > 0) {
    enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
    enemy.burnTickTimer += dt;
    if (enemy.burnTickTimer >= 0.5) {
      enemy.burnTickTimer -= 0.5;
      let burnMult =
        (hasUpgrade(state, 'soothing_heat') ? 1.3 : 1) * stats.elementalDamageMultiplier;
      if (enemy.chillTimer > 0 && state.player.synergies.includes('frost_fire')) {
        burnMult *= 1.5;
      }
      if (enemy.rootTimer > 0) {
        burnMult *= state.player.synergies.includes('burning_brambles') ? 1.3 : 1.25;
      }
      const tickDmg = Math.max(1, Math.round(3.5 * enemy.burnStacks * burnMult));
      enemy.hp -= tickDmg;
    }
    if (enemy.burnTimer <= 0) {
      enemy.burnStacks = 0;
      enemy.burnTickTimer = 0;
    }
  }

  if (enemy.venomTimer > 0 && enemy.venomStacks > 0) {
    enemy.venomTimer = Math.max(0, enemy.venomTimer - dt);
    enemy.venomTickTimer += dt;
    if (enemy.venomTickTimer >= 0.5) {
      enemy.venomTickTimer -= 0.5;
      const venomDmg = Math.max(
        1,
        Math.round(
          BALANCE_LIMITS.VENOM_BASE_TICK_DAMAGE *
            enemy.venomStacks *
            stats.elementalDamageMultiplier
        )
      );
      enemy.hp -= venomDmg;
    }
    if (enemy.venomTimer <= 0) {
      enemy.venomStacks = 0;
      enemy.venomTickTimer = 0;
    }
  }
}

/**
 * Disparo enemigo justo (GAME_BALANCE_GUIDE §2.2.1):
 * - Tope de proyectiles comunes <= 16
 * - Director de fuego escalonado (1 cada 0.22s)
 * - Sin disparos a quemarropa (>= 115 px) ni desde oscuridad profunda
 * - Telegrafiado obligatorio con mira fija antes de disparar
 * - Reducción -70% durante duelos con Jefe
 */
export function updateFairRangedEnemyAttack(
  state: GameState,
  enemy: EnemyState,
  dt: number,
  dist: number,
  nx: number,
  ny: number,
  stats: EffectiveCombatStats,
  hasBossActive: boolean
): void {
  if (enemy.shootTelegraphTimer > 0) {
    enemy.shootTelegraphTimer = Math.max(0, enemy.shootTelegraphTimer - dt);
    if (enemy.shootTelegraphTimer <= 0) {
      emitRangedEnemyProjectiles(state, enemy);
    }
    return;
  }

  const rateFactor = hasBossActive ? BALANCE_LIMITS.BOSS_ACTIVE_COMMON_SHOOT_RATE_FACTOR : 1;
  enemy.shootTimer -= dt * rateFactor;
  if (enemy.shootTimer > 0) {
    return;
  }

  const maxShootDist = stats.lightRadius + BALANCE_LIMITS.ENEMY_SHOOT_LIGHT_MARGIN;
  if (dist < BALANCE_LIMITS.ENEMY_MIN_SHOOT_DISTANCE || dist > maxShootDist) {
    return;
  }

  const commonBullets = countCommonEnemyBullets(state);
  const neededSlots = enemy.kind === 'cultist' ? 3 : 1;
  if (
    state.enemyFireDirectorCooldown > 0 ||
    commonBullets + neededSlots > BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS
  ) {
    enemy.shootTimer = 0.35;
    return;
  }

  // Fijar dirección antes del telegrafiado para que el jugador siempre pueda esquivar lateralmente
  enemy.telegraphAimX = nx;
  enemy.telegraphAimY = ny;
  enemy.shootTelegraphTimer =
    enemy.kind === 'cultist'
      ? BALANCE_LIMITS.CULTIST_TELEGRAPH_SECONDS
      : BALANCE_LIMITS.EYEBAT_TELEGRAPH_SECONDS;
  state.enemyFireDirectorCooldown = BALANCE_LIMITS.ENEMY_FIRE_DIRECTOR_INTERVAL;
}

export function emitRangedEnemyProjectiles(state: GameState, enemy: EnemyState): void {
  enemy.attackAnimTimer = 0.28;
  const baseAngle = Math.atan2(enemy.telegraphAimY, enemy.telegraphAimX);
  const hasActiveBoss = state.enemies.some((e) => e.isBoss);
  const maxTotalBullets = hasActiveBoss
    ? BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS
    : BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS;
  const canEmitCommonBullet = (): boolean =>
    countCommonEnemyBullets(state) < BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS &&
    state.enemyBullets.length < maxTotalBullets;

  if (enemy.kind === 'cultist') {
    const spread = BALANCE_LIMITS.CULTIST_FAN_HALF_SPREAD_RAD;
    for (const offset of [-spread, 0, spread]) {
      if (!canEmitCommonBullet()) break;
      const a = baseAngle + offset;
      state.enemyBullets.push({
        id: state.nextEntityId++,
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(a) * BALANCE_LIMITS.CULTIST_ORB_SPEED,
        vy: Math.sin(a) * BALANCE_LIMITS.CULTIST_ORB_SPEED,
        radius: 6,
        life: 3.1,
        fromBoss: false
      });
    }
    enemy.shootTimer = 3.6;
    return;
  }

  if (canEmitCommonBullet()) {
    state.enemyBullets.push({
      id: state.nextEntityId++,
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(baseAngle) * BALANCE_LIMITS.EYEBAT_ORB_SPEED,
      vy: Math.sin(baseAngle) * BALANCE_LIMITS.EYEBAT_ORB_SPEED,
      radius: 6,
      life: 3.1,
      fromBoss: false
    });
  }
  enemy.shootTimer = 4.0;
}

export function countCommonEnemyBullets(state: GameState): number {
  let count = 0;
  for (const b of state.enemyBullets) {
    if (!b.fromBoss) count += 1;
  }
  return count;
}

export function updateBossBehavior(
  state: GameState,
  rng: Rng,
  boss: EnemyState,
  dt: number,
  nx: number,
  ny: number,
  chillFactor: number,
  sounds?: GameSoundEvent[],
  onPerfectDodge?: () => void,
  onPlayerHit?: (sounds: GameSoundEvent[]) => void
): void {
  updateUniqueBossAI(boss, dt, nx, ny, chillFactor, {
    player: state.player,
    enemyBullets: state.enemyBullets,
    hazardZones: state.hazardZones,
    rng,
    nextEntityId: () => state.nextEntityId++,
    spawnMinion: (kind, x, y) => {
      if (state.enemies.length >= BALANCE_LIMITS.MAX_ENEMIES) return;
      const spawned = createEnemyForWave(
        state.nextEntityId++,
        state.elapsedSeconds,
        state.player.x,
        state.player.y,
        state.player.level,
        rng,
        false
      );
      spawned.kind = kind;
      spawned.x = x;
      spawned.y = y;
      spawned.shootTimer = kind === 'eyebat' ? 2.4 : 0;
      spawned.shootTelegraphTimer = 0;
      state.enemies.push(spawned);
    },
    onPhaseTwo: (bossName) => {
      state.lastSynergyBanner = bossName.includes('·') ? bossName : `FASE 2: ${bossName}`;
      state.synergyBannerTimer = 2.6;
      addShake(state, 6);
    },
    onPlayerHazardHit: () => {
      if (state.player.dashIframesTimer > 0) {
        onPerfectDodge?.();
      } else if (sounds && onPlayerHit) {
        onPlayerHit(sounds);
      }
    },
    onCentaurImpact: (shake, hitStop) => {
      if (shake > 0) addShake(state, shake);
      if (hitStop > 0) state.bossHitStopTimer = Math.max(state.bossHitStopTimer, hitStop);
    }
  });
}

export function updateHazardZones(
  state: GameState,
  dt: number,
  sounds: GameSoundEvent[],
  onPerfectDodge: () => void,
  onPlayerHit: (sounds: GameSoundEvent[]) => void
): void {
  const zones = state.hazardZones;
  if (zones.length === 0) return;

  const p = state.player;
  let writeIdx = 0;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    z.telegraphTimer -= dt;
    if (z.telegraphTimer > 0) {
      zones[writeIdx++] = z;
      continue;
    }
    if (z.kind !== 'leech_burst') {
      state.shockwaves.push({
        x: z.x,
        y: z.y,
        radius: 10,
        maxRadius: z.radius,
        color: DAWN_PALETTE.crimson,
        life: 0.28,
        maxLife: 0.28
      });
    }
    const dx = p.x - z.x;
    const dy = p.y - z.y;
    if (dx * dx + dy * dy <= z.radius * z.radius) {
      if (p.dashIframesTimer > 0) {
        onPerfectDodge();
      } else {
        onPlayerHit(sounds);
      }
    }
  }
  zones.length = writeIdx;
}
