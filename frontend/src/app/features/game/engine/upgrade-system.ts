import {
  ChestReward,
  PlayerState,
  Rng,
  SynergyId,
  UpgradeId,
  UpgradeOption
} from '../models/game.models';
import { ALL_UPGRADE_IDS, SYNERGY_CATALOG, UPGRADE_CATALOG } from './catalog';
import { calculateCombatStats } from './stats-calculator';

export function generateUpgradeOptions(
  player: PlayerState,
  rng: Rng,
  count = 3
): UpgradeOption[] {
  const candidates: UpgradeOption[] = [];

  for (const id of ALL_UPGRADE_IDS) {
    const def = UPGRADE_CATALOG[id];
    const current = player.upgrades[id] ?? 0;
    if (current >= def.maxLevel) {
      continue;
    }

    const synergyHint = findPendingSynergyHint(player, id);
    candidates.push({
      id: `upgrade:${id}`,
      kind: 'upgrade',
      upgradeId: id,
      title: def.name,
      tag: def.tag,
      levelLabel: current === 0 ? 'NUEVA' : `NVL ${current + 1}/${def.maxLevel}`,
      description: def.description,
      accent: def.accent,
      synergyHint
    });
  }

  if (candidates.length === 0) {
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

  return pickDistinct(candidates, count, rng);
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

  const stats = calculateCombatStats(player.weaponId, player.upgrades, startingHearts);
  player.maxHearts = stats.maxHearts;
  player.maxAmmo = stats.magazineSize;
  player.ammo = Math.min(player.maxAmmo, player.ammo);

  if (id === 'vitality') {
    player.hearts = Math.min(player.maxHearts, player.hearts + 1);
  }

  return unlockAvailableSynergy(player);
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

  const upgradable = ALL_UPGRADE_IDS.filter(
    (id) => (player.upgrades[id] ?? 0) < UPGRADE_CATALOG[id].maxLevel
  );

  if (upgradable.length > 0) {
    const picked = upgradable[Math.floor(rng.next() * upgradable.length)];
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

    const newLevel = player.upgrades[picked] ?? 1;
    return {
      title: 'TOMO DE PODER',
      subtitle: def.description,
      highlight: `${def.name} NVL ${newLevel}`,
      goldBonus
    };
  }

  player.hearts = Math.min(player.maxHearts, player.hearts + 1);
  return {
    title: 'TOMO ANCESTRAL',
    subtitle: 'Todas las mejoras al máximo. Recuperás 1 ♥ y almas extra.',
    highlight: '+1 CORAZÓN',
    goldBonus: goldBonus + 60
  };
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
