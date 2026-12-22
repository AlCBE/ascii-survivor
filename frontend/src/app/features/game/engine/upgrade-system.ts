import {
  ChestReward,
  PlayerState,
  Rng,
  SynergyId,
  UpgradeBranchId,
  UpgradeId,
  UpgradeOption,
  UpgradePlaystyleTag
} from '../models/game.models';
import { ALL_UPGRADE_IDS, SYNERGY_CATALOG, UPGRADE_CATALOG } from './catalog';
import { calculateCombatStats } from './stats-calculator';

export const ORGANIC_WEIGHTS = {
  NEW_BRANCH_BASE: 1.0,
  ACTIVE_BRANCH_CONTINUATION: 2.6,
  SYNERGY_COMPLETION: 3.5,
  SYNERGY_IN_ACTIVE_BRANCH: 4.2,
  DOMINANT_PLAYSTYLE_MULTIPLIER: 1.5,
  HERO_AFFINITY_MULTIPLIER: 1.35
} as const;

export function isUpgradeEligible(player: PlayerState, id: UpgradeId): boolean {
  const def = UPGRADE_CATALOG[id];
  const current = player.upgrades[id] ?? 0;
  if (current >= def.maxLevel) {
    return false;
  }

  if (!def.requiresAny || def.requiresAny.length === 0) {
    return true;
  }

  return def.requiresAny.some((req) => (player.upgrades[req] ?? 0) > 0);
}

/**
 * Calcula el peso probabilístico orgánico de una mejora en el sorteo de Level-Up:
 * - 1.0x rama nueva (siempre hay variedad/sorpresa)
 * - 2.4x continuación T2/T3 de una rama ya abierta (NO garantiza 100%, inclina la probabilidad)
 * - 3.2x (o 4.0x si también es rama activa) carta que completa una Sinergia conectada
 * - x1.4 afinidad suave hacia el estilo predominante (Estadísticas/Armas vs Elemental/Invocaciones)
 */
export function calculateOrganicUpgradeWeight(
  player: PlayerState,
  upgradeId: UpgradeId,
  activeBranches: ReadonlySet<UpgradeBranchId>,
  dominantStyle: UpgradePlaystyleTag | null
): number {
  const def = UPGRADE_CATALOG[upgradeId];
  const isActiveBranch = activeBranches.has(def.branch);
  const completesSynergy = findPendingSynergyHint(player, upgradeId) !== undefined;

  let weight: number = ORGANIC_WEIGHTS.NEW_BRANCH_BASE;
  if (completesSynergy && isActiveBranch) {
    weight = ORGANIC_WEIGHTS.SYNERGY_IN_ACTIVE_BRANCH;
  } else if (completesSynergy) {
    weight = ORGANIC_WEIGHTS.SYNERGY_COMPLETION;
  } else if (isActiveBranch) {
    weight = ORGANIC_WEIGHTS.ACTIVE_BRANCH_CONTINUATION;
  }

  if (dominantStyle !== null && def.playstyle === dominantStyle) {
    weight *= ORGANIC_WEIGHTS.DOMINANT_PLAYSTYLE_MULTIPLIER;
  } else if (
    dominantStyle === null &&
    ((player.heroId === 'ishamel' && def.playstyle === 'summon') ||
      (player.heroId === 'mage' && def.playstyle === 'elemental'))
  ) {
    weight *= ORGANIC_WEIGHTS.HERO_AFFINITY_MULTIPLIER;
  }

  return weight;
}

/**
 * Genera opciones de Level-Up usando probabilidad ponderada orgánica (sin forzar 100%
 * una carta específica, pero favoreciendo continuaciones T2/T3, sinergias y estilo activo).
 */
export function generateUpgradeOptions(
  player: PlayerState,
  rng: Rng,
  count = 3,
  excludeIds: readonly string[] = []
): UpgradeOption[] {
  const allEligible: UpgradeOption[] = [];

  for (const id of ALL_UPGRADE_IDS) {
    if (!isUpgradeEligible(player, id)) {
      continue;
    }

    const def = UPGRADE_CATALOG[id];
    const synergyHint = findPendingSynergyHint(player, id);
    allEligible.push({
      id: `upgrade:${id}`,
      kind: 'upgrade',
      upgradeId: id,
      title: def.name,
      tag: def.tag,
      branchLabel: def.branchLabel,
      tierLabel: `T${def.tier}`,
      levelLabel: `T${def.tier} · ${def.branchLabel}`,
      description: def.description,
      upside: def.upside,
      downside: def.downside,
      accent: def.accent,
      synergyHint
    });
  }

  if (allEligible.length === 0) {
    return [
      {
        id: 'heal:heart',
        kind: 'heal',
        title: 'Sangre Nocturna',
        tag: '+HP',
        levelLabel: 'CURAR',
        description: 'Restaura 1 corazón perdido inmediatamente.',
        accent: 'crimson'
      },
      {
        id: 'gold:souls',
        kind: 'gold',
        title: 'Esencia Oscura',
        tag: '+ALMAS',
        levelLabel: '+50',
        description: 'Otorga 50 almas para desbloquear runas permanentes.',
        accent: 'cream'
      }
    ];
  }

  const freshPool =
    excludeIds.length > 0
      ? allEligible.filter((opt) => !excludeIds.includes(opt.id))
      : allEligible;
  const pool = freshPool.length >= Math.min(count, allEligible.length) ? freshPool : allEligible;

  if (count >= pool.length) {
    return pickWeightedDistinct(pool, count, () => 1, rng);
  }

  const activeBranches = getActiveBranches(player);
  const dominantStyle = resolveDominantPlaystyle(player);

  return pickWeightedDistinct(
    pool,
    count,
    (opt) =>
      opt.upgradeId
        ? calculateOrganicUpgradeWeight(player, opt.upgradeId, activeBranches, dominantStyle)
        : 1,
    rng
  );
}

export function applyUpgradeOption(
  player: PlayerState,
  option: UpgradeOption,
  startingHearts = 4
): SynergyId | null {
  if (option.kind === 'heal') {
    player.hearts = Math.min(player.maxHearts, player.hearts + 1);
    return null;
  }

  if (option.kind === 'gold') {
    player.gold += 50;
    return null;
  }

  if (!option.upgradeId) {
    return null;
  }

  const id = option.upgradeId;
  const maxLvl = UPGRADE_CATALOG[id].maxLevel;
  player.upgrades[id] = Math.min(maxLvl, (player.upgrades[id] ?? 0) + 1);

  const unlocked = unlockAvailableSynergy(player);

  const stats = calculateCombatStats(player.weaponId, player.upgrades, startingHearts, {
    synergies: player.synergies,
    bossTomes: player.bossTomes,
    isFullHp: player.hearts >= player.maxHearts
  });
  player.maxHearts = stats.maxHearts;
  player.maxAmmo = stats.magazineSize;
  player.ammo = Math.min(player.maxAmmo, player.ammo);

  if (id === 'dark_heart') {
    player.hearts = Math.min(player.maxHearts, player.hearts + 1);
  } else {
    player.hearts = Math.min(player.maxHearts, player.hearts);
  }
  if (id === 'holy_shield') {
    player.holyShieldReady = true;
    player.holyShieldCooldown = 0;
  }

  return unlocked;
}

export function unlockAvailableSynergy(player: PlayerState): SynergyId | null {
  for (const syn of SYNERGY_CATALOG) {
    if (player.synergies.includes(syn.id)) {
      continue;
    }

    const [a, b] = syn.requires;
    if ((player.upgrades[a] ?? 0) > 0 && (player.upgrades[b] ?? 0) > 0) {
      player.synergies.push(syn.id);
      return syn.id;
    }
  }
  return null;
}

export function findPendingSynergyNameForUpgrade(
  player: PlayerState,
  candidate: UpgradeId
): string | undefined {
  for (const syn of SYNERGY_CATALOG) {
    if (player.synergies.includes(syn.id)) {
      continue;
    }
    const [a, b] = syn.requires;
    if (candidate === a && (player.upgrades[b] ?? 0) > 0) {
      return syn.name;
    }
    if (candidate === b && (player.upgrades[a] ?? 0) > 0) {
      return syn.name;
    }
  }
  return undefined;
}

export function findBestSynergyUnlocker(player: PlayerState, rng: Rng): UpgradeId | null {
  const eligible = ALL_UPGRADE_IDS.filter((id) => isUpgradeEligible(player, id));
  if (eligible.length === 0) {
    return null;
  }
  const unlockers = eligible.filter((id) => findPendingSynergyHint(player, id) !== undefined);
  const source = unlockers.length > 0 ? unlockers : eligible;
  return source[Math.floor(rng.next() * source.length)];
}

export function resolveTomeChestReward(
  player: PlayerState,
  rng: Rng,
  startingHearts = 4
): ChestReward {
  const goldBonus = 40 + Math.floor(rng.next() * 35);
  player.gold += goldBonus;

  const picked = findBestSynergyUnlocker(player, rng);

  if (picked) {
    const def = UPGRADE_CATALOG[picked];
    const unlockedSynergy = applyUpgradeOption(
      player,
      {
        id: `upgrade:${picked}`,
        kind: 'upgrade',
        upgradeId: picked,
        title: def.name,
        tag: def.tag,
        levelLabel: '',
        description: def.description,
        accent: def.accent
      },
      startingHearts
    );

    if (unlockedSynergy) {
      const synDef = SYNERGY_CATALOG.find((s) => s.id === unlockedSynergy)!;
      return {
        title: '¡SINERGIA DESBLOQUEADA!',
        subtitle: `${def.name} activó ${synDef.name}: ${synDef.description}`,
        highlight: synDef.name,
        goldBonus
      };
    }

    return {
      title: 'TOMO DE PODER',
      subtitle: def.description,
      highlight: `${def.name} (T${def.tier})`,
      goldBonus
    };
  }

  player.hearts = Math.min(player.maxHearts, player.hearts + 1);
  return {
    title: 'TOMO ANCESTRAL',
    subtitle: 'Todas las mejoras completadas. Recuperás 1 corazón y almas extra.',
    highlight: '+1 CORAZÓN',
    goldBonus: goldBonus + 60
  };
}

function getActiveBranches(player: PlayerState): Set<UpgradeBranchId> {
  const branches = new Set<UpgradeBranchId>();
  for (const id of ALL_UPGRADE_IDS) {
    if ((player.upgrades[id] ?? 0) > 0) {
      branches.add(UPGRADE_CATALOG[id].branch);
    }
  }
  return branches;
}

function resolveDominantPlaystyle(player: PlayerState): UpgradePlaystyleTag | null {
  const counts: Record<UpgradePlaystyleTag, number> = {
    weapon: 0,
    elemental: 0,
    summon: 0
  };
  for (const id of ALL_UPGRADE_IDS) {
    if ((player.upgrades[id] ?? 0) > 0) {
      counts[UPGRADE_CATALOG[id].playstyle] += 1;
    }
  }
  const ranked = (Object.entries(counts) as [UpgradePlaystyleTag, number][]).sort(
    (a, b) => b[1] - a[1]
  );
  if (ranked[0][1] >= 2 && ranked[0][1] >= ranked[1][1] + 1) {
    return ranked[0][0];
  }
  return null;
}

function findPendingSynergyHint(player: PlayerState, candidate: UpgradeId): string | undefined {
  const name = findPendingSynergyNameForUpgrade(player, candidate);
  return name ? `SINERGIA: ${name}` : undefined;
}

function pickWeightedDistinct<T>(
  items: readonly T[],
  count: number,
  getWeight: (item: T) => number,
  rng: Rng
): T[] {
  const pool = items.map((item) => ({ item, weight: Math.max(0.05, getWeight(item)) }));
  const out: T[] = [];
  const limit = Math.min(count, pool.length);

  for (let i = 0; i < limit; i++) {
    let totalWeight = 0;
    for (let j = 0; j < pool.length; j++) {
      totalWeight += pool[j].weight;
    }

    let roll = rng.next() * totalWeight;
    let chosenIdx = pool.length - 1;
    for (let j = 0; j < pool.length; j++) {
      roll -= pool[j].weight;
      if (roll <= 0) {
        chosenIdx = j;
        break;
      }
    }

    out.push(pool[chosenIdx].item);
    pool.splice(chosenIdx, 1);
  }

  return out;
}
