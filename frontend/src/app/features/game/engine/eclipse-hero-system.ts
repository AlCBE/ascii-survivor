import {
  DAWN_PALETTE,
  EclipseForm,
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState
} from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';
import { clearEnemyBulletsInRadius, spawnFloatingText } from './engine-effects';

export type CrossMarkExplosionFn = (
  origin: EnemyState,
  radius: number,
  damage: number,
  color: string,
  applyFrost: boolean,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
) => void;

export function tickEclipseTimers(state: GameState, dt: number): void {
  const p = state.player;
  if (p.heroId !== 'eclipse') return;

  if (p.eclipseIntroTimer > 0) {
    p.eclipseIntroTimer = Math.max(0, p.eclipseIntroTimer - dt);
  }
  if (p.eclipseSwapWindowTimer > 0) {
    p.eclipseSwapWindowTimer = Math.max(0, p.eclipseSwapWindowTimer - dt);
  }
  if (p.eclipseCrossProcCooldown > 0) {
    p.eclipseCrossProcCooldown = Math.max(0, p.eclipseCrossProcCooldown - dt);
  }
  if (p.eclipseUnionCooldown > 0) {
    p.eclipseUnionCooldown = Math.max(0, p.eclipseUnionCooldown - dt);
  }

  if (p.eclipseUnionTimer > 0) {
    p.eclipseUnionTimer = Math.max(0, p.eclipseUnionTimer - dt);
    if (p.eclipseUnionTimer === 0) {
      p.eclipseUnionCooldown = BALANCE_LIMITS.ECLIPSE_UNION_COOLDOWN;
      // Queda al frente quien descansó más tiempo para sostener el ritmo de relevo
      p.eclipseForm = p.eclipseAngelTime > p.eclipseDemonTime ? 'demon' : 'angel';
      p.eclipseStanceTime = 0;
      p.eclipseSwapWindowTimer = BALANCE_LIMITS.ECLIPSE_SWAP_WINDOW_SECONDS;
      p.eclipseSwapRewardClaimed = true;
      state.shockwaves.push({
        x: p.x,
        y: p.y,
        radius: 10,
        maxRadius: 48,
        color: DAWN_PALETTE.cream,
        life: 0.24,
        maxLife: 0.24
      });
    }
    return;
  }

  p.eclipseStanceTime += dt;
  if (p.eclipseForm === 'angel') {
    p.eclipseAngelTime += dt;
  } else {
    p.eclipseDemonTime += dt;
  }
}

export function handleEclipseDash(state: GameState): void {
  const p = state.player;
  if (p.eclipseUnionTimer > 0) {
    return;
  }

  if (p.eclipseVowArmed) {
    p.eclipseVowArmed = false;
    p.eclipseVow = 0;
    p.eclipseUnionTimer = BALANCE_LIMITS.ECLIPSE_UNION_DURATION;
    p.eclipseStanceTime = 0;
    clearEnemyBulletsInRadius(state, p.x, p.y, BALANCE_LIMITS.ECLIPSE_UNION_CLEAR_RADIUS);
    state.shockwaves.push(
      {
        x: p.x,
        y: p.y,
        radius: 10,
        maxRadius: BALANCE_LIMITS.ECLIPSE_UNION_CLEAR_RADIUS,
        color: DAWN_PALETTE.cream,
        life: 0.34,
        maxLife: 0.34
      },
      {
        x: p.x,
        y: p.y,
        radius: 10,
        maxRadius: 68,
        color: DAWN_PALETTE.crimson,
        life: 0.28,
        maxLife: 0.28
      }
    );
    state.lastSynergyBanner = 'VOTO: ESPALDA CON ESPALDA';
    state.synergyBannerTimer = 2.4;
    spawnFloatingText(state, p.x, p.y - 30, 'UNIÓN', DAWN_PALETTE.cream);
    return;
  }

  p.eclipseForm = p.eclipseForm === 'angel' ? 'demon' : 'angel';
  p.eclipseStanceTime = 0;
  p.eclipseSwapWindowTimer = BALANCE_LIMITS.ECLIPSE_SWAP_WINDOW_SECONDS;
  p.eclipseSwapRewardClaimed = false;
  spawnFloatingText(
    state,
    p.x,
    p.y - 28,
    p.eclipseForm === 'angel' ? 'AUREL' : 'VÉSPERA',
    p.eclipseForm === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream
  );
}

export function addEclipseVow(state: GameState, amount: number): void {
  const p = state.player;
  if (
    p.heroId !== 'eclipse' ||
    p.eclipseUnionTimer > 0 ||
    p.eclipseUnionCooldown > 0 ||
    p.eclipseVowArmed
  ) {
    return;
  }
  p.eclipseVow = Math.min(100, p.eclipseVow + amount);
  if (p.eclipseVow >= 100) {
    p.eclipseVowArmed = true;
    spawnFloatingText(state, p.x, p.y - 36, 'VOTO LISTO', DAWN_PALETTE.crimson);
  }
}

export function resolveEclipseStaminaFactor(state: GameState): number {
  const p = state.player;
  if (p.heroId !== 'eclipse' || p.eclipseUnionTimer > 0) {
    return 1;
  }
  const over = p.eclipseStanceTime - BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS;
  if (over <= 0) {
    return 1;
  }
  const drop = Math.min(1 - BALANCE_LIMITS.ECLIPSE_FATIGUE_MIN_FACTOR, over * 0.0875);
  return Math.max(BALANCE_LIMITS.ECLIPSE_FATIGUE_MIN_FACTOR, 1 - drop);
}

export function applyEclipseBulletEffects(
  state: GameState,
  enemy: EnemyState,
  tag: EclipseForm,
  appliedDamage: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  triggerExplosion: CrossMarkExplosionFn
): void {
  const p = state.player;
  const stamina = resolveEclipseStaminaFactor(state);

  if (p.eclipseSwapWindowTimer > 0 && !p.eclipseSwapRewardClaimed) {
    p.eclipseSwapRewardClaimed = true;
    addEclipseVow(state, BALANCE_LIMITS.ECLIPSE_VOW_SWAP_HIT);
  }

  if (tag === 'angel') {
    enemy.angelMarkTimer = BALANCE_LIMITS.ECLIPSE_ANGEL_MARK_DURATION;
    if (enemy.demonMarkTimer > 0 && p.eclipseCrossProcCooldown <= 0) {
      p.eclipseCrossProcCooldown = BALANCE_LIMITS.ECLIPSE_CROSS_PROC_COOLDOWN;
      enemy.demonMarkTimer = 0;
      const burst = Math.round(22 * stats.elementalDamageMultiplier * stamina);
      enemy.hp -= burst;
      addEclipseVow(state, BALANCE_LIMITS.ECLIPSE_VOW_CROSS_MARK);
      spawnFloatingText(state, enemy.x, enemy.y - enemy.radius - 10, `+${burst}`, DAWN_PALETTE.cream);
      triggerExplosion(enemy, 56, Math.round(burst * 0.75), DAWN_PALETTE.cream, false, stats, sounds);
    }
    return;
  }

  // Demonio sereno (Véspera): micro-estallido cercano + marca Ceniza + burn suave
  enemy.demonMarkTimer = BALANCE_LIMITS.ECLIPSE_DEMON_MARK_DURATION;
  enemy.burnTimer = Math.max(enemy.burnTimer, 1.8);
  enemy.burnStacks = Math.max(1, enemy.burnStacks);

  const splashDmg = Math.max(2, Math.round(appliedDamage * BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_FACTOR * stamina));
  const splashRSq = BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_RADIUS * BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_RADIUS;
  for (let k = 0; k < state.enemies.length; k++) {
    const other = state.enemies[k];
    if (other.id === enemy.id || other.hp <= 0) continue;
    const dx = other.x - enemy.x;
    const dy = other.y - enemy.y;
    if (dx * dx + dy * dy <= splashRSq) {
      other.hp -= splashDmg;
      other.hitFlashTimer = 0.06;
    }
  }

  if (enemy.angelMarkTimer > 0 && p.eclipseCrossProcCooldown <= 0) {
    p.eclipseCrossProcCooldown = BALANCE_LIMITS.ECLIPSE_CROSS_PROC_COOLDOWN;
    enemy.angelMarkTimer = 0;
    const burst = Math.round(24 * stats.elementalDamageMultiplier * stamina);
    enemy.hp -= burst;
    addEclipseVow(state, BALANCE_LIMITS.ECLIPSE_VOW_CROSS_MARK);
    spawnFloatingText(state, enemy.x, enemy.y - enemy.radius - 10, `*${burst}`, DAWN_PALETTE.crimson);
    triggerExplosion(enemy, 62, Math.round(burst * 0.75), DAWN_PALETTE.crimson, false, stats, sounds);
  }
}
