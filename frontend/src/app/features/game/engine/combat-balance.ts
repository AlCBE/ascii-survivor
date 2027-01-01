import { PrimaryWeaponDefinition, WeaponRoleProfile } from '../models/game.models';

/**
 * Límites duros (Hard Caps) y fórmulas matemáticas auditadas según docs/GAME_BALANCE_GUIDE.md.
 * Ninguna combinación de mejoras o enemigos puede violar estos límites.
 */
export const BALANCE_LIMITS = {
  // Movimiento y combate del jugador (Hard Caps y pisos seguros de Trade-Off)
  BASE_MOVE_SPEED: 205,
  MAX_PLAYER_MOVE_SPEED: 390,
  FIRING_MOVE_FACTOR: 0.68,
  MIN_FIRING_MOVE_FACTOR: 0.42,
  MIN_RELOAD_TIME_SECONDS: 0.28,
  MIN_FIRE_RATE_PER_SECOND: 0.45,
  MIN_DAMAGE_MULTIPLIER: 0.25,
  MIN_LIGHT_RADIUS: 115,
  MAX_PLAYER_BULLET_SPREAD_RAD: 1.1,
  MAX_PLAYER_BULLET_RADIUS: 15,
  MAX_PLAYER_BOUNCES: 8,
  PLAYER_VISUAL_RADIUS: 13,
  PLAYER_HURT_HITBOX_RADIUS: 9.5,
  PLAYER_INVULNERABLE_SECONDS: 1.15,
  PLAYER_HIT_BULLET_CLEAR_RADIUS: 140,
  BOSS_CHEST_GOLD_BONUS: 50,

  // Escarcha y % HP en Jefes
  BASE_COMMON_CHILL_SLOW: 0.45,
  MAX_COMMON_CHILL_SLOW: 0.6,
  MAX_BOSS_CHILL_SLOW: 0.3,
  BOSS_CHILL_MAX_DURATION: 0.8,
  COMMON_FROSTBITE_HP_PCT: 0.12,
  BOSS_FROSTBITE_HP_PCT: 0.02,
  COMMON_FROSTBITE_COOLDOWN: 2.2,
  BOSS_FROSTBITE_COOLDOWN: 2.0,

  // Cooldowns internos de pasivas, Dash estilo Hades y procs
  BASE_SHIELD_COOLDOWN: 50,
  MIN_SHIELD_COOLDOWN: 22,
  DASH_BASE_COOLDOWN: 4.5,
  DASH_TWO_CHARGE_COOLDOWN: 4.8,
  ECLIPSE_DASH_COOLDOWN: 6.5,
  SOUL_DUEL_DASH_COOLDOWN: 2.6,
  SOUL_BOSS_TIME_SCALE: 1.38,
  SOUL_BULLET_TIME_SCALE: 1.32,
  SOUL_DUEL_HEARTS: 2,
  DASH_MIN_COOLDOWN: 2.4,
  DASH_DURATION: 0.18,
  DASH_IFRAMES: 0.22,
  DASH_SPEED: 660,
  DASH_PERFECT_BUFF_SECONDS: 1.5,
  DASH_PERFECT_BUFF_BONUS: 0.25,
  // Ishamel — Aliento Dracónico (estela de fuego 100% daño de invocación)
  MAX_FIRE_TRAIL_SEGMENTS: 72,
  FIRE_TRAIL_DURATION: 2.2,
  FIRE_TRAIL_HALF_WIDTH: 11,
  FIRE_TRAIL_HIT_COOLDOWN: 0.35,
  FIRE_TRAIL_BASE_DAMAGE: 10,
  DRAGON_FIRE_TRAIL_CHANCE: 0.35,
  // Mago Errante — Ciclo Elemental de 4 elementos (100% daño elemental)
  MAGE_ELEMENT_INTERVAL: 4.5,
  MAGE_ELEMENT_TELEGRAPH_SECONDS: 1.15,
  // Voto del Eclipse — Aurel (Ángel del Ojo) & Véspera (Demonio Sereno)
  ECLIPSE_INTRO_SPIN_END: 1.25,
  ECLIPSE_INTRO_STATIC_END: 2.25,
  ECLIPSE_INTRO_SHRINK_END: 2.9,
  ECLIPSE_INTRO_SECONDS: 3.35,
  ECLIPSE_FATIGUE_START_SECONDS: 7.5,
  ECLIPSE_FATIGUE_MIN_FACTOR: 0.65,
  ECLIPSE_SWAP_WINDOW_SECONDS: 2.0,
  ECLIPSE_VOW_SWAP_HIT: 28,
  ECLIPSE_VOW_CROSS_MARK: 8,
  ECLIPSE_VOW_PERFECT_DODGE: 30,
  ECLIPSE_UNION_DURATION: 7.0,
  ECLIPSE_UNION_COOLDOWN: 8.0,
  ECLIPSE_UNION_CLEAR_RADIUS: 64,
  ECLIPSE_CROSS_PROC_COOLDOWN: 0.35,
  ECLIPSE_ANGEL_VULN_BONUS: 0.15,
  ECLIPSE_ANGEL_MARK_DURATION: 1.8,
  ECLIPSE_DEMON_MARK_DURATION: 2.0,
  ECLIPSE_DEMON_SLOW_FACTOR: 0.18,
  ECLIPSE_DEMON_BOSS_SLOW_FACTOR: 0.09,
  ECLIPSE_DEMON_SPLASH_RADIUS: 42,
  ECLIPSE_DEMON_SPLASH_FACTOR: 0.28,
  MAX_ROOT_ZONES: 6,
  ROOT_ZONE_DURATION: 2.6,
  ROOT_ZONE_RADIUS: 68,
  ROOT_COMMON_DURATION: 1.2,
  ROOT_RESIST_DURATION: 3.7,
  ROOT_BOSS_SLOW_DURATION: 0.6,
  ROOT_BOSS_COOLDOWN: 4.0,
  ROOT_TICK_COOLDOWN: 0.5,
  // Progenie Dracónica, Lanzas del Vacío y Naturaleza (13 ramas)
  BABY_DRAGON_COOLDOWN: 0.85,
  BABY_DRAGON_BASE_DAMAGE: 30,
  EMBER_SCALE_BLAST_COOLDOWN: 0.5,
  DAGGER_COOLDOWN: 0.72,
  DAGGER_BASE_DAMAGE: 26,
  REBOUND_ECHO_COOLDOWN: 0.18,
  SPECTRAL_HARVEST_COOLDOWN: 0.45,
  THORN_SEED_COOLDOWN: 1.6,
  NIGHT_JUNGLE_COOLDOWN: 1.2,
  VENOM_BASE_TICK_DAMAGE: 4.5,
  VORTEX_DURATION: 1.75,
  VORTEX_RADIUS: 80,
  VORTEX_PULL_MIN_SPEED: 55,
  VORTEX_PULL_SPEED: 105,
  VORTEX_BOSS_PULL_SPEED: 20,
  VORTEX_MAX_TOTAL_PULL_SPEED: 115,
  VORTEX_BOSS_MAX_TOTAL_PULL_SPEED: 28,
  VORTEX_FATIGUE_EXPOSURE_SECONDS: 1.5,
  VORTEX_RESIST_DURATION_SECONDS: 1.4,
  VORTEX_RESIST_PULL_FACTOR: 0.3,
  VORTEX_FATIGUE_DECAY_FACTOR: 0.5,
  MAX_ACTIVE_VORTICES: 18,
  SHOTGUN_WAVE_RADIUS: 108,
  SHOTGUN_WAVE_DURATION: 1.85,
  SHOTGUN_WAVE_INITIAL_PUSH: 56,
  SHOTGUN_WAVE_BOSS_INITIAL_PUSH: 16,
  SHOTGUN_HURRICANE_ACTIVE_MIN_LIFE: 0.55,
  SHOTGUN_HURRICANE_PUSH_SPEED: 120,
  SHOTGUN_HURRICANE_BOSS_PUSH_SPEED: 30,
  CHAIN_LIGHTNING_HITS_REQUIRED: 3,
  CHAIN_LIGHTNING_COOLDOWN: 0.22,
  SMG_SPARK_COOLDOWN: 0.22,
  ENERGIZED_COOLDOWN: 0.45,
  FIREBALL_COOLDOWN: 0.45,
  LAST_STAND_COOLDOWN: 0.8,
  FIRE_HEAL_COOLDOWN: 25,
  SCYTHE_HIT_COOLDOWN: 0.45,
  PASSIVE_STORM_INTERVAL: 1.4,

  // Reglas anti-"Sopa de Balas" (proyectiles más rápidos y ágiles, aún esquivables con movimiento + Dash)
  MAX_COMMON_RANGED_ENEMIES: 12,
  MAX_COMMON_ENEMY_BULLETS: 16,
  MAX_BOSS_ENEMY_BULLETS: 26,
  ENEMY_FIRE_DIRECTOR_INTERVAL: 0.19,
  ENEMY_MIN_SHOOT_DISTANCE: 115,
  ENEMY_SHOOT_LIGHT_MARGIN: 95,
  EYEBAT_ORB_SPEED: 198,
  CULTIST_ORB_SPEED: 182,
  EYEBAT_TELEGRAPH_SECONDS: 0.45,
  CULTIST_TELEGRAPH_SECONDS: 0.6,
  CULTIST_FAN_HALF_SPREAD_RAD: 0.28,
  BOSS_ACTIVE_COMMON_SHOOT_RATE_FACTOR: 0.3,

  // Topes y reglas de los nuevos enemigos por Acto (REPORTE_ENEMIGOS_Y_BALANCE.txt)
  HOUND_MAX_SPEED: 165,
  MAX_ACTIVE_HOUNDS: 20,
  MAX_ACTIVE_LEECHES: 10,
  MAX_ACTIVE_BASTIONS: 5,
  LEECH_BURST_TELEGRAPH_SECONDS: 0.78,
  LEECH_BURST_RADIUS: 60,
  BASTION_FRONTAL_DAMAGE_FACTOR: 0.5,
  BASTION_SHIELD_DOT_THRESHOLD: 0.25,

  // Topes de entidades para 60-120 FPS y reubicación fuera de pantalla
  MAX_ENEMIES: 125,
  ENEMY_RELOCATE_DISTANCE: 780,
  MAX_PLAYER_BULLETS: 160,
  MAX_GEMS: 140,
  MAX_PARTICLES: 90,
  MAX_FLOATING_TEXTS: 14,
  MAX_FROST_ZONES: 6,

  // Reloj de simulación fijo (Fixed Timestep Accumulator: 1s real = 1s de juego en 10-144 FPS)
  FIXED_SIM_STEP_SECONDS: 1 / 60,
  MAX_FRAME_DELTA_SECONDS: 0.25
} as const;

export const WEAPON_DPS_CORRIDORS: Record<WeaponRoleProfile, { min: number; max: number }> = {
  balanced: { min: 55, max: 68 },
  close_burst: { min: 70, max: 85 },
  piercing_slow: { min: 45, max: 58 },
  rapid_proc: { min: 62, max: 74 }
};

/**
 * Calcula el DPS sostenido de un arma incluyendo su tiempo de recarga.
 */
export function calculateSustainedWeaponDps(weapon: PrimaryWeaponDefinition): number {
  const dmgPerMag = weapon.damage * weapon.projectilesPerShot * weapon.magazineSize;
  const firingWindow = Math.max(0, weapon.magazineSize - 1) / Math.max(0.01, weapon.fireRate);
  const cycleSeconds = firingWindow + weapon.reloadTime;
  return dmgPerMag / Math.max(0.01, cycleSeconds);
}

/**
 * Regla antipenalización elemental (GAME_BALANCE_GUIDE §3.2):
 * combina daño base propio de la rama + porcentaje acotado del daño total por disparo.
 */
export function calculateElementalDamage(
  baseDamage: number,
  totalShotDamage: number,
  scaleFactor: number,
  maxBonus: number
): number {
  const scaledBonus = Math.min(maxBonus, Math.max(0, totalShotDamage * scaleFactor));
  return Math.round(baseDamage + scaledBonus);
}

/**
 * Curva polinómica calibrada de dificultad media-alta por minuto: baseHp * (1 + 0.25*m + 0.038*m²).
 * Mantiene el arranque ágil (min 0-2) y sube la exigencia progresiva en Actos II-IV (+13% HP a los 20m).
 */
export function calculateEnemyHpScale(elapsedSeconds: number): number {
  const minutes = Math.max(0, elapsedSeconds) / 60;
  return 1 + 0.25 * minutes + 0.038 * minutes * minutes;
}

/**
 * Curva de experiencia en dos tramos calibrada para 4 Jefes + 10 Ramas (OPEN-03 / OPEN-05):
 * - Arranque ágil (Nvl 1→2 con 14 XP en ~15s; Nvl 12–14 cerca del min 4 para llegar armado al 1er Jefe)
 * - Rampa progresiva desde Nvl 9 y Nvl 15: ~Nvl 20 en min 10 y ~Nvl 25–28 en min 20 (nunca Nvl 53)
 */
export function calculateXpToNextLevel(level: number): number {
  const n = Math.max(0, level - 1);
  const mid = Math.max(0, level - 9);
  const late = Math.max(0, level - 16);
  return Math.round(14 + n * 13 + n * n * 2.4 + mid * mid * 24 + late * late * 44);
}

/**
 * Retorna el factor multiplicador de velocidad (0..1) aplicando los topes duros de Escarcha.
 */
export function resolveChillSpeedFactor(
  chillTimer: number,
  isBoss: boolean,
  hasGlacialShatter: boolean
): number {
  if (chillTimer <= 0) {
    return 1;
  }
  const desiredSlow = hasGlacialShatter
    ? BALANCE_LIMITS.MAX_COMMON_CHILL_SLOW
    : BALANCE_LIMITS.BASE_COMMON_CHILL_SLOW;
  const cappedSlow = isBoss
    ? Math.min(BALANCE_LIMITS.MAX_BOSS_CHILL_SLOW, desiredSlow)
    : Math.min(BALANCE_LIMITS.MAX_COMMON_CHILL_SLOW, desiredSlow);
  return 1 - cappedSlow;
}
