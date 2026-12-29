import {
  DAWN_PALETTE,
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState,
  Rng,
  UpgradeId
} from '../models/game.models';
import { BALANCE_LIMITS, calculateElementalDamage } from './combat-balance';
import { addShake, findNearestEnemy, spawnFloatingText } from './engine-effects';

export type LightningExplosionFn = (
  origin: EnemyState,
  radius: number,
  damage: number,
  color: string,
  applyFrost: boolean,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
) => void;

const LIGHTNING_NODE_IDS: readonly UpgradeId[] = [
  'chain_lightning',
  'energized',
  'passive_storm',
  'electro_mastery'
];

function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return (state.player.upgrades[id] ?? 0) > 0;
}

export function countLightningNodes(state: GameState): number {
  let count = 0;
  for (const id of LIGHTNING_NODE_IDS) {
    if (hasUpgrade(state, id)) count += 1;
  }
  return count;
}

export function computeLightningDamage(
  state: GameState,
  stats: EffectiveCombatStats,
  multiplier: number
): number {
  const base = 20 + (hasUpgrade(state, 'electro_mastery') ? 18 : 0);
  const raw = calculateElementalDamage(base, stats.totalShotDamage, 0.2, 28);
  return Math.round(raw * multiplier * stats.elementalDamageMultiplier);
}

export function updatePassiveStorm(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn
): void {
  if (!hasUpgrade(state, 'passive_storm') || state.enemies.length === 0) {
    return;
  }
  const p = state.player;
  p.passiveStormTimer -= dt;
  if (p.passiveStormTimer > 0) {
    return;
  }
  p.passiveStormTimer = Math.max(
    0.85,
    BALANCE_LIMITS.PASSIVE_STORM_INTERVAL * stats.cooldownMultiplier
  );
  triggerChainLightning(state, rng, p.x, p.y, stats, 0.7, sounds, triggerExplosion);
}

export function triggerChainLightning(
  state: GameState,
  rng: Rng,
  originX: number,
  originY: number,
  stats: EffectiveCombatStats,
  damageMultiplier: number,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn,
  preferredFirstTarget?: EnemyState
): void {
  const jumps = 2 + (hasUpgrade(state, 'electro_mastery') ? 1 : 0);
  const dmg = computeLightningDamage(state, stats, damageMultiplier);
  triggerLightningBurst(
    state,
    rng,
    originX,
    originY,
    jumps,
    dmg,
    stats,
    sounds,
    triggerExplosion,
    preferredFirstTarget
  );
}

export function triggerLightningBurst(
  state: GameState,
  rng: Rng,
  originX: number,
  originY: number,
  bolts: number,
  damage: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn,
  preferredFirstTarget?: EnemyState,
  isMageStorm = false
): void {
  const p = state.player;
  const hitIds: number[] = [];
  let fromX = originX;
  let fromY = originY;
  const hasMastery = hasUpgrade(state, 'electro_mastery');
  const hasOverload = p.synergies.includes('overload');

  for (let i = 0; i < bolts; i++) {
    const target =
      i === 0 && preferredFirstTarget && preferredFirstTarget.hp > 0
        ? preferredFirstTarget
        : findNearestEnemy(state, fromX, fromY, 340, hitIds);
    if (!target) break;

    hitIds.push(target.id);
    const rootBoost =
      target.rootTimer > 0 &&
      (hasUpgrade(state, 'dry_brambles') || p.synergies.includes('night_conductor'))
        ? 1.25
        : 1;
    const hitDmg = Math.round(damage * rootBoost);
    target.hp -= hitDmg;
    target.hitFlashTimer = 0.1;
    spawnFloatingText(state, target.x, target.y - target.radius - 6, `!${hitDmg}`, DAWN_PALETTE.cream);
    if (
      target.rootTimer > 0 &&
      p.synergies.includes('night_conductor') &&
      i === bolts - 1 &&
      bolts < 6
    ) {
      bolts += 1;
    }
    if (state.lightningArcs.length >= 24) {
      state.lightningArcs.shift();
    }
    const isDivineStrike = i === 0 && !isMageStorm;
    const isStormStrike = i === 0 && isMageStorm;
    const arcLife = isDivineStrike || isStormStrike ? 0.28 : 0.22;
    state.lightningArcs.push({
      x1: fromX,
      y1: fromY,
      x2: target.x,
      y2: target.y,
      life: arcLife,
      maxLife: arcLife,
      isDivineStrike,
      isMageStorm: isStormStrike
    });

    // Energizado (T2a Rayo): 22% chance de recargar 2 balas (CD 0.45s)
    if (hasUpgrade(state, 'energized') && p.energizedCooldown <= 0 && rng.next() < 0.22) {
      p.energizedCooldown = BALANCE_LIMITS.ENERGIZED_COOLDOWN;
      p.ammo = Math.min(p.maxAmmo, p.ammo + 2);
      if (p.synergies.includes('reload_storm')) {
        p.generatorTimer = 2.0;
      }
    }

    // Maestría Eléctrica (T3): onda eléctrica en área
    if (hasMastery) {
      triggerExplosion(
        target,
        56,
        Math.round(damage * 0.45),
        DAWN_PALETTE.cream,
        false,
        stats,
        sounds
      );
    }

    // Sinergia Sobrecarga: Rayo sobre enemigo quemándose detona daño en área
    if (hasOverload && target.burnTimer > 0) {
      const overloadDmg = Math.round(36 * stats.elementalDamageMultiplier);
      triggerExplosion(
        target,
        78,
        overloadDmg,
        DAWN_PALETTE.crimson,
        false,
        stats,
        sounds
      );
    }

    fromX = target.x;
    fromY = target.y;
  }

  if (hitIds.length > 0) {
    addShake(state, 2.2);
    if (!sounds.includes('lightning')) sounds.push('lightning');
  }
}
