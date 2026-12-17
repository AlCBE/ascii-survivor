import {
  PrimaryWeaponDefinition,
  PrimaryWeaponId,
  SynergyDefinition,
  UpgradeDefinition,
  UpgradeId
} from '../models/game.models';

export const WEAPON_CATALOG: Record<PrimaryWeaponId, PrimaryWeaponDefinition> = {
  revolver: {
    id: 'revolver',
    name: 'Revólver',
    tag: 'REV',
    description: 'Equilibrado, preciso y letal. 6 balas con recarga ágil.',
    damage: 24,
    fireRate: 3.4,
    magazineSize: 6,
    reloadTime: 1.05,
    projectilesPerShot: 1,
    spreadRad: 0.04,
    bulletSpeed: 640,
    bulletRadius: 5,
    pierce: 1,
    knockback: 18,
    shakeAmount: 2.5
  },
  shotgun: {
    id: 'shotgun',
    name: 'Escopeta',
    tag: 'SHG',
    description: 'Abanico de 5 perdigones con fuerte empuje contra hordas.',
    damage: 14,
    fireRate: 1.5,
    magazineSize: 3,
    reloadTime: 1.35,
    projectilesPerShot: 5,
    spreadRad: 0.42,
    bulletSpeed: 560,
    bulletRadius: 4.5,
    pierce: 1,
    knockback: 26,
    shakeAmount: 5.5
  },
  crossbow: {
    id: 'crossbow',
    name: 'Ballesta',
    tag: 'XBW',
    description: 'Virotes pesados de alto daño que atraviesan 3 enemigos.',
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
    shakeAmount: 3.5
  },
  smg: {
    id: 'smg',
    name: 'Subfusil Dual',
    tag: 'SMG',
    description: 'Cadencia extrema con cargador amplio para barrer pantallas.',
    damage: 11,
    fireRate: 9.5,
    magazineSize: 24,
    reloadTime: 1.3,
    projectilesPerShot: 1,
    spreadRad: 0.16,
    bulletSpeed: 620,
    bulletRadius: 4,
    pierce: 1,
    knockback: 9,
    shakeAmount: 1.4
  }
};

export const UPGRADE_CATALOG: Record<UpgradeId, UpgradeDefinition> = {
  double_shot: {
    id: 'double_shot',
    name: 'Doble Disparo',
    tag: '+PROY',
    description: '+1 proyectil extra por disparo con ligero abanico.',
    maxLevel: 4,
    accent: 'cream'
  },
  ricochet: {
    id: 'ricochet',
    name: 'Rebote Arcano',
    tag: 'REBO',
    description: 'Las balas rebotan hacia otro enemigo cercano al impactar.',
    maxLevel: 3,
    accent: 'cream'
  },
  lightning: {
    id: 'lightning',
    name: 'Rayo en Cadena',
    tag: 'RAYO',
    description: 'Cada 3er disparo desata rayos que saltan entre monstruos.',
    maxLevel: 4,
    accent: 'cream'
  },
  blast: {
    id: 'blast',
    name: 'Explosión Carmesí',
    tag: 'BOOM',
    description: 'Los enemigos explotan al morir dañando a la horda cercana.',
    maxLevel: 4,
    accent: 'crimson'
  },
  frost: {
    id: 'frost',
    name: 'Escarcha Nocturna',
    tag: 'HIELO',
    description: 'Tus disparos ralentizan enemigos 45% durante 2.5s.',
    maxLevel: 3,
    accent: 'sage'
  },
  quick_reload: {
    id: 'quick_reload',
    name: 'Recarga Relámpago',
    tag: 'REC-',
    description: '-22% tiempo de recarga y +25% capacidad del cargador.',
    maxLevel: 4,
    accent: 'cream'
  },
  pierce: {
    id: 'pierce',
    name: 'Balas Perforantes',
    tag: 'PERF',
    description: '+1 enemigo atravesado y +22% daño de disparo.',
    maxLevel: 4,
    accent: 'crimson'
  },
  ghost_summon: {
    id: 'ghost_summon',
    name: 'Espíritu Nocturno',
    tag: 'INVO',
    description: 'Invoca un espíritu que orbita y dispara automáticamente.',
    maxLevel: 4,
    accent: 'sage'
  },
  vitality: {
    id: 'vitality',
    name: 'Corazón Oscuro',
    tag: '+♥',
    description: '+1 Corazón máximo y recupera 1 corazón al instante.',
    maxLevel: 3,
    accent: 'crimson'
  },
  swiftness: {
    id: 'swiftness',
    name: 'Pasos de Sombra',
    tag: 'VEL+',
    description: '+13% velocidad de movimiento y +30% radio de imán/luz.',
    maxLevel: 4,
    accent: 'sage'
  }
};

export const SYNERGY_CATALOG: readonly SynergyDefinition[] = [
  {
    id: 'reload_storm',
    name: 'Tormenta de Recarga',
    description: 'Al completar cada recarga, caen 3 rayos alrededor del héroe.',
    requires: ['lightning', 'quick_reload']
  },
  {
    id: 'frost_shatter',
    name: 'Estallido Glacial',
    description: 'Enemigos congelados explotan con +60% radio y daño.',
    requires: ['blast', 'frost']
  },
  {
    id: 'phantom_barrage',
    name: 'Descarga Espectral',
    description: 'El Espíritu Nocturno dispara el doble de rápido y 2 proyectiles.',
    requires: ['ghost_summon', 'double_shot']
  }
];

export const ALL_WEAPON_IDS: readonly PrimaryWeaponId[] = Object.keys(
  WEAPON_CATALOG
) as PrimaryWeaponId[];

export const ALL_UPGRADE_IDS: readonly UpgradeId[] = Object.keys(
  UPGRADE_CATALOG
) as UpgradeId[];
