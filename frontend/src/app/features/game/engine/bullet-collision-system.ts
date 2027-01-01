import {
  BulletState,
  DAWN_PALETTE,
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState,
  Rng,
  UpgradeId
} from '../models/game.models';
import { extendFireTrailSegment } from './arena-zones-system';
import { BALANCE_LIMITS } from './combat-balance';
import { applyEclipseBulletEffects } from './eclipse-hero-system';
import { resolvePredatorEchoMultiplier } from './enemy-ai-system';
import { findNearestEnemy, spawnFloatingText, spawnParticles } from './engine-effects';
import {
  countLightningNodes,
  LightningExplosionFn,
  triggerChainLightning,
  triggerLightningBurst
} from './lightning-system';
import { spawnHomingDagger } from './summons-system';

export interface BulletHitCallbacks {
  spawnRootZoneAt: (x: number, y: number) => void;
  triggerExplosion: LightningExplosionFn;
}

function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return (state.player.upgrades[id] ?? 0) > 0;
}

export function applyBurn(enemy: EnemyState): void {
  enemy.burnTimer = 3.0;
  enemy.burnStacks = Math.min(3, Math.max(1, enemy.burnStacks + 1));
}

export function applyChill(
  state: GameState,
  enemy: EnemyState,
  stats: EffectiveCombatStats
): void {
  const duration = enemy.isBoss ? BALANCE_LIMITS.BOSS_CHILL_MAX_DURATION : 2.0;
  enemy.chillTimer = Math.max(enemy.chillTimer, duration);

  if (state.player.synergies.includes('frost_fire')) {
    applyBurn(enemy);
  }

  if (hasUpgrade(state, 'frostbite') && enemy.frostbiteCooldown <= 0) {
    const pct = enemy.isBoss
      ? BALANCE_LIMITS.BOSS_FROSTBITE_HP_PCT
      : BALANCE_LIMITS.COMMON_FROSTBITE_HP_PCT;
    const dmg = Math.max(4, Math.round(enemy.maxHp * pct));
    enemy.hp -= dmg;
    enemy.frostbiteCooldown = enemy.isBoss
      ? BALANCE_LIMITS.BOSS_FROSTBITE_COOLDOWN
      : BALANCE_LIMITS.COMMON_FROSTBITE_COOLDOWN;
    spawnFloatingText(state, enemy.x, enemy.y - enemy.radius - 8, `*${dmg}`, DAWN_PALETTE.cream);
  }

  void stats;
}

export function updateBullets(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  callbacks: BulletHitCallbacks
): void {
  const p = state.player;
  const bullets = state.bullets;
  const hasLens = stats.hasMagicLens;
  const lensX = hasLens ? p.x + Math.cos(p.lensAngle) * 82 : 0;
  const lensY = hasLens ? p.y + Math.sin(p.lensAngle) * 82 : 0;
  const hasPiercingPrism = p.synergies.includes('piercing_prism');

  let writeIdx = 0;

  for (let i = 0; i < bullets.length; i++) {
    const b = bullets[i];
    b.life -= dt;
    if (b.life <= 0) {
      continue;
    }

    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.isDragon && b.leavesFireTrail) {
      extendFireTrailSegment(state, b);
    }

    if (hasLens && !b.fromGhost && !b.amplifiedByLens) {
      const ldx = b.x - lensX;
      const ldy = b.y - lensY;
      if (ldx * ldx + ldy * ldy <= 26 * 26) {
        b.amplifiedByLens = true;
        b.damage = Math.round(b.damage * stats.magicLensDamageMultiplier);
        b.radius = Math.min(
          BALANCE_LIMITS.MAX_PLAYER_BULLET_RADIUS,
          b.radius * (hasPiercingPrism ? 1.55 : 1.35)
        );
        if (hasPiercingPrism) {
          b.pierce += 2;
        }
      }
    }

    let alive = true;
    for (let j = 0; j < state.enemies.length; j++) {
      const enemy = state.enemies[j];
      if (enemy.hp <= 0 || b.hitEnemyIds.includes(enemy.id)) {
        continue;
      }

      const dx = enemy.x - b.x;
      const dy = enemy.y - b.y;
      const hitDist = enemy.radius + b.radius;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        applyBulletHit(state, rng, enemy, b, stats, sounds, callbacks);
        b.hitEnemyIds.push(enemy.id);

        if (b.bouncesLeft > 0) {
          const nextTarget = findNearestEnemy(state, enemy.x, enemy.y, 260, b.hitEnemyIds);
          if (nextTarget) {
            b.bouncesLeft -= 1;
            const maxBounceDmg = Math.max(12, Math.round(stats.damage * 2.5));
            b.damage = Math.min(
              maxBounceDmg,
              Math.max(1, Math.round(b.damage * stats.ricochetDamageFactor))
            );
            const speed = Math.hypot(b.vx, b.vy);
            const angle = Math.atan2(nextTarget.y - b.y, nextTarget.x - b.x);
            b.vx = Math.cos(angle) * speed;
            b.vy = Math.sin(angle) * speed;
            if (b.isDragon && b.leavesFireTrail) {
              // Abrir una nueva línea de fuego independiente para la trayectoria del rebote
              b.trailSegmentId = undefined;
            }
            if (p.synergies.includes('rebound_echo') && p.reboundEchoCooldown <= 0) {
              p.reboundEchoCooldown = BALANCE_LIMITS.REBOUND_ECHO_COOLDOWN;
              spawnHomingDagger(state, b.x, b.y, nextTarget, stats);
            }
            continue;
          }
        }

        b.pierce -= 1;
        if (b.pierce <= 0) {
          alive = false;
          break;
        }
      }
    }

    if (alive) {
      bullets[writeIdx++] = b;
    }
  }

  bullets.length = writeIdx;
}

function applyBulletHit(
  state: GameState,
  rng: Rng,
  enemy: EnemyState,
  bullet: BulletState,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  callbacks: BulletHitCallbacks
): void {
  const p = state.player;
  const pierceBonusMult =
    stats.pierceBonusPerHit > 0 && bullet.hitEnemyIds.length > 0
      ? 1 + Math.min(0.8, bullet.hitEnemyIds.length * stats.pierceBonusPerHit)
      : 1;
  const predatorMult = bullet.fromGhost ? resolvePredatorEchoMultiplier(state, enemy) : 1;
  const angelVulnMult =
    enemy.angelMarkTimer > 0 ? 1 + BALANCE_LIMITS.ECLIPSE_ANGEL_VULN_BONUS : 1;
  const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
  // Escudo frontal del Bastión: reduce 50% solo daño directo frontal no perforante
  let shieldBlocked = false;
  if (
    enemy.kind === 'bastion' &&
    !bullet.fromGhost &&
    !bullet.isFireball &&
    bullet.pierce <= 1
  ) {
    const faceX = p.x - enemy.x;
    const faceY = p.y - enemy.y;
    const faceLen = Math.hypot(faceX, faceY) || 1;
    const incDot = (-(bullet.vx / speed) * (faceX / faceLen)) + (-(bullet.vy / speed) * (faceY / faceLen));
    if (incDot > BALANCE_LIMITS.BASTION_SHIELD_DOT_THRESHOLD) {
      shieldBlocked = true;
    }
  }
  const rawDamage =
    bullet.damage * pierceBonusMult * predatorMult * angelVulnMult *
    (shieldBlocked ? BALANCE_LIMITS.BASTION_FRONTAL_DAMAGE_FACTOR : 1);
  const appliedDamage = Math.max(1, Math.round(rawDamage));
  enemy.hp -= appliedDamage;
  enemy.hitFlashTimer = 0.085;
  if (shieldBlocked) {
    enemy.attackAnimTimer = Math.max(enemy.attackAnimTimer, 0.28);
  }

  if (bullet.eclipseTag) {
    applyEclipseBulletEffects(
      state,
      enemy,
      bullet.eclipseTag,
      appliedDamage,
      stats,
      sounds,
      callbacks.triggerExplosion
    );
  }

  if (bullet.fromGhost && hasUpgrade(state, 'scorching_breath')) {
    applyBurn(enemy);
  }
  if (
    bullet.fromGhost &&
    hasUpgrade(state, 'ember_scales') &&
    p.fireballCooldown <= 0 &&
    enemy.burnTimer > 0
  ) {
    p.fireballCooldown = BALANCE_LIMITS.EMBER_SCALE_BLAST_COOLDOWN;
    callbacks.triggerExplosion(
      enemy,
      48,
      Math.round(14 * stats.summonDamageMultiplier),
      DAWN_PALETTE.crimson,
      false,
      stats,
      sounds
    );
  }
  if (
    bullet.fromGhost &&
    p.synergies.includes('draconic_pyre') &&
    enemy.burnTimer > 0
  ) {
    enemy.hp -= Math.round(14 * stats.elementalDamageMultiplier);
  }

  if (bullet.isFireball) {
    detonateFireball(state, bullet.x, bullet.y, appliedDamage, sounds);
  }

  const canTriggerElements = !bullet.fromGhost || hasUpgrade(state, 'spectral_bond');
  const isHeavyBolt = p.weaponId === 'crossbow' && !bullet.fromGhost && !bullet.isSplinter;

  if (
    canTriggerElements &&
    stats.hasThornSeed &&
    p.thornSeedCooldown <= 0 &&
    rng.next() < (isHeavyBolt ? 0.44 + stats.elementalProcBonus : 0.22 + stats.elementalProcBonus * 0.5)
  ) {
    p.thornSeedCooldown = BALANCE_LIMITS.THORN_SEED_COOLDOWN;
    callbacks.spawnRootZoneAt(enemy.x, enemy.y);
  }

  if (bullet.isFrostShard) {
    applyChill(state, enemy, stats);
  } else if (
    canTriggerElements &&
    stats.hasFrost &&
    (isHeavyBolt || rng.next() < 0.35 + stats.elementalProcBonus)
  ) {
    applyChill(state, enemy, stats);
  }

  if (
    canTriggerElements &&
    stats.hasFire &&
    (isHeavyBolt || rng.next() < 0.5 + stats.elementalProcBonus)
  ) {
    applyBurn(enemy);
  }

  // Rayo en Cadena (T1 Rayo): se activa cada 3 impactos de bala principal (CD interno 0.22s); virote pesado suma 2
  if (
    stats.hasLightning &&
    !bullet.fromGhost &&
    !bullet.isSplinter &&
    !bullet.isFireball &&
    !bullet.isFrostShard
  ) {
    p.lightningHitCounter += isHeavyBolt ? 2 : 1;
    if (
      p.lightningHitCounter >= BALANCE_LIMITS.CHAIN_LIGHTNING_HITS_REQUIRED &&
      p.chainLightningCooldown <= 0
    ) {
      p.lightningHitCounter = 0;
      p.chainLightningCooldown = BALANCE_LIMITS.CHAIN_LIGHTNING_COOLDOWN;
      triggerChainLightning(
        state,
        rng,
        enemy.x,
        enemy.y,
        stats,
        1,
        sounds,
        callbacks.triggerExplosion,
        enemy
      );
    }
  }

  // Pasiva de Subfusiles Tormenta: Chispa Viva (10% al impactar, CD 0.22s)
  if (
    p.weaponId === 'smg' &&
    !bullet.fromGhost &&
    !bullet.isSplinter &&
    p.sparkCooldown <= 0 &&
    rng.next() < 0.1
  ) {
    p.sparkCooldown = BALANCE_LIMITS.SMG_SPARK_COOLDOWN;
    const sparkDmg = Math.round(
      (14 + countLightningNodes(state) * 5) * stats.elementalDamageMultiplier
    );
    triggerLightningBurst(
      state,
      rng,
      enemy.x,
      enemy.y,
      1,
      sparkDmg,
      stats,
      sounds,
      callbacks.triggerExplosion
    );
  }

  if (enemy.hp <= 0 && bullet.fromGhost && hasUpgrade(state, 'spectral_harvest') && p.spectralHarvestCooldown <= 0) {
    const next = findNearestEnemy(state, enemy.x, enemy.y, 340, [enemy.id]);
    if (next) {
      p.spectralHarvestCooldown = BALANCE_LIMITS.SPECTRAL_HARVEST_COOLDOWN;
      spawnHomingDagger(state, enemy.x, enemy.y, next, stats);
    }
  }

  // Balas Segadoras (T3 Balística): ejecuta comunes <15% HP
  if (
    !enemy.isBoss &&
    enemy.hp > 0 &&
    hasUpgrade(state, 'reaper_rounds') &&
    enemy.hp / enemy.maxHp < 0.15
  ) {
    enemy.hp = 0;
  }

  const kbFactor =
    enemy.isBoss
      ? 0.18
      : enemy.kind === 'bastion'
        ? 0.28
        : enemy.kind === 'brute'
          ? 0.45
          : enemy.kind === 'hound'
            ? 1.05
            : 1;
  enemy.x += (bullet.vx / speed) * bullet.knockback * kbFactor;
  enemy.y += (bullet.vy / speed) * bullet.knockback * kbFactor;

  spawnFloatingText(
    state,
    enemy.x,
    enemy.y - enemy.radius - 4,
    `${appliedDamage}`,
    shieldBlocked
      ? DAWN_PALETTE.sage
      : bullet.isEmpowered
        ? DAWN_PALETTE.crimson
        : DAWN_PALETTE.cream
  );
  if (bullet.isEmpowered) {
    spawnParticles(state, rng, bullet.x, bullet.y, DAWN_PALETTE.crimson, 5, 135);
    spawnParticles(state, rng, bullet.x, bullet.y, DAWN_PALETTE.cream, 3, 110);
    let aceImpacts = 0;
    for (let k = 0; k < state.shockwaves.length; k++) {
      if (state.shockwaves[k].kind === 'ace_impact') aceImpacts++;
    }
    if (aceImpacts < 6) {
      state.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 8,
        maxRadius: 30,
        color: DAWN_PALETTE.crimson,
        life: 0.24,
        maxLife: 0.24,
        kind: 'ace_impact'
      });
    }
  } else {
    spawnParticles(state, rng, bullet.x, bullet.y, DAWN_PALETTE.cream, 3, 95);
  }

  if (!sounds.includes('hit')) {
    sounds.push('hit');
  }
}

function detonateFireball(
  state: GameState,
  x: number,
  y: number,
  damage: number,
  sounds: GameSoundEvent[]
): void {
  const radius = 68;
  const rSq = radius * radius;
  state.shockwaves.push({
    x,
    y,
    radius: 12,
    maxRadius: radius,
    color: DAWN_PALETTE.crimson,
    life: 0.24,
    maxLife: 0.24
  });

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    if (dx * dx + dy * dy <= rSq) {
      enemy.hp -= Math.round(damage * 0.75);
      enemy.hitFlashTimer = 0.1;
      applyBurn(enemy);
    }
  }
  sounds.push('blast');
}
