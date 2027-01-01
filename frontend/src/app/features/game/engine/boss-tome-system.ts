import {
  BossChestOption,
  BossTomeDefinition,
  BossTomeId,
  PlayerState,
  Rng,
  SynergyId
} from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';
import { calculateCombatStats } from './stats-calculator';
import {
  applyUpgradeOption,
  findBestSynergyUnlocker,
  findPendingSynergyNameForUpgrade
} from './upgrade-system';
import { UPGRADE_CATALOG } from './catalog';

export const BOSS_TOME_CATALOG: Record<BossTomeId, BossTomeDefinition> = {
  // ── A. TOMOS DIRECTOS (4) ─────────────────────────────────────────────────
  elemental_cataclysm: {
    id: 'elemental_cataclysm',
    category: 'direct',
    categoryLabel: 'TOMO DIRECTO',
    name: 'Tomo del Cataclismo',
    tag: 'ELEM+',
    upside: '+35% daño elemental · +15% prob. quemar/congelar',
    description: 'Potencia Rayo, Fuego, Escarcha y todas las explosiones elementales.',
    accent: 'cream'
  },
  spectral_legion: {
    id: 'spectral_legion',
    category: 'direct',
    categoryLabel: 'TOMO DIRECTO',
    name: 'Tomo de la Legión',
    tag: 'INVO+',
    upside: '+60% daño y +25% vel. de Invocaciones · Lente ×1.75',
    description: 'Transforma tus espíritus, guadañas y lentes en un ejército letal.',
    accent: 'cream'
  },
  piercing_munitions: {
    id: 'piercing_munitions',
    category: 'direct',
    categoryLabel: 'TOMO DIRECTO',
    name: 'Tomo Perforante',
    tag: 'PERF+',
    upside: '+2 perforación · +25% vel. bala · +20% daño arma',
    description: 'Tus disparos atraviesan líneas completas de Brutos y Cultistas.',
    accent: 'cream'
  },
  synergy_convergence: {
    id: 'synergy_convergence',
    category: 'direct',
    categoryLabel: 'TOMO DIRECTO',
    name: 'Tomo de Convergencia',
    tag: 'COMBO',
    upside: 'Otorga 1 carta clave de Sinergia al instante · +15% cadencia',
    description: 'Acelera tu build cerrando (o acercando) una Sinergia activa inmediatamente.',
    accent: 'cream'
  },
  double_crown_tome: {
    id: 'double_crown_tome',
    category: 'direct',
    categoryLabel: 'TOMO DIRECTO',
    name: 'Tomo de la Doble Corona',
    tag: 'HIBR',
    upside: '+22% daño de arma · +22% daño invocación · +22% daño elemental',
    description: 'Potencia por igual las tres familias para cualquier héroe o build híbrida.',
    accent: 'cream'
  },

  // ── B. TOMOS INDIRECTOS / TÁCTICOS (4) ────────────────────────────────────
  strategist_tome: {
    id: 'strategist_tome',
    category: 'tactical',
    categoryLabel: 'TOMO TÁCTICO',
    name: 'Tomo del Estratega',
    tag: 'CTRL+',
    upside: '+4 Rerolls · 4 cartas en cada Level-Up · +20% XP',
    description: 'Control superior del azar para dirigir tu build exactamente a donde querés.',
    accent: 'sage'
  },
  clockmaker_tome: {
    id: 'clockmaker_tome',
    category: 'tactical',
    categoryLabel: 'TOMO TÁCTICO',
    name: 'Tomo del Relojero',
    tag: 'CD-25%',
    upside: '-25% cooldown en todas las pasivas · -15% recarga',
    description: 'Acelera Escudo Sagrado, Tormenta Pasiva, Bola de Fuego y Calor Vital, además de tu recarga.',
    accent: 'sage'
  },
  abyssal_magnet: {
    id: 'abyssal_magnet',
    category: 'tactical',
    categoryLabel: 'TOMO TÁCTICO',
    name: 'Tomo del Imán Abisal',
    tag: 'IMÁN+',
    upside: '+65% radio de imán · +20% luz · aspira toda la XP del mapa',
    description: 'Atrae todas las gemas y Super-Gemas activas sin arriesgarte entre la horda.',
    accent: 'sage'
  },
  living_bastion: {
    id: 'living_bastion',
    category: 'tactical',
    categoryLabel: 'TOMO TÁCTICO',
    name: 'Tomo del Bastión',
    tag: '+HP DEF',
    upside: '+1 corazón máximo · cura 2 corazones · +0.35s invulnerabilidad',
    description: 'Refuerza tu margen defensivo o te prepara para aceptar un Pacto Maldito.',
    accent: 'sage'
  },
  spectral_step: {
    id: 'spectral_step',
    category: 'tactical',
    categoryLabel: 'TOMO TÁCTICO',
    name: 'Tomo del Paso Espectral',
    tag: 'DASH+',
    upside: '+1 carga de Dash (máx. 2 cargas, CD 4.8s por carga)',
    description: 'Al estilo Hermes en Hades: te permite encadenar una segunda esquiva táctica.',
    accent: 'sage'
  },

  // ── C. PACTOS MALDITOS DE ALTO RIESGO / SKILL (6) ─────────────────────────
  pact_of_glass: {
    id: 'pact_of_glass',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto de Cristal',
    tag: 'GLASS',
    upside: '×1.65 daño final (arma y habilidades) · +1 perforación',
    downside: 'Tu vida máxima queda fijada en 1 corazón (Escudo Sagrado sigue activo)',
    description: 'Glass Cannon absoluto: multiplicador real de daño, pero cada esquiva es vital.',
    accent: 'crimson'
  },
  pact_of_colossus: {
    id: 'pact_of_colossus',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto del Cañón Colosal',
    tag: 'COLOS',
    upside: '+75% daño arma · +55% tamaño bala · +2 perf. · +50% empuje',
    downside: '-32% cadencia de disparo · -1 corazón máximo (mín. 1)',
    description: 'Convierte cada disparo en un cañonazo devastador que premia apuntar bien.',
    accent: 'crimson'
  },
  pact_of_pinball: {
    id: 'pact_of_pinball',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto del Rebote Frenético',
    tag: 'REBO+',
    upside: '+4 rebotes · +30% vel. bala · +20% cadencia',
    downside: '-25% daño base por bala',
    description: 'Multiplica impactos para builds de Fuego, Escarcha, Rayo o Balas Segadoras.',
    accent: 'crimson'
  },
  pact_of_broken_chamber: {
    id: 'pact_of_broken_chamber',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto de Recámara Rota',
    tag: 'RÁFAG',
    upside: '+2 proyectiles por disparo · -25% tiempo de recarga',
    downside: '-50% cargador (mín. 1) · -12% daño/bala · +22% dispersión',
    description: 'Ráfagas densas y recargas constantes: letal con pasivas de recarga.',
    accent: 'crimson'
  },
  pact_of_blind_eclipse: {
    id: 'pact_of_blind_eclipse',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto del Eclipse Ciego',
    tag: 'ECLIP',
    upside: '+55% daño total · +18% velocidad de movimiento',
    downside: '-38% radio de luz (leé los ojos y avisos en la oscuridad)',
    description: 'Premia tu lectura visual: poder masivo y agilidad en penumbra cerrada.',
    accent: 'crimson'
  },
  pact_of_iron_stance: {
    id: 'pact_of_iron_stance',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto de Postura Firme',
    tag: 'POSTU',
    upside: 'Quieto: +50% daño · +30% cadencia · +35% empuje',
    downside: 'Moverte disparando te frena -20% extra (soltá disparo para esquivar)',
    description: 'Baile táctico: plantate para barrer la oleada y soltá gatillo para esquivar.',
    accent: 'crimson'
  },
  swift_shadow_pact: {
    id: 'swift_shadow_pact',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto de la Sombra Veloz',
    tag: 'EVADE',
    upside: '-35% CD de Dash (tope 2.4s) · Esquivar orbe da +25% daño por 1.5s',
    downside: '-1 corazón máximo (mín. 1)',
    description: 'Premia esquivar proyectiles al límite con tus i-frames de Dash.',
    accent: 'crimson'
  },
  hungry_legion_pact: {
    id: 'hungry_legion_pact',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto de la Legión Hambrienta',
    tag: 'INVO!',
    upside: '+55% daño de invocación · +25% vel. de invocaciones',
    downside: '-18% daño de bala',
    description: 'Compromete tu build a que tus invocaciones y estelas dominen la arena.',
    accent: 'crimson'
  },
  elemental_crucible_pact: {
    id: 'elemental_crucible_pact',
    category: 'pact',
    categoryLabel: 'PACTO MALDITO',
    name: 'Pacto del Crisol Elemental',
    tag: 'ELEM!',
    upside: '+50% daño elemental · +18% prob. de estado',
    downside: '-15% daño de bala · +12% tiempo de recarga',
    description: 'Convierte estados, rayos, quemaduras y raíces en tu fuente letal principal.',
    accent: 'crimson'
  }
};

export const ALL_BOSS_TOME_IDS: readonly BossTomeId[] = Object.keys(
  BOSS_TOME_CATALOG
) as BossTomeId[];

const DIRECT_TOME_IDS: readonly BossTomeId[] = [
  'elemental_cataclysm',
  'spectral_legion',
  'piercing_munitions',
  'synergy_convergence',
  'double_crown_tome'
];

const TACTICAL_TOME_IDS: readonly BossTomeId[] = [
  'strategist_tome',
  'clockmaker_tome',
  'abyssal_magnet',
  'living_bastion',
  'spectral_step'
];

const PACT_TOME_IDS: readonly BossTomeId[] = [
  'pact_of_glass',
  'pact_of_colossus',
  'pact_of_pinball',
  'pact_of_broken_chamber',
  'pact_of_blind_eclipse',
  'pact_of_iron_stance',
  'swift_shadow_pact',
  'hungry_legion_pact',
  'elemental_crucible_pact'
];

const PACT_SLOT_CHANCE = 0.65;

export interface BossTomeApplyResult {
  tome: BossTomeDefinition;
  unlockedSynergy: SynergyId | null;
  magnetizeAllGems: boolean;
}

/**
 * Genera 3 recompensas exclusivas de Cofre de Jefe:
 * - Slot 1: Tomo Directo (ponderado según la build actual)
 * - Slot 2: Tomo Indirecto / Táctico
 * - Slot 3: Pacto Maldito de Alto Riesgo (~65% chance; garantizado en el 2do cofre si el 1ro no tuvo Pacto)
 */
export function generateBossChestOptions(player: PlayerState, rng: Rng): BossChestOption[] {
  const owned = new Set(player.bossTomes);
  const pickedIds: BossTomeId[] = [];

  const availableDirect = DIRECT_TOME_IDS.filter((id) => !owned.has(id));
  const availableTactical = TACTICAL_TOME_IDS.filter((id) => !owned.has(id));
  const availablePacts = PACT_TOME_IDS.filter((id) => !owned.has(id));

  // Slot 1: Directo ponderado por afinidad con la build
  if (availableDirect.length > 0) {
    const chosen = pickWeightedTome(
      availableDirect,
      (id) => computeDirectTomeWeight(player, id),
      rng
    );
    pickedIds.push(chosen);
  }

  // Slot 2: Indirecto / Táctico
  if (availableTactical.length > 0) {
    const chosen = pickWeightedTome(availableTactical, () => 1, rng);
    pickedIds.push(chosen);
  }

  // Slot 3: Pacto Maldito con alta probabilidad (y garantizado en 2do jefe si aún no salió ninguno)
  const mustGuaranteePact = player.bossChestsOpened >= 1 && player.bossPactsOfferedCount === 0;
  const offerPact =
    availablePacts.length > 0 && (mustGuaranteePact || rng.next() < PACT_SLOT_CHANCE);

  if (offerPact) {
    const chosenPact = pickWeightedTome(availablePacts, () => 1, rng);
    pickedIds.push(chosenPact);
    player.bossPactsOfferedCount += 1;
  }

  // Rellenar hasta 3 opciones con el resto de Tomos no repetidos (si faltan)
  const fallbackPool = [...availableDirect, ...availableTactical, ...availablePacts].filter(
    (id) => !pickedIds.includes(id)
  );
  while (pickedIds.length < 3 && fallbackPool.length > 0) {
    const idx = Math.floor(rng.next() * fallbackPool.length);
    pickedIds.push(fallbackPool.splice(idx, 1)[0]);
  }

  // Respaldo extremo si ya posee los 14 Tomos
  if (pickedIds.length === 0) {
    pickedIds.push('living_bastion', 'abyssal_magnet', 'piercing_munitions');
  }

  return pickedIds.map((tomeId) => toBossChestOption(player, tomeId));
}

export function applyBossTomeOption(
  player: PlayerState,
  option: BossChestOption,
  rng: Rng,
  startingHearts = 4
): BossTomeApplyResult {
  const def = BOSS_TOME_CATALOG[option.tomeId];
  player.gold += option.goldBonus;
  player.bossChestsOpened += 1;

  if (!player.bossTomes.includes(option.tomeId)) {
    player.bossTomes.push(option.tomeId);
  }

  let unlockedSynergy: SynergyId | null = null;
  let magnetizeAllGems = false;

  if (option.tomeId === 'strategist_tome') {
    player.rerollsLeft += 4;
  } else if (option.tomeId === 'abyssal_magnet') {
    magnetizeAllGems = true;
  } else if (option.tomeId === 'synergy_convergence') {
    const targetUpgradeId = findBestSynergyUnlocker(player, rng);
    if (targetUpgradeId) {
      const upDef = UPGRADE_CATALOG[targetUpgradeId];
      unlockedSynergy = applyUpgradeOption(
        player,
        {
          id: `upgrade:${targetUpgradeId}`,
          kind: 'upgrade',
          upgradeId: targetUpgradeId,
          title: upDef.name,
          tag: upDef.tag,
          levelLabel: `T${upDef.tier}`,
          description: upDef.description,
          accent: upDef.accent
        },
        startingHearts
      );
    }
  }

  const stats = calculateCombatStats(player.weaponId, player.upgrades, startingHearts, {
    synergies: player.synergies,
    bossTomes: player.bossTomes,
    isFullHp: player.hearts >= player.maxHearts,
    heroId: player.heroId
  });

  player.maxHearts = stats.maxHearts;
  player.maxAmmo = stats.magazineSize;
  player.ammo = Math.min(player.maxAmmo, player.ammo);
  player.dashMaxCharges = stats.dashMaxCharges;
  player.dashCharges = Math.min(
    player.dashMaxCharges,
    player.dashCharges + (option.tomeId === 'spectral_step' ? 1 : 0)
  );

  if (option.tomeId === 'living_bastion') {
    player.hearts = Math.min(player.maxHearts, player.hearts + 2);
  } else {
    player.hearts = Math.min(player.maxHearts, player.hearts);
  }

  return { tome: def, unlockedSynergy, magnetizeAllGems };
}

function toBossChestOption(player: PlayerState, tomeId: BossTomeId): BossChestOption {
  const def = BOSS_TOME_CATALOG[tomeId];
  let synergyPreview: string | undefined;
  if (tomeId === 'synergy_convergence') {
    const candidate = findBestSynergyUnlocker(player, { next: () => 0 });
    if (candidate) {
      const synName = findPendingSynergyNameForUpgrade(player, candidate);
      synergyPreview = synName
        ? `Desbloquea ${synName} (${UPGRADE_CATALOG[candidate].name})`
        : `Otorga ${UPGRADE_CATALOG[candidate].name}`;
    }
  }

  return {
    id: `tome:${tomeId}`,
    tomeId,
    category: def.category,
    categoryLabel: def.categoryLabel,
    title: def.name,
    tag: def.tag,
    upside: def.upside,
    downside: def.downside,
    description: def.description,
    accent: def.accent,
    synergyPreview,
    goldBonus: BALANCE_LIMITS.BOSS_CHEST_GOLD_BONUS
  };
}

function computeDirectTomeWeight(player: PlayerState, id: BossTomeId): number {
  const hasElemental =
    player.heroId === 'mage' ||
    (player.upgrades.chain_lightning ?? 0) > 0 ||
    (player.upgrades.crimson_flame ?? 0) > 0 ||
    (player.upgrades.night_frost ?? 0) > 0 ||
    (player.upgrades.thorn_seed ?? 0) > 0;
  const hasSummons =
    player.heroId === 'ishamel' ||
    (player.upgrades.ghost_summon ?? 0) > 0 ||
    (player.upgrades.dragon_egg ?? 0) > 0 ||
    (player.upgrades.errant_daggers ?? 0) > 0;

  if (id === 'elemental_cataclysm') return hasElemental ? 2.6 : 0.7;
  if (id === 'spectral_legion') return hasSummons ? 2.6 : 0.65;
  if (id === 'double_crown_tome') return hasElemental && hasSummons ? 2.5 : 1.7;
  if (id === 'synergy_convergence') {
    const hasPending = findBestSynergyUnlocker(player, { next: () => 0 }) !== null;
    return hasPending ? 2.2 : 0.9;
  }
  return 1.6;
}

function pickWeightedTome(
  items: readonly BossTomeId[],
  getWeight: (id: BossTomeId) => number,
  rng: Rng
): BossTomeId {
  let total = 0;
  const weights = items.map((id) => {
    const w = Math.max(0.05, getWeight(id));
    total += w;
    return w;
  });

  let roll = rng.next() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return items[i];
    }
  }
  return items[items.length - 1];
}
