import {
  BossTomeId,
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
  glassAegisBoostActive?: boolean;
  dashPerfectBuffActive?: boolean;
  isMoving?: boolean;
  isFullHp?: boolean;
  synergies?: readonly SynergyId[];
  bossTomes?: readonly BossTomeId[];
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
  const hasTome = (id: BossTomeId): boolean => dynamic.bossTomes?.includes(id) ?? false;
  const standingStill = !dynamic.isMoving;

  // 1. Daño de arma (acumulación aditiva con piso seguro MIN_DAMAGE_MULTIPLIER = 0.25)
  let damageBonusPct = 0;
  if (has('heavy_caliber')) damageBonusPct += 0.25;
  if (has('reaper_rounds')) damageBonusPct += 0.3;
  if (has('fresh_clip') && dynamic.freshClipActive) damageBonusPct += 0.35;
  if (hasSyn('mini_clip')) damageBonusPct += 0.4;
  if (dynamic.empoweredMagActive) damageBonusPct += 0.35;
  if (hasSyn('spectral_fortress') && dynamic.shieldActive) damageBonusPct += 0.2;
  if (hasSyn('glass_aegis') && dynamic.shieldActive) damageBonusPct += 0.35;

  // Ramas de intercambio (Pacto de Cristal y Sobremarcha)
  if (has('crystal_edge')) damageBonusPct += 0.42;
  if (has('heavy_cannon')) damageBonusPct += 0.6;
  if (has('cold_blood') && dynamic.isFullHp) damageBonusPct += 0.32;
  if (has('frenzy_trigger')) damageBonusPct -= 0.18;
  if (has('chaos_ricochet')) damageBonusPct -= 0.2;
  if (has('short_salvo')) damageBonusPct -= 0.1;
  if (has('relentless_hail')) damageBonusPct -= 0.18;

  // Tomos y Pactos de Jefe
  if (hasTome('piercing_munitions')) damageBonusPct += 0.2;
  if (hasTome('pact_of_colossus')) damageBonusPct += 0.75;
  if (hasTome('pact_of_pinball')) damageBonusPct -= 0.25;
  if (hasTome('pact_of_broken_chamber')) damageBonusPct -= 0.12;
  if (hasTome('pact_of_blind_eclipse')) damageBonusPct += 0.55;
  if (hasTome('pact_of_iron_stance') && standingStill) damageBonusPct += 0.5;
  if (dynamic.dashPerfectBuffActive) damageBonusPct += BALANCE_LIMITS.DASH_PERFECT_BUFF_BONUS;

  // Multiplicadores reales de Glass Cannon (1 ♥ máx): se aplican al daño final para premiar el riesgo extremo
  const glassFinalMult =
    (has('glass_heart') ? 1.45 : 1) * (hasTome('pact_of_glass') ? 1.65 : 1);
  const damageMult =
    Math.max(BALANCE_LIMITS.MIN_DAMAGE_MULTIPLIER, 1 + damageBonusPct) * glassFinalMult;
  const damage = Math.max(1, Math.round(weapon.damage * damageMult));

  // 2. Cadencia de disparo (aditiva con piso seguro MIN_FIRE_RATE_PER_SECOND = 0.45)
  let fireRateBonusPct = 0;
  if (has('double_shot')) fireRateBonusPct -= 0.1;
  if (has('fan_fire')) fireRateBonusPct += 0.1;
  if (has('full_barrage')) fireRateBonusPct += 0.22;
  if (has('quick_hands')) fireRateBonusPct += 0.15;
  if (has('run_and_gun') && dynamic.isMoving) fireRateBonusPct += 0.15;
  if (dynamic.generatorActive) fireRateBonusPct += 0.25;
  if (has('heavy_cannon')) fireRateBonusPct -= 0.22;
  if (has('frenzy_trigger')) fireRateBonusPct += 0.42;
  if (has('relentless_hail')) fireRateBonusPct += 0.32;
  if (hasTome('synergy_convergence')) fireRateBonusPct += 0.15;
  if (hasTome('pact_of_colossus')) fireRateBonusPct -= 0.32;
  if (hasTome('pact_of_pinball')) fireRateBonusPct += 0.2;
  if (hasTome('pact_of_iron_stance') && standingStill) fireRateBonusPct += 0.3;

  const fireRate = Math.max(
    BALANCE_LIMITS.MIN_FIRE_RATE_PER_SECOND,
    weapon.fireRate * Math.max(0.35, 1 + fireRateBonusPct)
  );

  // 3. Cargador y tiempo de recarga (pisos seguros >= 1 bala y >= 0.28s)
  let magMultiplier = 1;
  if (has('extended_mag')) magMultiplier += 0.4;
  if (has('short_salvo')) magMultiplier -= 0.45;
  let magazineSize = Math.max(1, Math.round(weapon.magazineSize * Math.max(0.25, magMultiplier)));
  if (hasSyn('mini_clip')) {
    magazineSize = Math.max(1, Math.floor(magazineSize / 2));
  }
  if (hasTome('pact_of_broken_chamber')) {
    magazineSize = Math.max(1, Math.floor(magazineSize / 2));
  }

  let reloadSpeedBonus = 0;
  if (has('quick_hands')) reloadSpeedBonus += 0.33;
  if (has('extended_mag')) reloadSpeedBonus += 0.18;
  if (has('short_salvo')) reloadSpeedBonus += 0.25;
  if (has('glass_heart')) reloadSpeedBonus += 0.2;
  if (hasSyn('mini_clip')) reloadSpeedBonus += 0.65;
  if (hasSyn('lightning_drum')) reloadSpeedBonus += 0.3;
  if (hasTome('clockmaker_tome')) reloadSpeedBonus += 0.18;
  if (hasTome('pact_of_broken_chamber')) reloadSpeedBonus += 0.33;
  const reloadTime = Math.max(
    BALANCE_LIMITS.MIN_RELOAD_TIME_SECONDS,
    weapon.reloadTime / (1 + reloadSpeedBonus)
  );

  // 4. Proyectiles, dispersión y tamaño de bala
  let extraProjectiles = 0;
  if (has('double_shot')) {
    extraProjectiles += weapon.projectilesPerShot >= 3 ? 2 : 1;
  }
  if (has('full_barrage')) extraProjectiles += 1;
  if (has('short_salvo')) extraProjectiles += weapon.projectilesPerShot >= 3 ? 2 : 1;
  if (has('relentless_hail')) extraProjectiles += 1;
  if (hasTome('pact_of_broken_chamber')) extraProjectiles += 2;

  const projectilesPerShot = weapon.projectilesPerShot + extraProjectiles;
  const rawSpread =
    weapon.spreadRad +
    (extraProjectiles > 0 ? 0.1 : 0) +
    (has('relentless_hail') ? 0.22 : 0) +
    (hasTome('pact_of_broken_chamber') ? 0.22 : 0);
  const spreadRad = Math.min(BALANCE_LIMITS.MAX_PLAYER_BULLET_SPREAD_RAD, rawSpread);

  const bulletSizeMult =
    1 + (has('heavy_cannon') ? 0.45 : 0) + (hasTome('pact_of_colossus') ? 0.55 : 0);
  const bulletRadius = Math.min(
    BALANCE_LIMITS.MAX_PLAYER_BULLET_RADIUS,
    Number((weapon.bulletRadius * bulletSizeMult).toFixed(2))
  );

  // 5. Movilidad, luz, imán y corazones (Hard Caps: vel <= 390, luz >= 115, corazones >= 1)
  let moveBonusPct = 0;
  if (has('swift_steps')) moveBonusPct += 0.14;
  if (has('cold_blood') && dynamic.isFullHp) moveBonusPct += 0.18;
  if (hasTome('pact_of_blind_eclipse')) moveBonusPct += 0.18;
  if (dynamic.glassAegisBoostActive) moveBonusPct += 0.28;

  const moveSpeed = Math.min(
    BALANCE_LIMITS.MAX_PLAYER_MOVE_SPEED,
    Math.round(BALANCE_LIMITS.BASE_MOVE_SPEED * (1 + moveBonusPct))
  );

  const baseFiringMove =
    has('run_and_gun') || has('relentless_hail') ? 1 : BALANCE_LIMITS.FIRING_MOVE_FACTOR;
  const firingMoveFactor = hasTome('pact_of_iron_stance')
    ? Math.max(BALANCE_LIMITS.MIN_FIRING_MOVE_FACTOR, baseFiringMove - 0.2)
    : baseFiringMove;

  const hasGlassCap = has('glass_heart') || hasTome('pact_of_glass');
  const rawHearts =
    startingHearts +
    (has('dark_heart') ? 2 : 0) +
    (hasTome('living_bastion') ? 1 : 0) -
    (has('crystal_edge') ? 1 : 0) -
    (hasTome('pact_of_colossus') ? 1 : 0) -
    (hasTome('swift_shadow_pact') ? 1 : 0);
  const maxHearts = hasGlassCap ? 1 : Math.max(1, rawHearts);

  const magnetMult = 1 + (has('swift_steps') ? 0.3 : 0) + (hasTome('abyssal_magnet') ? 0.65 : 0);
  const magnetRadius = Math.round(BASE_MAGNET_RADIUS * magnetMult);

  const lightMult =
    1 +
    (has('swift_steps') ? 0.15 : 0) +
    (hasTome('abyssal_magnet') ? 0.2 : 0) -
    (hasTome('pact_of_blind_eclipse') ? 0.38 : 0);
  const lightRadius = Math.max(
    BALANCE_LIMITS.MIN_LIGHT_RADIUS,
    Math.round(BASE_LIGHT_RADIUS * lightMult)
  );

  // 6. Perforación, rebotes, empuje, elementos, cooldowns e invocaciones
  const pierce =
    weapon.pierce +
    (has('lethal_pierce') ? 2 : 0) +
    (has('heavy_cannon') ? 2 : 0) +
    (has('glass_heart') ? 1 : 0) +
    (hasSyn('piercing_cannon') ? 1 : 0) +
    (hasTome('piercing_munitions') ? 2 : 0) +
    (hasTome('pact_of_glass') ? 1 : 0) +
    (hasTome('pact_of_colossus') ? 2 : 0);

  const bounces = Math.min(
    BALANCE_LIMITS.MAX_PLAYER_BOUNCES,
    (has('ricochet') ? 2 : 0) +
      (has('chaos_ricochet') ? 2 : 0) +
      (hasSyn('lethal_pinball') ? 1 : 0) +
      (hasTome('pact_of_pinball') ? 4 : 0)
  );

  const speedMult =
    1 +
    (has('lethal_pierce') ? 0.18 : 0) +
    (has('chaos_ricochet') ? 0.2 : 0) +
    (hasTome('piercing_munitions') ? 0.25 : 0) +
    (hasTome('pact_of_pinball') ? 0.3 : 0);
  const bulletSpeed = Math.round(weapon.bulletSpeed * speedMult);

  const kbMult =
    1 +
    (has('heavy_caliber') ? 0.25 : 0) +
    (has('crystal_edge') ? 0.2 : 0) +
    (has('heavy_cannon') ? 0.3 : 0) +
    (hasTome('pact_of_colossus') ? 0.5 : 0) +
    (hasTome('pact_of_iron_stance') && standingStill ? 0.35 : 0);
  const knockback = Math.round(weapon.knockback * kbMult);

  const cooldownMultiplier = hasTome('clockmaker_tome') ? 0.75 : 1;
  const shieldMaxCooldown = Math.max(
    BALANCE_LIMITS.MIN_SHIELD_COOLDOWN,
    Math.round(BALANCE_LIMITS.BASE_SHIELD_COOLDOWN * cooldownMultiplier)
  );
  const dashMaxCharges = hasTome('spectral_step') ? 2 : 1;
  const baseDashCd = hasTome('spectral_step')
    ? BALANCE_LIMITS.DASH_TWO_CHARGE_COOLDOWN
    : BALANCE_LIMITS.DASH_BASE_COOLDOWN;
  const dashCooldown = Math.max(
    BALANCE_LIMITS.DASH_MIN_COOLDOWN,
    Number((baseDashCd * cooldownMultiplier * (hasTome('swift_shadow_pact') ? 0.65 : 1)).toFixed(2))
  );

  const elementalDamageMultiplier =
    (1 +
      (hasTome('elemental_cataclysm') ? 0.35 : 0) +
      (hasTome('pact_of_blind_eclipse') ? 0.55 : 0)) *
    glassFinalMult;
  const elementalProcBonus = hasTome('elemental_cataclysm') ? 0.15 : 0;

  const summonFireRateMultiplier =
    1 +
    (has('spectral_bond') ? 0.5 : 0) +
    (hasSyn('spectral_fortress') && dynamic.shieldActive ? 0.45 : 0) +
    (hasTome('spectral_legion') ? 0.25 : 0);
  const summonDamageMultiplier =
    (1 +
      (hasSyn('spectral_fortress') && dynamic.shieldActive ? 0.2 : 0) +
      (hasTome('spectral_legion') ? 0.4 : 0) +
      (hasTome('pact_of_blind_eclipse') ? 0.55 : 0)) *
    glassFinalMult;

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
    bulletRadius,
    pierce,
    bounces,
    knockback,
    magnetRadius,
    lightRadius,
    shieldMaxCooldown,
    cooldownMultiplier,
    dashMaxCharges,
    dashCooldown,
    elementalDamageMultiplier,
    elementalProcBonus,
    xpGainMultiplier: hasTome('strategist_tome') ? 1.2 : 1,
    levelUpOptionCount: hasTome('strategist_tome') ? 4 : 3,
    invulnerableDuration:
      BALANCE_LIMITS.PLAYER_INVULNERABLE_SECONDS + (hasTome('living_bastion') ? 0.35 : 0),
    magicLensDamageMultiplier: hasTome('spectral_legion') ? 1.75 : 1.5,
    ricochetDamageFactor: hasSyn('lethal_pinball')
      ? 1.15
      : hasTome('pact_of_pinball')
        ? 0.85
        : 0.75,
    pierceBonusPerHit: hasSyn('piercing_cannon') ? 0.2 : 0,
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
