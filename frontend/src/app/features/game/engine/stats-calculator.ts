import {
  EffectiveCombatStats,
  PrimaryWeaponId,
  SynergyId,
  UpgradeId
} from '../models/game.models';
import { WEAPON_CATALOG } from './catalog';
import { BALANCE_LIMITS } from './combat-balance';

const BASE_MAGNET_RADIUS = 86;
const BASE_LIGHT_RADIUS = 250;

export interface DynamicCombatContext {
  freshClipActive?: boolean;
  generatorActive?: boolean;
  empoweredMagActive?: boolean;
  shieldActive?: boolean;
  isMoving?: boolean;
  synergies?: readonly SynergyId[];
}

export function calculateCombatStats(
  weaponId: PrimaryWeaponId,
  upgrades: Partial<Record<UpgradeId, number>>,
  startingHearts = 4,
  dynamic: DynamicCombatContext = {}
): EffectiveCombatStats {
  const weapon = WEAPON_CATALOG[weaponId];
  const has = (id: UpgradeId): boolean => (upgrades[id] ?? 0) > 0;
  const hasSyn = (id: SynergyId): boolean => dynamic.synergies?.includes(id) ?? false;

  // 1. Daño de arma (acumulación aditiva dentro de la categoría — GAME_BALANCE_GUIDE §3.3)
  let damageBonusPct = 0;
  if (has('heavy_caliber')) damageBonusPct += 0.25;
  if (has('reaper_rounds')) damageBonusPct += 0.3;
  if (has('fresh_clip') && dynamic.freshClipActive) damageBonusPct += 0.35;
  if (hasSyn('mini_clip')) damageBonusPct += 0.4;
  if (dynamic.empoweredMagActive) damageBonusPct += 0.35;
  if (hasSyn('spectral_fortress') && dynamic.shieldActive) damageBonusPct += 0.2;

  const damage = Math.max(1, Math.round(weapon.damage * (1 + damageBonusPct)));

  // 2. Cadencia de disparo (aditiva)
  let fireRateBonusPct = 0;
  if (has('double_shot')) fireRateBonusPct -= 0.1;
  if (has('fan_fire')) fireRateBonusPct += 0.1;
  if (has('full_barrage')) fireRateBonusPct += 0.22;
  if (has('quick_hands')) fireRateBonusPct += 0.15;
  if (has('run_and_gun') && dynamic.isMoving) fireRateBonusPct += 0.15;
  if (dynamic.generatorActive) fireRateBonusPct += 0.25;

  const fireRate = Math.max(0.4, weapon.fireRate * (1 + fireRateBonusPct));

  // 3. Cargador y tiempo de recarga (con Hard Cap >= 0.28s)
  let magMultiplier = 1;
  if (has('extended_mag')) magMultiplier += 0.4;
  let magazineSize = Math.max(1, Math.round(weapon.magazineSize * magMultiplier));
  if (hasSyn('mini_clip')) {
    magazineSize = Math.max(1, Math.floor(magazineSize / 2));
  }

  let reloadSpeedBonus = 0;
  if (has('quick_hands')) reloadSpeedBonus += 0.33;
  if (has('extended_mag')) reloadSpeedBonus += 0.18;
  if (hasSyn('mini_clip')) reloadSpeedBonus += 0.65;
  const reloadTime = Math.max(
    BALANCE_LIMITS.MIN_RELOAD_TIME_SECONDS,
    weapon.reloadTime / (1 + reloadSpeedBonus)
  );

  // 4. Proyectiles por disparo
  let extraProjectiles = 0;
  if (has('double_shot')) {
    extraProjectiles += weapon.projectilesPerShot >= 3 ? 2 : 1;
  }
  if (has('full_barrage')) {
    extraProjectiles += 1;
  }
  const projectilesPerShot = weapon.projectilesPerShot + extraProjectiles;
  const spreadRad = weapon.spreadRad + (extraProjectiles > 0 ? 0.1 : 0);

  // 5. Movilidad, luz, imán y corazones (con Hard Cap <= 390 px/s)
  let moveBonusPct = 0;
  if (has('swift_steps')) moveBonusPct += 0.14;
  const moveSpeed = Math.min(
    BALANCE_LIMITS.MAX_PLAYER_MOVE_SPEED,
    Math.round(BALANCE_LIMITS.BASE_MOVE_SPEED * (1 + moveBonusPct))
  );
  const firingMoveFactor = has('run_and_gun') ? 1 : BALANCE_LIMITS.FIRING_MOVE_FACTOR;

  const maxHearts = startingHearts + (has('dark_heart') ? 2 : 0);
  const magnetRadius = Math.round(BASE_MAGNET_RADIUS * (has('swift_steps') ? 1.3 : 1));
  const lightRadius = Math.round(BASE_LIGHT_RADIUS * (has('swift_steps') ? 1.15 : 1));

  // 6. Perforación, rebotes, empuje e invocaciones
  const pierce = weapon.pierce + (has('lethal_pierce') ? 2 : 0);
  const bounces = has('ricochet') ? 2 : 0;
  const bulletSpeed = Math.round(weapon.bulletSpeed * (has('lethal_pierce') ? 1.18 : 1));
  const knockback = Math.round(weapon.knockback * (has('heavy_caliber') ? 1.25 : 1));

  const summonFireRateMultiplier =
    1 +
    (has('spectral_bond') ? 0.5 : 0) +
    (hasSyn('spectral_fortress') && dynamic.shieldActive ? 0.45 : 0);
  const summonDamageMultiplier = 1 + (hasSyn('spectral_fortress') && dynamic.shieldActive ? 0.2 : 0);

  return {
    maxHearts,
    moveSpeed,
    firingMoveFactor,
    damage,
    totalShotDamage: damage * projectilesPerShot,
    fireInterval: 1 / fireRate,
    magazineSize,
    reloadTime,
    projectilesPerShot,
    spreadRad,
    bulletSpeed,
    bulletRadius: weapon.bulletRadius,
    pierce,
    bounces,
    knockback,
    magnetRadius,
    lightRadius,
    shieldMaxCooldown: BALANCE_LIMITS.BASE_SHIELD_COOLDOWN,
    summonDamageMultiplier,
    summonFireRateMultiplier,
    hasLightning: has('chain_lightning'),
    hasFire: has('crimson_flame'),
    hasFrost: has('night_frost'),
    hasGhost: has('ghost_summon'),
    hasScythes: has('orbital_scythes'),
    hasMagicLens: has('magic_lens')
  };
}
