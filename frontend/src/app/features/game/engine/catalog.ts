import {
  HeroDefinition,
  HeroId,
  PrimaryWeaponDefinition,
  PrimaryWeaponId,
  SynergyDefinition,
  UpgradeBranchId,
  UpgradeDefinition,
  UpgradeId
} from '../models/game.models';

export const HERO_CATALOG: Record<HeroId, HeroDefinition> = {
  mage: {
    id: 'mage',
    name: 'Mago Errante',
    tag: 'MAG',
    title: 'Arcanista del Ciclo',
    description: 'Canalizador clásico que alterna los 4 elementos en plena batalla.',
    passiveName: 'Ciclo Elemental',
    passiveDescription:
      'Cada 4.5s lanza al azar Llamaradas, Lluvia de Escarcha, Rayos rebotantes o Raíces de Naturaleza (inmoviliza comunes). Escala con Daño Elemental.',
    accent: 'cream'
  },
  ishamel: {
    id: 'ishamel',
    name: 'Ishamel',
    tag: 'ISH',
    title: 'Comandante Dracónica',
    description: 'Comandante pelirroja que convierte sus disparos en dragones ígneos.',
    passiveName: 'Aliento Dracónico',
    passiveDescription:
      'Sus balas-dragón infligen 100% daño de bala (incluyendo rebotes). Toda la línea de fuego dejada al volar y rebotar quema con 100% Daño de Invocación.',
    accent: 'crimson'
  }
};

export const ALL_HERO_IDS: readonly HeroId[] = ['mage', 'ishamel'];

export const WEAPON_CATALOG: Record<PrimaryWeaponId, PrimaryWeaponDefinition> = {
  revolver: {
    id: 'revolver',
    name: 'Revólver del Errante',
    tag: 'REV',
    role: 'balanced',
    description: 'Preciso y equilibrado. Ideal para armar combos a medida.',
    passiveName: 'As bajo la Manga',
    passiveDescription: '+2 Rerolls extra y cada 4ta recarga potencia el cargador (+35% daño).',
    startingRerollsBonus: 2,
    damage: 24,
    fireRate: 3.4,
    magazineSize: 6,
    reloadTime: 1.05,
    projectilesPerShot: 1,
    spreadRad: 0.04,
    bulletSpeed: 650,
    bulletRadius: 5,
    pierce: 1,
    knockback: 20,
    shakeAmount: 0.7
  },
  shotgun: {
    id: 'shotgun',
    name: 'Escopeta Ceniza',
    tag: 'SHG',
    role: 'close_burst',
    description: 'Abanico de 5 perdigones con fuerte empuje contra hordas.',
    passiveName: 'Onda Incendiaria',
    passiveDescription: 'Al completar cada recarga libera una onda de fuego que quema y empuja.',
    startingRerollsBonus: 0,
    damage: 14,
    fireRate: 1.5,
    magazineSize: 3,
    reloadTime: 1.35,
    projectilesPerShot: 5,
    spreadRad: 0.42,
    bulletSpeed: 560,
    bulletRadius: 4.5,
    pierce: 1,
    knockback: 28,
    shakeAmount: 2.2
  },
  crossbow: {
    id: 'crossbow',
    name: 'Ballesta del Vacío',
    tag: 'XBW',
    role: 'piercing_slow',
    description: 'Virotes pesados de alto daño que atraviesan 3 enemigos.',
    passiveName: 'Vórtice Lunar',
    passiveDescription:
      'Al quedarte sin balas invoca un agujero negro acumulable (1.75s, radio 80px) que agrupa la horda sin bucle infinito.',
    startingRerollsBonus: 0,
    damage: 46,
    fireRate: 1.4,
    magazineSize: 2,
    reloadTime: 1.25,
    projectilesPerShot: 1,
    spreadRad: 0.02,
    bulletSpeed: 760,
    bulletRadius: 6,
    pierce: 3,
    knockback: 22,
    shakeAmount: 1.4
  },
  smg: {
    id: 'smg',
    name: 'Subfusiles Tormenta',
    tag: 'SMG',
    role: 'rapid_proc',
    description: 'Cadencia extrema y cargador amplio para desatar efectos.',
    passiveName: 'Chispa Viva',
    passiveDescription: '10% al impactar de descargar un rayo base sobre el objetivo (CD 0.22s).',
    startingRerollsBonus: 0,
    damage: 10,
    fireRate: 9.5,
    magazineSize: 24,
    reloadTime: 1.3,
    projectilesPerShot: 1,
    spreadRad: 0.16,
    bulletSpeed: 620,
    bulletRadius: 4,
    pierce: 1,
    knockback: 9,
    shakeAmount: 0
  }
};

export const UPGRADE_CATALOG: Record<UpgradeId, UpgradeDefinition> = {
  // ── 1. BALÍSTICA ──────────────────────────────────────────────────────────
  heavy_caliber: {
    id: 'heavy_caliber',
    branch: 'ballistics',
    branchLabel: 'BALÍSTICA',
    playstyle: 'stats',
    tier: 1,
    name: 'Calibre Pesado',
    tag: 'DMG+',
    description: '+25% daño de arma y +25% empuje para sostener tu brecha segura.',
    maxLevel: 1,
    accent: 'crimson'
  },
  splinter: {
    id: 'splinter',
    branch: 'ballistics',
    branchLabel: 'BALÍSTICA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['heavy_caliber'],
    name: 'Astillas',
    tag: 'ASTI',
    description: 'Los enemigos estallan en 3 proyectiles radiales (40% daño) al morir.',
    maxLevel: 1,
    accent: 'cream'
  },
  lethal_pierce: {
    id: 'lethal_pierce',
    branch: 'ballistics',
    branchLabel: 'BALÍSTICA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['heavy_caliber'],
    name: 'Perforación Letal',
    tag: 'PERF',
    description: '+2 enemigos atravesados por bala y +18% velocidad de proyectil.',
    maxLevel: 1,
    accent: 'crimson'
  },
  reaper_rounds: {
    id: 'reaper_rounds',
    branch: 'ballistics',
    branchLabel: 'BALÍSTICA',
    playstyle: 'stats',
    tier: 3,
    requiresAny: ['splinter', 'lethal_pierce'],
    name: 'Balas Segadoras',
    tag: 'SEGA',
    description: '+30% daño de arma y ejecuta enemigos comunes con <15% de vida.',
    maxLevel: 1,
    accent: 'crimson'
  },

  // ── 2. MULTIPLICACIÓN ─────────────────────────────────────────────────────
  double_shot: {
    id: 'double_shot',
    branch: 'multishot',
    branchLabel: 'MULTIPLICACIÓN',
    playstyle: 'stats',
    tier: 1,
    name: 'Doble Disparo',
    tag: '+PROY',
    description: '+1 proyectil extra (+2 en escopeta) con leve abanico y -10% cadencia.',
    maxLevel: 1,
    accent: 'cream'
  },
  fan_fire: {
    id: 'fan_fire',
    branch: 'multishot',
    branchLabel: 'MULTIPLICACIÓN',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['double_shot'],
    name: 'Fuego en Abanico',
    tag: 'ABAN',
    description: 'Cada 2do disparo añade +2 proyectiles en abanico y +10% cadencia.',
    maxLevel: 1,
    accent: 'cream'
  },
  ricochet: {
    id: 'ricochet',
    branch: 'multishot',
    branchLabel: 'MULTIPLICACIÓN',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['double_shot'],
    name: 'Rebote Arcano',
    tag: 'REBO',
    description: 'Las balas rebotan 2 veces hacia otro enemigo cercano (75% daño).',
    maxLevel: 1,
    accent: 'cream'
  },
  full_barrage: {
    id: 'full_barrage',
    branch: 'multishot',
    branchLabel: 'MULTIPLICACIÓN',
    playstyle: 'stats',
    tier: 3,
    requiresAny: ['fan_fire', 'ricochet'],
    name: 'Descarga Total',
    tag: 'LLUV',
    description: '+1 proyectil permanente adicional y +22% cadencia de disparo.',
    maxLevel: 1,
    accent: 'cream'
  },

  // ── 3. RECARGA ────────────────────────────────────────────────────────────
  quick_hands: {
    id: 'quick_hands',
    branch: 'reload',
    branchLabel: 'RECARGA',
    playstyle: 'stats',
    tier: 1,
    name: 'Manos Rápidas',
    tag: 'REC-',
    description: '-25% tiempo de recarga y +15% cadencia de disparo.',
    maxLevel: 1,
    accent: 'cream'
  },
  fresh_clip: {
    id: 'fresh_clip',
    branch: 'reload',
    branchLabel: 'RECARGA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['quick_hands'],
    name: 'Cargador Fresco',
    tag: 'FRES',
    description: 'Durante 1.5s tras recargar ganás +35% daño de arma.',
    maxLevel: 1,
    accent: 'cream'
  },
  extended_mag: {
    id: 'extended_mag',
    branch: 'reload',
    branchLabel: 'RECARGA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['quick_hands'],
    name: 'Cargador Expandido',
    tag: 'MUN+',
    description: '+40% capacidad de cargador y -15% tiempo de recarga adicional.',
    maxLevel: 1,
    accent: 'cream'
  },
  last_stand: {
    id: 'last_stand',
    branch: 'reload',
    branchLabel: 'RECARGA',
    playstyle: 'stats',
    tier: 3,
    requiresAny: ['fresh_clip', 'extended_mag'],
    name: 'Último Aliento',
    tag: 'ULTI',
    description: 'La última bala hace +65% daño y lanza 2 fragmentos perforantes (CD 0.8s).',
    maxLevel: 1,
    accent: 'crimson'
  },

  // ── 4. RAYO ───────────────────────────────────────────────────────────────
  chain_lightning: {
    id: 'chain_lightning',
    branch: 'lightning',
    branchLabel: 'RAYO',
    playstyle: 'elemental',
    tier: 1,
    name: 'Rayo en Cadena',
    tag: 'RAYO',
    description: 'Cada 3 impactos de bala cae un rayo a 2 enemigos (20 base + 20% daño del disparo, CD 0.22s).',
    maxLevel: 1,
    accent: 'cream'
  },
  energized: {
    id: 'energized',
    branch: 'lightning',
    branchLabel: 'RAYO',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['chain_lightning'],
    name: 'Energizado',
    tag: 'ENER',
    description: 'Los rayos tienen 22% de recargar 2 balas automáticamente (CD 0.45s).',
    maxLevel: 1,
    accent: 'cream'
  },
  passive_storm: {
    id: 'passive_storm',
    branch: 'lightning',
    branchLabel: 'RAYO',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['chain_lightning'],
    name: 'Tormenta Pasiva',
    tag: 'TORM',
    description: 'Cada 1.4s cae un rayo automático sobre 2 monstruos cercanos.',
    maxLevel: 1,
    accent: 'cream'
  },
  electro_mastery: {
    id: 'electro_mastery',
    branch: 'lightning',
    branchLabel: 'RAYO',
    playstyle: 'elemental',
    tier: 3,
    requiresAny: ['energized', 'passive_storm'],
    name: 'Maestría Eléctrica',
    tag: 'VOLT',
    description: '+18 daño base a todos los rayos, +1 salto y onda de choque eléctrica.',
    maxLevel: 1,
    accent: 'cream'
  },

  // ── 5. FUEGO ──────────────────────────────────────────────────────────────
  crimson_flame: {
    id: 'crimson_flame',
    branch: 'fire',
    branchLabel: 'FUEGO',
    playstyle: 'elemental',
    tier: 1,
    name: 'Llama Carmesí',
    tag: 'FUEG',
    description: '50% al impactar de quemar (7 dmg/s por 3s, hasta 3 acumulaciones).',
    maxLevel: 1,
    accent: 'crimson'
  },
  combustion: {
    id: 'combustion',
    branch: 'fire',
    branchLabel: 'FUEGO',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['crimson_flame'],
    name: 'Combustión',
    tag: 'BOOM',
    description: 'Enemigos quemados explotan al morir (24 base + 25% daño del disparo).',
    maxLevel: 1,
    accent: 'crimson'
  },
  fireball: {
    id: 'fireball',
    branch: 'fire',
    branchLabel: 'FUEGO',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['crimson_flame'],
    name: 'Bola de Fuego',
    tag: 'BOLA',
    description: 'Cada 5 disparos lanza una bola explosiva de 34 daño base (CD 0.55s).',
    maxLevel: 1,
    accent: 'crimson'
  },
  soothing_heat: {
    id: 'soothing_heat',
    branch: 'fire',
    branchLabel: 'FUEGO',
    playstyle: 'elemental',
    tier: 3,
    requiresAny: ['combustion', 'fireball'],
    name: 'Calor Vital',
    tag: 'CALO',
    description: 'Cada 40 bajas por fuego/explosión recuperás 1 corazón (CD 25s) y +30% quemadura.',
    maxLevel: 1,
    accent: 'crimson'
  },

  // ── 6. ESCARCHA ───────────────────────────────────────────────────────────
  night_frost: {
    id: 'night_frost',
    branch: 'frost',
    branchLabel: 'ESCARCHA',
    playstyle: 'elemental',
    tier: 1,
    name: 'Escarcha Nocturna',
    tag: 'HIEL',
    description: '35% al impactar de congelar (-45% vel. por 2s; jefes -30% por 0.8s).',
    maxLevel: 1,
    accent: 'sage'
  },
  frostbite: {
    id: 'frostbite',
    branch: 'frost',
    branchLabel: 'ESCARCHA',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['night_frost'],
    name: 'Mordida Glacial',
    tag: 'MORD',
    description: 'Al congelar quita 12% de vida máx. (2% en jefes, CD 2s).',
    maxLevel: 1,
    accent: 'sage'
  },
  ice_shards: {
    id: 'ice_shards',
    branch: 'frost',
    branchLabel: 'ESCARCHA',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['night_frost'],
    name: 'Astillas de Hielo',
    tag: 'FRAG',
    description: 'Al vaciar el cargador dispara 4 fragmentos en cruz que congelan.',
    maxLevel: 1,
    accent: 'sage'
  },
  glacial_shatter: {
    id: 'glacial_shatter',
    branch: 'frost',
    branchLabel: 'ESCARCHA',
    playstyle: 'elemental',
    tier: 3,
    requiresAny: ['frostbite', 'ice_shards'],
    name: 'Estallido Helado',
    tag: 'CRIO',
    description: 'Enemigos congelados explotan al morir congelando vecinos (-60% vel. máx.).',
    maxLevel: 1,
    accent: 'sage'
  },

  // ── 7. INVOCACIONES ───────────────────────────────────────────────────────
  ghost_summon: {
    id: 'ghost_summon',
    branch: 'summons',
    branchLabel: 'INVOCACIONES',
    playstyle: 'elemental',
    tier: 1,
    name: 'Espíritu Nocturno',
    tag: 'INVO',
    description: 'Invoca un espíritu orbital que dispara automáticamente cada 0.65s.',
    maxLevel: 1,
    accent: 'sage'
  },
  orbital_scythes: {
    id: 'orbital_scythes',
    branch: 'summons',
    branchLabel: 'INVOCACIONES',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['ghost_summon'],
    name: 'Guadañas Orbitales',
    tag: 'GUAD',
    description: '2 cuchillas giran alrededor empujando y cortando monstruos cercanos.',
    maxLevel: 1,
    accent: 'sage'
  },
  magic_lens: {
    id: 'magic_lens',
    branch: 'summons',
    branchLabel: 'INVOCACIONES',
    playstyle: 'elemental',
    tier: 2,
    requiresAny: ['ghost_summon'],
    name: 'Lente Mágico',
    tag: 'LENT',
    description: 'Un prisma orbita cerca; tus balas que lo cruzan ganan +50% daño y tamaño.',
    maxLevel: 1,
    accent: 'cream'
  },
  spectral_bond: {
    id: 'spectral_bond',
    branch: 'summons',
    branchLabel: 'INVOCACIONES',
    playstyle: 'elemental',
    tier: 3,
    requiresAny: ['orbital_scythes', 'magic_lens'],
    name: 'Vínculo Espectral',
    tag: 'VINC',
    description: '+50% velocidad de invocaciones y heredan tus efectos de Fuego, Hielo y Rayo.',
    maxLevel: 1,
    accent: 'sage'
  },

  // ── 8. SUPERVIVENCIA ──────────────────────────────────────────────────────
  swift_steps: {
    id: 'swift_steps',
    branch: 'survival',
    branchLabel: 'SUPERVIVENCIA',
    playstyle: 'stats',
    tier: 1,
    name: 'Pasos de Sombra',
    tag: 'VEL+',
    description: '+14% velocidad de movimiento, +30% radio de imán y +15% luz.',
    maxLevel: 1,
    accent: 'sage'
  },
  holy_shield: {
    id: 'holy_shield',
    branch: 'survival',
    branchLabel: 'SUPERVIVENCIA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['swift_steps'],
    name: 'Escudo Sagrado',
    tag: 'ESCU',
    description: 'Absorbe 1 golpe completo gratis y se regenera cada 50s.',
    maxLevel: 1,
    accent: 'cream'
  },
  dark_heart: {
    id: 'dark_heart',
    branch: 'survival',
    branchLabel: 'SUPERVIVENCIA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['swift_steps'],
    name: 'Corazón Oscuro',
    tag: '+2HP',
    description: '+2 Corazones máximos y restaura 1 corazón al instante.',
    maxLevel: 1,
    accent: 'crimson'
  },
  run_and_gun: {
    id: 'run_and_gun',
    branch: 'survival',
    branchLabel: 'SUPERVIVENCIA',
    playstyle: 'stats',
    tier: 3,
    requiresAny: ['holy_shield', 'dark_heart'],
    name: 'Carrera sin Freno',
    tag: 'AGIL',
    description: 'Disparar ya no reduce tu velocidad y ganás +15% cadencia al moverte.',
    maxLevel: 1,
    accent: 'sage'
  },

  // ── 9. PACTO DE CRISTAL (Glass Cannon y Daño Pesado con intercambio) ──────
  crystal_edge: {
    id: 'crystal_edge',
    branch: 'glass_pact',
    branchLabel: 'PACTO DE CRISTAL',
    playstyle: 'stats',
    tier: 1,
    name: 'Filo de Cristal',
    tag: 'CRIST',
    description: '+42% daño de arma y +20% empuje a cambio de reducir tu vida máxima en 1 corazón (mín. 1).',
    upside: '+42% daño · +20% empuje',
    downside: '-1 corazón máximo (mín. 1)',
    maxLevel: 1,
    accent: 'crimson'
  },
  heavy_cannon: {
    id: 'heavy_cannon',
    branch: 'glass_pact',
    branchLabel: 'PACTO DE CRISTAL',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['crystal_edge'],
    name: 'Cañón Pesado',
    tag: 'CAÑON',
    description: '+60% daño, +45% tamaño de bala, +2 perforación y +30% empuje a costa de -22% cadencia.',
    upside: '+60% daño · +2 perf. · +30% empuje',
    downside: '-22% cadencia de disparo',
    maxLevel: 1,
    accent: 'crimson'
  },
  cold_blood: {
    id: 'cold_blood',
    branch: 'glass_pact',
    branchLabel: 'PACTO DE CRISTAL',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['crystal_edge'],
    name: 'Sangre Fría',
    tag: 'FRIA',
    description: '+32% daño y +18% velocidad mientras tenés vida completa (se desactiva al recibir daño).',
    upside: '+32% daño · +18% vel. a vida llena',
    downside: 'Se desactiva si te faltan corazones',
    maxLevel: 1,
    accent: 'crimson'
  },
  glass_heart: {
    id: 'glass_heart',
    branch: 'glass_pact',
    branchLabel: 'PACTO DE CRISTAL',
    playstyle: 'stats',
    tier: 3,
    requiresAny: ['heavy_cannon', 'cold_blood'],
    name: 'Corazón de Vidrio',
    tag: 'VIDR',
    description: '×1.45 daño final total, +1 perforación y +20% vel. recarga, pero tu vida máxima queda en 1 corazón.',
    upside: '×1.45 daño final · +1 perf. · +20% recarga',
    downside: 'Vida máxima fijada en 1 corazón',
    maxLevel: 1,
    accent: 'crimson'
  },

  // ── 10. SOBREMARCHA (Cadencia, Rebotes y Ráfagas con intercambio) ─────────
  frenzy_trigger: {
    id: 'frenzy_trigger',
    branch: 'overdrive',
    branchLabel: 'SOBREMARCHA',
    playstyle: 'stats',
    tier: 1,
    name: 'Gatillo Frenético',
    tag: 'FREN',
    description: '+42% cadencia de disparo a cambio de -18% daño por bala.',
    upside: '+42% cadencia de disparo',
    downside: '-18% daño por bala',
    maxLevel: 1,
    accent: 'cream'
  },
  chaos_ricochet: {
    id: 'chaos_ricochet',
    branch: 'overdrive',
    branchLabel: 'SOBREMARCHA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['frenzy_trigger'],
    name: 'Rebote Caótico',
    tag: 'PINB',
    description: '+2 rebotes adicionales y +20% velocidad de bala a cambio de -20% daño/bala.',
    upside: '+2 rebotes · +20% vel. bala',
    downside: '-20% daño por bala',
    maxLevel: 1,
    accent: 'cream'
  },
  short_salvo: {
    id: 'short_salvo',
    branch: 'overdrive',
    branchLabel: 'SOBREMARCHA',
    playstyle: 'stats',
    tier: 2,
    requiresAny: ['frenzy_trigger'],
    name: 'Salva Corta',
    tag: 'SALV',
    description: '+1 proyectil extra (+2 en escopeta) y -20% recarga, pero -45% cargador y -10% daño/bala.',
    upside: '+1 proy. (+2 escop.) · -20% recarga',
    downside: '-45% cargador · -10% daño/bala',
    maxLevel: 1,
    accent: 'cream'
  },
  relentless_hail: {
    id: 'relentless_hail',
    branch: 'overdrive',
    branchLabel: 'SOBREMARCHA',
    playstyle: 'stats',
    tier: 3,
    requiresAny: ['chaos_ricochet', 'short_salvo'],
    name: 'Lluvia Imparable',
    tag: 'TORR',
    description: '+32% cadencia, +1 proyectil y sin freno al disparar, pero +22% dispersión y -18% daño.',
    upside: '+32% cadencia · +1 proy. · sin freno',
    downside: '+22% dispersión · -18% daño/bala',
    maxLevel: 1,
    accent: 'cream'
  }
};

/**
 * Grafo simétrico en ciclo de 8 Sinergias (GAME_BALANCE_GUIDE §7.3):
 * Cada una de las 8 ramas participa en exactamente 2 sinergias con ramas distintas,
 * y TODAS usan requisitos T1/T2 para desbloquearse a tiempo en Acto II-III.
 */
export const SYNERGY_CATALOG: readonly SynergyDefinition[] = [
  {
    id: 'mini_clip',
    name: 'Mini-Cargador',
    description: 'Cargador a la mitad (mín. 1), +65% vel. recarga y +40% daño.',
    requires: ['fresh_clip', 'fan_fire']
  },
  {
    id: 'reload_storm',
    name: 'Tormenta de Recarga',
    description: 'Al recargar caen 4 rayos y recuperás +25% cadencia por 2s.',
    requires: ['quick_hands', 'energized']
  },
  {
    id: 'overload',
    name: 'Sobrecarga',
    description: 'Un rayo sobre un enemigo quemándose detona 36 daño en área.',
    requires: ['chain_lightning', 'fireball']
  },
  {
    id: 'frost_fire',
    name: 'Fuego Helado',
    description: 'Congelar también quema, y el fuego hace +50% daño a congelados.',
    requires: ['combustion', 'frostbite']
  },
  {
    id: 'glacial_stride',
    name: 'Paso Glacial',
    description: 'Al moverte dejás estelas de escarcha que congelan perseguidores.',
    requires: ['ice_shards', 'swift_steps']
  },
  {
    id: 'spectral_fortress',
    name: 'Fortaleza Espectral',
    description: 'Con Escudo activo: +20% daño y +45% vel. invocaciones (-3s CD cada 25 bajas).',
    requires: ['holy_shield', 'orbital_scythes']
  },
  {
    id: 'piercing_prism',
    name: 'Prisma Perforante',
    description: 'Las balas que cruzan el Lente Mágico ganan +2 perforación y más tamaño.',
    requires: ['magic_lens', 'lethal_pierce']
  },
  {
    id: 'splinter_rain',
    name: 'Lluvia de Astillas',
    description: 'Las astillas que sueltan los enemigos al morir también rebotan 2 veces.',
    requires: ['splinter', 'ricochet']
  },
  {
    id: 'lethal_pinball',
    name: 'Pinball Letal',
    description: 'Los rebotes ganan +15% daño por salto en vez de bajar y suman +1 rebote extra.',
    requires: ['chaos_ricochet', 'ricochet']
  },
  {
    id: 'glass_aegis',
    name: 'Escudo de Vidrio',
    description: 'Con Escudo Sagrado activo ganás +35% daño; al romperse ganás 2s de invulnerabilidad y velocidad.',
    requires: ['crystal_edge', 'holy_shield']
  },
  {
    id: 'lightning_drum',
    name: 'Tambor Relámpago',
    description: 'Al vaciar el cargador lanzás una descarga extra de 3 balas gratis y +30% vel. de recarga.',
    requires: ['short_salvo', 'quick_hands']
  },
  {
    id: 'piercing_cannon',
    name: 'Cañón Perforante',
    description: '+1 perforación extra y cada enemigo atravesado añade +20% daño al siguiente impacto.',
    requires: ['heavy_cannon', 'lethal_pierce']
  }
];

export const ALL_WEAPON_IDS: readonly PrimaryWeaponId[] = Object.keys(
  WEAPON_CATALOG
) as PrimaryWeaponId[];

export const ALL_UPGRADE_IDS: readonly UpgradeId[] = Object.keys(
  UPGRADE_CATALOG
) as UpgradeId[];

export const ALL_BRANCH_IDS: readonly UpgradeBranchId[] = [
  'ballistics',
  'multishot',
  'reload',
  'lightning',
  'fire',
  'frost',
  'summons',
  'survival',
  'glass_pact',
  'overdrive'
];
