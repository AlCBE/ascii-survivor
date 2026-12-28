import { EffectiveCombatStats, GameSoundEvent, GameState, Rng } from '../models/game.models';
import { generateBossChestOptions } from './boss-tome-system';
import { BALANCE_LIMITS, calculateXpToNextLevel } from './combat-balance';
import { generateUpgradeOptions } from './upgrade-system';

export function mergeOverflowGem(
  state: GameState,
  xpValue: number,
  dropX: number,
  dropY: number
): void {
  const p = state.player;
  const gems = state.gems;
  let target = gems.find((g) => g.superGem && !g.magnetized);

  if (!target) {
    let bestDistSq = Infinity;
    for (let i = 0; i < gems.length; i++) {
      const g = gems[i];
      if (g.magnetized) continue;
      const dx = g.x - p.x;
      const dy = g.y - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        target = g;
      }
    }
  }

  if (!target) {
    target = gems[0];
  }

  if (target) {
    target.value += xpValue;
    target.large = true;
    target.superGem = true;
    // Si la Super-Gema quedó fuera del área visible (> 380 px), traerla cerca de la baja (tope 300 px)
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    if (dx * dx + dy * dy > 380 * 380) {
      const kx = dropX - p.x;
      const ky = dropY - p.y;
      const kDist = Math.hypot(kx, ky);
      if (kDist > 300) {
        target.x = p.x + (kx / kDist) * 300;
        target.y = p.y + (ky / kDist) * 300;
      } else {
        target.x = dropX;
        target.y = dropY;
      }
    }
  }
}

export function updateGems(
  state: GameState,
  rng: Rng,
  dt: number,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
): void {
  const p = state.player;
  const gems = state.gems;
  const magnetSq = stats.magnetRadius * stats.magnetRadius;
  const pickupSq =
    (BALANCE_LIMITS.PLAYER_VISUAL_RADIUS + 10) * (BALANCE_LIMITS.PLAYER_VISUAL_RADIUS + 10);
  let writeIdx = 0;

  for (let i = 0; i < gems.length; i++) {
    const gem = gems[i];
    const dx = p.x - gem.x;
    const dy = p.y - gem.y;
    const dSq = dx * dx + dy * dy;

    if (dSq <= magnetSq) {
      gem.magnetized = true;
    }

    // Nunca dejar abandonada una Super-Gema (> 520 px) fuera de pantalla al correr/hacer dash
    if (gem.superGem && !gem.magnetized && dSq > 520 * 520) {
      const d = Math.sqrt(dSq) || 1;
      gem.x = p.x - (dx / d) * 300;
      gem.y = p.y - (dy / d) * 300;
    }

    if (gem.magnetized) {
      const d = Math.sqrt(dSq) || 1;
      gem.x += (dx / d) * 420 * dt;
      gem.y += (dy / d) * 420 * dt;
    }

    if (dSq <= pickupSq) {
      p.xp += Math.max(1, Math.round(gem.value * stats.xpGainMultiplier));
      if (!sounds.includes('gem')) sounds.push('gem');
      continue;
    }

    gems[writeIdx++] = gem;
  }

  gems.length = writeIdx;

  if (p.xp >= p.xpToNext && state.phase === 'playing') {
    p.xp -= p.xpToNext;
    p.level += 1;
    p.xpToNext = calculateXpToNextLevel(p.level);
    state.pendingUpgrades = generateUpgradeOptions(p, rng, stats.levelUpOptionCount);
    state.phase = 'level_up';
    sounds.push('level_up');
  }
}

export function updateChests(state: GameState, rng: Rng, sounds: GameSoundEvent[]): void {
  if (state.phase !== 'playing') return;

  const p = state.player;
  const chests = state.chests;
  let writeIdx = 0;

  for (let i = 0; i < chests.length; i++) {
    const c = chests[i];
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    if (dx * dx + dy * dy <= 34 * 34 && state.phase === 'playing') {
      state.pendingChestOptions = generateBossChestOptions(p, rng);
      state.lastChestReward = null;
      state.phase = 'chest';
      sounds.push('chest');
      continue;
    }
    chests[writeIdx++] = c;
  }

  chests.length = writeIdx;
}
