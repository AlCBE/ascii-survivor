import { EnemyKind, EnemyState, Rng } from '../models/game.models';

interface EnemyBlueprint {
  kind: EnemyKind;
  baseHp: number;
  speed: number;
  radius: number;
  xpValue: number;
  shootInterval: number;
}

const BLUEPRINTS: Record<EnemyKind, EnemyBlueprint> = {
  shadow: { kind: 'shadow', baseHp: 22, speed: 94, radius: 14, xpValue: 5, shootInterval: 0 },
  eyebat: { kind: 'eyebat', baseHp: 28, speed: 78, radius: 14, xpValue: 8, shootInterval: 3.6 },
  cultist: { kind: 'cultist', baseHp: 56, speed: 62, radius: 17, xpValue: 13, shootInterval: 2.9 },
  brute: { kind: 'brute', baseHp: 135, speed: 52, radius: 22, xpValue: 26, shootInterval: 0 },
  boss: { kind: 'boss', baseHp: 480, speed: 74, radius: 30, xpValue: 65, shootInterval: 0 }
};

export function getSpawnIntervalSeconds(elapsedSeconds: number): number {
  const minutes = elapsedSeconds / 60;
  return Math.max(0.26, 1.1 - minutes * 0.085);
}

export function chooseWaveEnemyKind(elapsedSeconds: number, rng: Rng): EnemyKind {
  const roll = rng.next();
  if (elapsedSeconds < 40) {
    return roll < 0.78 ? 'shadow' : 'eyebat';
  }
  if (elapsedSeconds < 110) {
    if (roll < 0.48) return 'shadow';
    if (roll < 0.78) return 'eyebat';
    return 'cultist';
  }
  if (roll < 0.35) return 'shadow';
  if (roll < 0.58) return 'eyebat';
  if (roll < 0.82) return 'cultist';
  return 'brute';
}

export function createEnemyForWave(
  id: number,
  elapsedSeconds: number,
  playerX: number,
  playerY: number,
  playerLevel: number,
  rng: Rng,
  isBoss = false
): EnemyState {
  const kind: EnemyKind = isBoss ? 'boss' : chooseWaveEnemyKind(elapsedSeconds, rng);
  const bp = BLUEPRINTS[kind];

  const angle = rng.next() * Math.PI * 2;
  const dist = 460 + rng.next() * 140;
  const timeScale = 1 + (elapsedSeconds / 60) * 0.24;
  const bossLevelScale = isBoss ? 1 + playerLevel * 0.14 : 1;
  const maxHp = Math.round(bp.baseHp * timeScale * bossLevelScale);

  return {
    id,
    kind,
    x: playerX + Math.cos(angle) * dist,
    y: playerY + Math.sin(angle) * dist,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    speed: bp.speed * (1 + Math.min(0.35, elapsedSeconds / 1200)),
    radius: bp.radius,
    xpValue: bp.xpValue,
    hitFlashTimer: 0,
    chillTimer: 0,
    animPhase: rng.next() * Math.PI * 2,
    shootTimer: bp.shootInterval > 0 ? bp.shootInterval * (0.5 + rng.next() * 0.5) : 0,
    dashTimer: isBoss ? 3.2 : 0,
    telegraphTimer: 0,
    dashDirX: 0,
    dashDirY: 0,
    isBoss
  };
}
