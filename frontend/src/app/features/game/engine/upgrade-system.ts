import {
  ChestReward,
  PlayerState,
  Rng,
  SynergyId,
  UpgradeBranchId,
  UpgradeId,
  UpgradeOption
} from '../models/game.models';
import { ALL_UPGRADE_IDS, SYNERGY_CATALOG, UPGRADE_CATALOG } from './catalog';
import { calculateCombatStats } from './stats-calculator';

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
 * Genera opciones de Level-Up con protección anti-dilución (GAME_BALANCE_GUIDE §4):
 * si el jugador ya abrió ramas o tiene sinergias listas, prioriza al menos 1 opción
 * que avance una rama activa o complete una Sinergia.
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
        tag: '+♥',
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
    return pickDistinct(pool, count, rng);
  }

  const activeBranches = getActiveBranches(player);
  const focused = pool.filter(
    (opt) =>
      opt.synergyHint !== undefined ||
      (opt.upgradeId !== undefined && activeBranches.has(UPGRADE_CATALOG[opt.upgradeId].branch))
  );

  const selected: UpgradeOption[] = [];
  if (focused.length > 0) {
    const first = focused[Math.floor(rng.next() * focused.length)];
    selected.push(first);
  }

  const remaining = pool.filter((opt) => !selected.some((s) => s.id === opt.id));
  const rest = pickDistinct(remaining, count - selected.length, rng);
  return [...selected, ...rest];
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
    synergies: player.synergies
  });
  player.maxHearts = stats.maxHearts;
  player.maxAmmo = stats.magazineSize;
  player.ammo = Math.min(player.maxAmmo, player.ammo);

  if (id === 'dark_heart') {
    player.hearts = Math.min(player.maxHearts, player.hearts + 1);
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

export function resolveTomeChestReward(
  player: PlayerState,
  rng: Rng,
  startingHearts = 4
): ChestReward {
  const goldBonus = 40 + Math.floor(rng.next() * 35);
  player.gold += goldBonus;

  const eligible = ALL_UPGRADE_IDS.filter((id) => isUpgradeEligible(player, id));

  if (eligible.length > 0) {
    const synergyUnlockers = eligible.filter((id) => findPendingSynergyHint(player, id) !== undefined);
    const source = synergyUnlockers.length > 0 ? synergyUnlockers : eligible;
    const picked = source[Math.floor(rng.next() * source.length)];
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
    subtitle: 'Todas las mejoras completadas. Recuperás 1 ♥ y almas extra.',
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

function findPendingSynergyHint(player: PlayerState, candidate: UpgradeId): string | undefined {
  for (const syn of SYNERGY_CATALOG) {
    if (player.synergies.includes(syn.id)) {
      continue;
    }
    const [a, b] = syn.requires;
    if (candidate === a && (player.upgrades[b] ?? 0) > 0) {
      return `SINERGIA: ${syn.name}`;
    }
    if (candidate === b && (player.upgrades[a] ?? 0) > 0) {
      return `SINERGIA: ${syn.name}`;
    }
  }
  return undefined;
}

function pickDistinct<T>(items: T[], count: number, rng: Rng): T[] {
  const pool = [...items];
  const out: T[] = [];
  const limit = Math.min(count, pool.length);

  for (let i = 0; i < limit; i++) {
    const idx = Math.floor(rng.next() * pool.length);
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }

  return out;
}
