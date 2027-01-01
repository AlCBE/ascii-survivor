import {
  BossArchetypeId,
  BossTomeId,
  SynergyId,
  UpgradeId
} from '../models/game.models';
import { BOSS_DEFINITIONS_BY_ID } from './boss-patterns';
import { SYNERGY_CATALOG, UPGRADE_CATALOG } from './catalog';

export type BossDuelBuildId = 'normal' | 'elemental' | 'hybrid' | 'summon';
export type BossDuelMode = 'soul' | 'preset';

export interface BossDuelConfig {
  readonly bossId: BossArchetypeId;
  readonly buildId: BossDuelBuildId;
  readonly mode?: BossDuelMode;
}

export interface BossDuelBossPreset {
  readonly id: BossArchetypeId;
  readonly name: string;
  readonly shortName: string;
  readonly timeLabel: string;
  readonly spawnSeconds: number;
  readonly level: number;
  readonly upgradeCount: number;
  readonly tomeCount: number;
  readonly soulHp: number;
  readonly phasesLabel: string;
  readonly summary: string;
}

export interface BossDuelBuildPreset {
  readonly id: BossDuelBuildId;
  readonly name: string;
  readonly tag: string;
  readonly summary: string;
  readonly accent: 'cream' | 'sage' | 'crimson';
  readonly upgrades: readonly UpgradeId[];
  readonly tomes: readonly BossTomeId[];
}

export interface BossDuelSnapshot {
  readonly boss: BossDuelBossPreset;
  readonly build: BossDuelBuildPreset;
  readonly upgrades: Partial<Record<UpgradeId, number>>;
  readonly synergies: SynergyId[];
  readonly bossTomes: BossTomeId[];
  readonly level: number;
  readonly spawnSeconds: number;
}

export const BOSS_DUEL_BOSSES: readonly BossDuelBossPreset[] = [
  {
    id: 'abyssal_watcher',
    name: BOSS_DEFINITIONS_BY_ID.abyssal_watcher.name,
    shortName: 'Vigía Abisal',
    timeLabel: '04:00',
    spawnSeconds: BOSS_DEFINITIONS_BY_ID.abyssal_watcher.spawnSeconds,
    level: 13,
    upgradeCount: 12,
    tomeCount: 0,
    soulHp: 3800,
    phasesLabel: '2 FASES',
    summary: 'Orbes en abanico y presión temprana del Acto I.'
  },
  {
    id: 'thorn_colossus',
    name: BOSS_DEFINITIONS_BY_ID.thorn_colossus.name,
    shortName: 'Coloso de Espinas',
    timeLabel: '09:00',
    spawnSeconds: BOSS_DEFINITIONS_BY_ID.thorn_colossus.spawnSeconds,
    level: 20,
    upgradeCount: 18,
    tomeCount: 1,
    soulHp: 5600,
    phasesLabel: '3 FASES',
    summary: 'Salto sísmico, armadura progresiva y dash lateral.'
  },
  {
    id: 'eclipse_centaur',
    name: BOSS_DEFINITIONS_BY_ID.eclipse_centaur.name,
    shortName: 'Centauro del Velo',
    timeLabel: '14:00',
    spawnSeconds: BOSS_DEFINITIONS_BY_ID.eclipse_centaur.spawnSeconds,
    level: 25,
    upgradeCount: 22,
    tomeCount: 2,
    soulHp: 5400,
    phasesLabel: '2 FASES · 0 ORBES',
    summary: 'Guadaña arrojadiza, embestida X y corte gigante curvo.'
  },
  {
    id: 'night_herald',
    name: BOSS_DEFINITIONS_BY_ID.night_herald.name,
    shortName: 'Heraldo de la Noche',
    timeLabel: '18:30',
    spawnSeconds: BOSS_DEFINITIONS_BY_ID.night_herald.spawnSeconds,
    level: 29,
    upgradeCount: 26,
    tomeCount: 3,
    soulHp: 7500,
    phasesLabel: '3 FASES',
    summary: 'Guillotina, zigzag Z, Sol Negro, clones y Doble Caída.'
  }
];

export const BOSS_DUEL_BUILDS: readonly BossDuelBuildPreset[] = [
  {
    id: 'normal',
    name: 'Normal',
    tag: 'BALA',
    summary: 'Balística, multidisparo, recarga rápida y rebote.',
    accent: 'cream',
    upgrades: [
      'heavy_caliber',
      'double_shot',
      'quick_hands',
      'ricochet',
      'splinter',
      'fresh_clip',
      'fan_fire',
      'frenzy_trigger',
      'lethal_pierce',
      'extended_mag',
      'chaos_ricochet',
      'reaper_rounds',
      'swift_steps',
      'holy_shield',
      'full_barrage',
      'last_stand',
      'short_salvo',
      'relentless_hail',
      'dark_heart',
      'run_and_gun',
      'chain_lightning',
      'energized',
      'crimson_flame',
      'combustion',
      'night_frost',
      'dragon_egg'
    ],
    tomes: ['piercing_munitions', 'clockmaker_tome', 'living_bastion']
  },
  {
    id: 'elemental',
    name: 'Elemental',
    tag: 'ELEM',
    summary: 'Rayo, fuego, escarcha y raíces con control continuo.',
    accent: 'sage',
    upgrades: [
      'chain_lightning',
      'crimson_flame',
      'night_frost',
      'thorn_seed',
      'energized',
      'combustion',
      'frostbite',
      'dry_brambles',
      'fireball',
      'ice_shards',
      'venom_sprout',
      'quick_hands',
      'swift_steps',
      'holy_shield',
      'electro_mastery',
      'soothing_heat',
      'glacial_shatter',
      'night_jungle',
      'passive_storm',
      'double_shot',
      'ricochet',
      'dark_heart',
      'extended_mag',
      'heavy_caliber',
      'fresh_clip',
      'fan_fire'
    ],
    tomes: ['elemental_cataclysm', 'clockmaker_tome', 'living_bastion']
  },
  {
    id: 'hybrid',
    name: 'Híbrido',
    tag: 'HIBR',
    summary: 'Daño de bala + explosiones elementales + escudo.',
    accent: 'crimson',
    upgrades: [
      'heavy_caliber',
      'double_shot',
      'quick_hands',
      'ricochet',
      'crimson_flame',
      'combustion',
      'chain_lightning',
      'energized',
      'swift_steps',
      'holy_shield',
      'splinter',
      'fresh_clip',
      'fireball',
      'night_frost',
      'fan_fire',
      'lethal_pierce',
      'frostbite',
      'frenzy_trigger',
      'chaos_ricochet',
      'full_barrage',
      'reaper_rounds',
      'dark_heart',
      'extended_mag',
      'electro_mastery',
      'ice_shards',
      'last_stand'
    ],
    tomes: ['double_crown_tome', 'clockmaker_tome', 'piercing_munitions']
  },
  {
    id: 'summon',
    name: 'Invocación',
    tag: 'INVO',
    summary: 'Dagas errantes, espíritus, guadañas y cría dragón.',
    accent: 'sage',
    upgrades: [
      'errant_daggers',
      'ghost_summon',
      'dragon_egg',
      'orbital_scythes',
      'soul_choir',
      'magic_lens',
      'scorching_breath',
      'swift_steps',
      'holy_shield',
      'quick_hands',
      'spectral_bond',
      'predator_echo',
      'ember_scales',
      'double_shot',
      'ricochet',
      'spectral_harvest',
      'elder_dragon',
      'crimson_flame',
      'combustion',
      'dark_heart',
      'heavy_caliber',
      'lethal_pierce',
      'frenzy_trigger',
      'chaos_ricochet',
      'fresh_clip',
      'chain_lightning'
    ],
    tomes: ['spectral_legion', 'living_bastion', 'clockmaker_tome']
  }
];

export const ALL_BOSS_DUEL_BOSS_IDS: readonly BossArchetypeId[] = BOSS_DUEL_BOSSES.map(
  (boss) => boss.id
);

export const ALL_BOSS_DUEL_BUILD_IDS: readonly BossDuelBuildId[] = BOSS_DUEL_BUILDS.map(
  (build) => build.id
);

export function isBossDuelBossId(value: string | null | undefined): value is BossArchetypeId {
  return Boolean(value && ALL_BOSS_DUEL_BOSS_IDS.includes(value as BossArchetypeId));
}

export function isBossDuelBuildId(value: string | null | undefined): value is BossDuelBuildId {
  return Boolean(value && ALL_BOSS_DUEL_BUILD_IDS.includes(value as BossDuelBuildId));
}

export function isBossDuelMode(value: string | null | undefined): value is BossDuelMode {
  return value === 'soul' || value === 'preset';
}

export function getBossDuelBossPreset(bossId: BossArchetypeId): BossDuelBossPreset {
  return BOSS_DUEL_BOSSES.find((b) => b.id === bossId) ?? BOSS_DUEL_BOSSES[0];
}

export function getBossDuelBuildPreset(buildId: BossDuelBuildId): BossDuelBuildPreset {
  return BOSS_DUEL_BUILDS.find((b) => b.id === buildId) ?? BOSS_DUEL_BUILDS[0];
}

/**
 * Construye el loadout exacto de práctica acorde al Acto del Jefe elegido,
 * filtrando dependencias válidas y activando las sinergias correspondientes.
 */
export function buildBossDuelSnapshot(
  bossId: BossArchetypeId,
  buildId: BossDuelBuildId
): BossDuelSnapshot {
  const boss = getBossDuelBossPreset(bossId);
  const build = getBossDuelBuildPreset(buildId);
  const upgrades: Partial<Record<UpgradeId, number>> = {};

  for (const id of build.upgrades) {
    if (Object.keys(upgrades).length >= boss.upgradeCount) {
      break;
    }
    const def = UPGRADE_CATALOG[id];
    if (!def) continue;
    const reqMet = !def.requiresAny || def.requiresAny.some((req) => (upgrades[req] ?? 0) > 0);
    if (!reqMet) continue;
    upgrades[id] = 1;
  }

  const synergies: SynergyId[] = SYNERGY_CATALOG.filter((syn) =>
    syn.requires.every((req) => (upgrades[req] ?? 0) > 0)
  ).map((syn) => syn.id);

  const bossTomes: BossTomeId[] = build.tomes.slice(0, boss.tomeCount);

  return {
    boss,
    build,
    upgrades,
    synergies,
    bossTomes,
    level: boss.level,
    spawnSeconds: boss.spawnSeconds
  };
}
