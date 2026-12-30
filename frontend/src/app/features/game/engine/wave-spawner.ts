import { BossArchetypeId, EnemyKind, EnemyState, Rng } from '../models/game.models';
import { BALANCE_LIMITS, calculateEnemyHpScale } from './combat-balance';

interface EnemyBlueprint {
  kind: EnemyKind;
  baseHp: number;
  speed: number;
  radius: number;
  xpValue: number;
  shootInterval: number;
  isRanged: boolean;
}

const BLUEPRINTS: Record<EnemyKind, EnemyBlueprint> = {
  shadow: {
    kind: 'shadow',
    baseHp: 22,
    speed: 94,
    radius: 14,
    xpValue: 5,
    shootInterval: 0,
    isRanged: false
  },
  eyebat: {
    kind: 'eyebat',
    baseHp: 28,
    speed: 78,
    radius: 14,
    xpValue: 8,
    shootInterval: 3.3,
    isRanged: true
  },
  cultist: {
    kind: 'cultist',
    baseHp: 56,
    speed: 62,
    radius: 17,
    xpValue: 13,
    shootInterval: 2.85,
    isRanged: true
  },
  brute: {
    kind: 'brute',
    baseHp: 135,
    speed: 60,
    radius: 22,
    xpValue: 26,
    shootInterval: 0,
    isRanged: false
  },
  hound: {
    kind: 'hound',
    baseHp: 16,
    speed: 138,
    radius: 12,
    xpValue: 7,
    shootInterval: 0,
    isRanged: false
  },
  abyssal_leech: {
    kind: 'abyssal_leech',
    baseHp: 34,
    speed: 86,
    radius: 14,
    xpValue: 12,
    shootInterval: 0,
    isRanged: false
  },
  bastion: {
    kind: 'bastion',
    baseHp: 140,
    speed: 52,
    radius: 22,
    xpValue: 30,
    shootInterval: 0,
    isRanged: false
  },
  boss: {
    kind: 'boss',
    baseHp: 720,
    speed: 74,
    radius: 30,
    xpValue: 65,
    shootInterval: 0,
    isRanged: false
  }
};

export function isRangedEnemyKind(kind: EnemyKind): boolean {
  return BLUEPRINTS[kind].isRanged;
}

export function getSpawnIntervalSeconds(elapsedSeconds: number): number {
  const minutes = elapsedSeconds / 60;
  return Math.max(0.2, 1.05 - minutes * 0.08);
}

interface WaveStage {
  maxElapsedSeconds: number;
  rangedMinRoll: number;
  cultistMinRoll: number;
  bruteMinRoll: number;
}

const WAVE_STAGES: readonly WaveStage[] = [
  {
    maxElapsedSeconds: 40,
    rangedMinRoll: 0.82,
    cultistMinRoll: Number.POSITIVE_INFINITY,
    bruteMinRoll: Number.POSITIVE_INFINITY
  },
  {
    maxElapsedSeconds: 110,
    rangedMinRoll: 0.78,
    cultistMinRoll: 0.9,
    bruteMinRoll: Number.POSITIVE_INFINITY
  },
  {
    maxElapsedSeconds: Number.POSITIVE_INFINITY,
    rangedMinRoll: 0.76,
    cultistMinRoll: 0.88,
    bruteMinRoll: 0.56
  }
];

/**
 * Mantiene la proporción de tiradores acotada (<= 25% de la oleada y <= 12 vivos)
 * para evitar saturación de proyectiles ("sopa de balas" — GAME_BALANCE_GUIDE §2.2.1).
 * Además integra los nuevos arquetipos melee/hazard por Acto (Lamprea 06:00+, Bastión 09:00+).
 */
export function chooseWaveEnemyKind(
  elapsedSeconds: number,
  rng: Rng,
  activeRangedCount = 0,
  activeLeechCount = 0,
  activeBastionCount = 0
): EnemyKind {
  const stage =
    WAVE_STAGES.find((entry) => elapsedSeconds < entry.maxElapsedSeconds) ??
    WAVE_STAGES[WAVE_STAGES.length - 1];
  const roll = rng.next();
  const canSpawnRanged = activeRangedCount < BALANCE_LIMITS.MAX_COMMON_RANGED_ENEMIES;

  if (canSpawnRanged && roll >= stage.rangedMinRoll) {
    return roll >= stage.cultistMinRoll ? 'cultist' : 'eyebat';
  }

  // Bastión del Umbral (09:00+): tanque con escudo frontal, tope estricto 5 vivos
  if (elapsedSeconds >= 540 && activeBastionCount < BALANCE_LIMITS.MAX_ACTIVE_BASTIONS) {
    const bastionChance = elapsedSeconds >= 840 ? 0.08 : 0.05;
    if (roll < bastionChance) {
      return 'bastion';
    }
  }

  // Lamprea Abisal (06:00+): parásito que telegrafía explosión al morir, tope 10 vivos
  if (elapsedSeconds >= 360 && activeLeechCount < BALANCE_LIMITS.MAX_ACTIVE_LEECHES) {
    const bastionWindow = elapsedSeconds >= 540 ? (elapsedSeconds >= 840 ? 0.08 : 0.05) : 0;
    const leechChance = elapsedSeconds >= 720 ? 0.14 : 0.1;
    if (roll >= bastionWindow && roll < bastionWindow + leechChance) {
      return 'abyssal_leech';
    }
  }

  return roll >= stage.bruteMinRoll ? 'brute' : 'shadow';
}

/**
 * Determina si aparece una manada flanqueadora de Sabuesos (máx. 1 manada por tick de oleada).
 */
export function getHoundPackSize(
  elapsedSeconds: number,
  rng: Rng,
  activeHoundCount: number
): number {
  if (elapsedSeconds < 120 || activeHoundCount >= BALANCE_LIMITS.MAX_ACTIVE_HOUNDS) {
    return 0;
  }
  const chance = elapsedSeconds >= 720 ? 0.22 : elapsedSeconds >= 300 ? 0.18 : 0.12;
  if (rng.next() >= chance) {
    return 0;
  }
  const desiredSize = elapsedSeconds >= 300 ? 3 : 2;
  return Math.min(desiredSize, BALANCE_LIMITS.MAX_ACTIVE_HOUNDS - activeHoundCount);
}

export function createEnemyWithKind(
  id: number,
  kind: EnemyKind,
  elapsedSeconds: number,
  x: number,
  y: number,
  playerLevel: number,
  rng: Rng,
  isBoss = false,
  bossArchetype?: BossArchetypeId
): EnemyState {
  const bp = BLUEPRINTS[kind];
  const timeScale = calculateEnemyHpScale(elapsedSeconds);
  // Escalado moderado por nivel (0.07 en vez de 0.12) para evitar Jefes esponja en Nvl 26-28
  const bossLevelScale = isBoss ? 1 + playerLevel * 0.07 : 1;
  const maxHp = Math.round(bp.baseHp * timeScale * bossLevelScale);

  // Velocidad enemiga acotada para garantizar esquiva y kiting justo (Sabueso tiene tope propio 165 px/s)
  const maxCommonSpeed =
    kind === 'hound' ? BALANCE_LIMITS.HOUND_MAX_SPEED : BALANCE_LIMITS.BASE_MOVE_SPEED * 0.72;
  const scaledSpeed = bp.speed * (1 + Math.min(0.32, elapsedSeconds / 1200));

  return {
    id,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    speed: isBoss ? scaledSpeed : Math.min(maxCommonSpeed, scaledSpeed),
    radius: bp.radius,
    xpValue: bp.xpValue,
    hitFlashTimer: 0,
    chillTimer: 0,
    burnTimer: 0,
    burnStacks: 0,
    burnTickTimer: 0,
    frostbiteCooldown: 0,
    scytheHitCooldown: 0,
    vortexExposureTimer: 0,
    vortexResistTimer: 0,
    dragonTrailCooldown: 0,
    rootTimer: 0,
    rootResistTimer: 0,
    rootTickCooldown: 0,
    venomTimer: 0,
    venomStacks: 0,
    venomTickTimer: 0,
    angelMarkTimer: 0,
    demonMarkTimer: 0,
    animPhase: rng.next() * Math.PI * 2,
    attackAnimTimer: 0,
    meleeAnimCooldown: 0,
    shootTimer: bp.shootInterval > 0 ? bp.shootInterval * (0.6 + rng.next() * 0.5) : 0,
    shootTelegraphTimer: 0,
    telegraphAimX: 0,
    telegraphAimY: 0,
    dashTimer: isBoss ? 2.2 : 0,
    telegraphTimer: 0,
    dashDirX: 0,
    dashDirY: 0,
    isBoss,
    ...(isBoss
      ? {
          bossArchetype: bossArchetype ?? 'abyssal_watcher',
          bossPhase: 1 as const,
          bossPatternIndex: 0,
          bossPunishTimer: 0
        }
      : {})
  };
}

export function createEnemyForWave(
  id: number,
  elapsedSeconds: number,
  playerX: number,
  playerY: number,
  playerLevel: number,
  rng: Rng,
  isBoss = false,
  activeRangedCount = 0,
  bossArchetype?: BossArchetypeId,
  activeLeechCount = 0,
  activeBastionCount = 0
): EnemyState {
  const kind: EnemyKind = isBoss
    ? 'boss'
    : chooseWaveEnemyKind(
        elapsedSeconds,
        rng,
        activeRangedCount,
        activeLeechCount,
        activeBastionCount
      );
  const angle = rng.next() * Math.PI * 2;
  const dist = 460 + rng.next() * 140;
  return createEnemyWithKind(
    id,
    kind,
    elapsedSeconds,
    playerX + Math.cos(angle) * dist,
    playerY + Math.sin(angle) * dist,
    playerLevel,
    rng,
    isBoss,
    bossArchetype
  );
}
