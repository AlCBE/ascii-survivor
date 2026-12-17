import {
  EffectiveCombatStats,
  PrimaryWeaponId,
  UpgradeId
} from '../models/game.models';
import { WEAPON_CATALOG } from './catalog';

const BASE_MOVE_SPEED = 205;
const BASE_MAGNET_RADIUS = 86;
const BASE_LIGHT_RADIUS = 250;

export function calculateCombatStats(
  weaponId: PrimaryWeaponId,
  upgrades: Partial<Record<UpgradeId, number>>,
  startingHearts = 4
): EffectiveCombatStats {
  const weapon = WEAPON_CATALOG[weaponId];
  const lvl = (id: UpgradeId): number => upgrades[id] ?? 0;

  const pierceLvl = lvl('pierce');
  const reloadLvl = lvl('quick_reload');
  const swiftLvl = lvl('swiftness');
  const doubleLvl = lvl('double_shot');

  const magazineSize = Math.max(
    1,
    Math.round(weapon.magazineSize * (1 + reloadLvl * 0.25))
  );
  const reloadTime = Math.max(0.32, weapon.reloadTime * Math.pow(0.78, reloadLvl));
  const damage = Math.round(weapon.damage * (1 + pierceLvl * 0.22));
  const fireRate = weapon.fireRate * (1 + reloadLvl * 0.08);
  const projectilesPerShot = weapon.projectilesPerShot + doubleLvl;
  const spreadRad = weapon.spreadRad + (doubleLvl > 0 ? 0.08 : 0);

  return {
    maxHearts: startingHearts + lvl('vitality'),
    moveSpeed: Math.round(BASE_MOVE_SPEED * (1 + swiftLvl * 0.13)),
    firingMoveFactor: 0.68,
    damage,
    fireInterval: 1 / fireRate,
    magazineSize,
    reloadTime,
    projectilesPerShot,
    spreadRad,
    bulletSpeed: weapon.bulletSpeed,
    bulletRadius: weapon.bulletRadius,
    pierce: weapon.pierce + pierceLvl,
    bounces: lvl('ricochet'),
    knockback: weapon.knockback,
    magnetRadius: Math.round(BASE_MAGNET_RADIUS * (1 + swiftLvl * 0.3)),
    lightRadius: Math.round(BASE_LIGHT_RADIUS * (1 + swiftLvl * 0.12)),
    lightningLevel: lvl('lightning'),
    blastLevel: lvl('blast'),
    frostLevel: lvl('frost'),
    ghostLevel: lvl('ghost_summon')
  };
}
