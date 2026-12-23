import {
  BossTomeCategory,
  BossTomeId,
  SynergyId,
  UpgradeBranchId,
  UpgradeId,
  UpgradeTier
} from '../models/game.models';
import { BOSS_TOME_CATALOG } from './boss-tome-system';
import {
  ALL_BRANCH_IDS,
  ALL_UPGRADE_IDS,
  SYNERGY_CATALOG,
  UPGRADE_CATALOG
} from './catalog';

export type CodexNodeStatus = 'owned' | 'available' | 'locked';
export type CodexSynergyStatus = 'active' | 'partial' | 'locked';

export interface CodexBossTomeEntry {
  id: BossTomeId;
  name: string;
  tag: string;
  category: BossTomeCategory;
  categoryLabel: string;
  upside: string;
  downside?: string;
  description: string;
  accent: 'cream' | 'sage' | 'crimson';
}

export interface CodexUpgradeNode {
  id: UpgradeId;
  name: string;
  tag: string;
  branch: UpgradeBranchId;
  branchLabel: string;
  tier: UpgradeTier;
  tierLabel: string;
  description: string;
  upside?: string;
  downside?: string;
  accent: 'cream' | 'sage' | 'crimson';
  status: CodexNodeStatus;
  synergyNames: readonly string[];
}

export interface CodexBranchTree {
  branch: UpgradeBranchId;
  branchLabel: string;
  ownedCount: number;
  totalCount: number;
  t1: CodexUpgradeNode;
  t2: readonly CodexUpgradeNode[];
  t3: CodexUpgradeNode;
}

export interface CodexSynergyRequirement {
  id: UpgradeId;
  name: string;
  branchLabel: string;
  tierLabel: string;
  owned: boolean;
}

export interface CodexUpgradeTierStep {
  tier: UpgradeTier;
  label: string;
  state: 'owned' | 'current' | 'locked';
}

export interface CodexUpgradeComboPreview {
  synergyName: string;
  partnerLabel: string;
  completesNow: boolean;
}

export interface UpgradeCardInsight {
  branchLabel: string;
  branchProgressLabel: string;
  tier: UpgradeTier;
  tierSteps: readonly CodexUpgradeTierStep[];
  nextNames: readonly string[];
  isApex: boolean;
  combos: readonly CodexUpgradeComboPreview[];
}

export interface CodexSynergyEntry {
  id: SynergyId;
  name: string;
  description: string;
  status: CodexSynergyStatus;
  progressLabel: string;
  requirements: readonly CodexSynergyRequirement[];
}

const SYNERGY_NAMES_BY_UPGRADE: ReadonlyMap<UpgradeId, readonly string[]> = (() => {
  const map = new Map<UpgradeId, string[]>();
  for (const syn of SYNERGY_CATALOG) {
    for (const req of syn.requires) {
      const list = map.get(req) ?? [];
      list.push(syn.name);
      map.set(req, list);
    }
  }
  return map;
})();

function resolveNodeStatus(
  id: UpgradeId,
  upgrades: Partial<Record<UpgradeId, number>>
): CodexNodeStatus {
  if ((upgrades[id] ?? 0) > 0) {
    return 'owned';
  }
  const def = UPGRADE_CATALOG[id];
  if (!def.requiresAny || def.requiresAny.length === 0) {
    return 'available';
  }
  const meetsPrereq = def.requiresAny.some((req) => (upgrades[req] ?? 0) > 0);
  return meetsPrereq ? 'available' : 'locked';
}

function toCodexNode(
  id: UpgradeId,
  upgrades: Partial<Record<UpgradeId, number>>
): CodexUpgradeNode {
  const def = UPGRADE_CATALOG[id];
  return {
    id: def.id,
    name: def.name,
    tag: def.tag,
    branch: def.branch,
    branchLabel: def.branchLabel,
    tier: def.tier,
    tierLabel: `T${def.tier}`,
    description: def.description,
    upside: def.upside,
    downside: def.downside,
    accent: def.accent,
    status: resolveNodeStatus(id, upgrades),
    synergyNames: SYNERGY_NAMES_BY_UPGRADE.get(id) ?? []
  };
}

export function buildOwnedBossTomesList(bossTomes: readonly BossTomeId[] = []): CodexBossTomeEntry[] {
  return bossTomes.map((id) => {
    const def = BOSS_TOME_CATALOG[id];
    return {
      id: def.id,
      name: def.name,
      tag: def.tag,
      category: def.category,
      categoryLabel: def.categoryLabel,
      upside: def.upside,
      downside: def.downside,
      description: def.description,
      accent: def.accent
    };
  });
}

/**
 * Construye el listado detallado de todas las mejoras obtenidas en la partida actual,
 * ordenadas por rama y nivel (T1 -> T2 -> T3).
 */
export function buildOwnedUpgradesList(
  upgrades: Partial<Record<UpgradeId, number>>
): CodexUpgradeNode[] {
  const owned: CodexUpgradeNode[] = [];
  for (const id of ALL_UPGRADE_IDS) {
    if ((upgrades[id] ?? 0) > 0) {
      owned.push(toCodexNode(id, upgrades));
    }
  }
  return owned;
}

/**
 * Construye el árbol completo T1 -> T2a/T2b -> T3 para cada una de las 8 ramas,
 * marcando estado real (obtenida, disponible o bloqueada por tier anterior).
 */
export function buildBranchTrees(
  upgrades: Partial<Record<UpgradeId, number>> = {}
): CodexBranchTree[] {
  return ALL_BRANCH_IDS.map((branch) => {
    const branchIds = ALL_UPGRADE_IDS.filter((id) => UPGRADE_CATALOG[id].branch === branch);
    const nodes = branchIds.map((id) => toCodexNode(id, upgrades));
    const t1 = nodes.find((n) => n.tier === 1)!;
    const t2 = nodes.filter((n) => n.tier === 2);
    const t3 = nodes.find((n) => n.tier === 3)!;
    const ownedCount = nodes.filter((n) => n.status === 'owned').length;

    return {
      branch,
      branchLabel: t1.branchLabel,
      ownedCount,
      totalCount: nodes.length,
      t1,
      t2,
      t3
    };
  });
}

/**
 * Construye la guía de las 8 Sinergias con sus ingredientes exactos (rama + tier)
 * y el progreso actual del jugador (ACTIVA, 1/2 o 0/2).
 */
export function buildSynergyGuide(
  upgrades: Partial<Record<UpgradeId, number>> = {},
  activeSynergies: readonly SynergyId[] = []
): CodexSynergyEntry[] {
  const entries = SYNERGY_CATALOG.map((syn): CodexSynergyEntry => {
    const requirements = syn.requires.map((reqId): CodexSynergyRequirement => {
      const def = UPGRADE_CATALOG[reqId];
      return {
        id: reqId,
        name: def.name,
        branchLabel: def.branchLabel,
        tierLabel: `T${def.tier}`,
        owned: (upgrades[reqId] ?? 0) > 0
      };
    });

    const ownedCount = requirements.filter((r) => r.owned).length;
    const isActive = activeSynergies.includes(syn.id) || ownedCount === requirements.length;
    const status: CodexSynergyStatus = isActive
      ? 'active'
      : ownedCount > 0
        ? 'partial'
        : 'locked';
    const progressLabel = isActive ? 'ACTIVA' : `${ownedCount}/${requirements.length}`;

    return {
      id: syn.id,
      name: syn.name,
      description: syn.description,
      status,
      progressLabel,
      requirements
    };
  });

  // Ordenar mostrando primero las activas y las que están 1/2 en partida
  const order: Record<CodexSynergyStatus, number> = { active: 0, partial: 1, locked: 2 };
  return entries.sort((a, b) => order[a.status] - order[b.status]);
}

/**
 * Resume el progreso de rama, el siguiente paso desbloqueable y las combinaciones
 * de sinergia de una carta de Subida de Nivel sin mutar estado del motor.
 */
export function buildUpgradeCardInsight(
  upgradeId: UpgradeId,
  upgrades: Partial<Record<UpgradeId, number>> = {}
): UpgradeCardInsight {
  const def = UPGRADE_CATALOG[upgradeId];
  const branchIds = ALL_UPGRADE_IDS.filter((id) => UPGRADE_CATALOG[id].branch === def.branch);
  const ownedCount = branchIds.filter((id) => (upgrades[id] ?? 0) > 0).length;

  const tierSteps: CodexUpgradeTierStep[] = ([1, 2, 3] as const).map((tier) => {
    const ownedInTier = branchIds.some(
      (id) => UPGRADE_CATALOG[id].tier === tier && (upgrades[id] ?? 0) > 0
    );
    const state: CodexUpgradeTierStep['state'] =
      tier === def.tier ? 'current' : ownedInTier ? 'owned' : 'locked';
    return { tier, label: `T${tier}`, state };
  });

  const nextNames =
    def.tier === 3
      ? []
      : branchIds
          .map((id) => UPGRADE_CATALOG[id])
          .filter(
            (candidate) =>
              candidate.tier === def.tier + 1 &&
              (!candidate.requiresAny || candidate.requiresAny.includes(upgradeId))
          )
          .map((candidate) => candidate.name);

  const combos: CodexUpgradeComboPreview[] = [];
  for (const syn of SYNERGY_CATALOG) {
    if (!syn.requires.includes(upgradeId)) {
      continue;
    }
    const others = syn.requires.filter((req) => req !== upgradeId);
    const allOthersOwned = others.every((req) => (upgrades[req] ?? 0) > 0);
    const alreadyOwned = (upgrades[upgradeId] ?? 0) > 0;
    if (alreadyOwned && allOthersOwned) {
      continue;
    }
    combos.push({
      synergyName: syn.name,
      partnerLabel: others.map((req) => UPGRADE_CATALOG[req].name).join(' + '),
      completesNow: allOthersOwned
    });
  }

  return {
    branchLabel: def.branchLabel,
    branchProgressLabel: `${ownedCount}/${branchIds.length}`,
    tier: def.tier,
    tierSteps,
    nextNames,
    isApex: def.tier === 3,
    combos
  };
}
