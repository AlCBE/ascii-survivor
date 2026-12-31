import {
  BossArchetypeId,
  EnemyBulletState,
  EnemyKind,
  EnemyState,
  HazardZoneState,
  PlayerState,
  Rng
} from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';

export interface BossDefinition {
  readonly id: BossArchetypeId;
  readonly name: string;
  readonly spawnSeconds: number;
  readonly punishSeconds: number;
  readonly baseCooldown: number;
}

export const BOSS_SCHEDULE: readonly BossDefinition[] = [
  {
    id: 'abyssal_watcher',
    name: 'EL VIGÍA ABISAL',
    spawnSeconds: 240, // 04:00
    punishSeconds: 1.0,
    baseCooldown: 2.3
  },
  {
    id: 'thorn_colossus',
    name: 'EL COLOSO DE ESPINAS',
    spawnSeconds: 540, // 09:00
    punishSeconds: 1.2,
    baseCooldown: 2.4
  },
  {
    id: 'eclipse_weaver',
    name: 'LA TEJEDORA DEL ECLIPSE',
    spawnSeconds: 840, // 14:00
    punishSeconds: 1.0,
    baseCooldown: 2.5
  },
  {
    id: 'night_herald',
    name: 'HERALDO DE LA NOCHE',
    spawnSeconds: 1110, // 18:30 (Jefe Final)
    punishSeconds: 0.9,
    baseCooldown: 2.1
  }
];

export const BOSS_DEFINITIONS_BY_ID: Readonly<Record<BossArchetypeId, BossDefinition>> = {
  abyssal_watcher: BOSS_SCHEDULE[0],
  thorn_colossus: BOSS_SCHEDULE[1],
  eclipse_weaver: BOSS_SCHEDULE[2],
  night_herald: BOSS_SCHEDULE[3]
};

export interface BossAIContext {
  player: PlayerState;
  enemyBullets: EnemyBulletState[];
  hazardZones: HazardZoneState[];
  rng: Rng;
  nextEntityId: () => number;
  spawnMinion: (kind: EnemyKind, x: number, y: number) => void;
  onPhaseTwo: (bossName: string) => void;
}

function pushBossOrb(
  ctx: BossAIContext,
  x: number,
  y: number,
  angle: number,
  speed: number,
  radius = 7
): void {
  if (ctx.enemyBullets.length >= BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS) {
    return;
  }
  ctx.enemyBullets.push({
    id: ctx.nextEntityId(),
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    life: 4.5,
    fromBoss: true
  });
}

function spawnFan(ctx: BossAIContext, x: number, y: number, baseAngle: number, count: number, spread: number, speed: number): void {
  for (let i = 0; i < count; i++) {
    const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
    pushBossOrb(ctx, x, y, baseAngle + offset, speed);
  }
}

function spawnRing(ctx: BossAIContext, x: number, y: number, count: number, angleOffset: number, speed: number): void {
  for (let i = 0; i < count; i++) {
    const angle = angleOffset + (i / count) * Math.PI * 2;
    pushBossOrb(ctx, x, y, angle, speed);
  }
}

function spawnCurseArc(ctx: BossAIContext, count: number, telegraphSeconds: number, radius = 52): void {
  // Dejar siempre al menos un sector >= 120° libre alrededor del jugador (GAME_BALANCE_GUIDE §2.2.1)
  const p = ctx.player;
  const openCenter = ctx.rng.next() * Math.PI * 2;
  const arcStart = openCenter + Math.PI / 2.2;
  const usableArc = Math.PI * 2 - Math.PI / 1.1;

  for (let i = 0; i < count; i++) {
    const f = count === 1 ? 0.5 : i / (count - 1);
    const angle = arcStart + f * usableArc;
    const dist = i === 0 ? 10 : 72 + ctx.rng.next() * 28;
    ctx.hazardZones.push({
      x: p.x + Math.cos(angle) * dist,
      y: p.y + Math.sin(angle) * dist,
      radius,
      telegraphTimer: telegraphSeconds,
      maxTelegraph: telegraphSeconds,
      kind: 'curse'
    });
  }
}

/**
 * Máquina de estados limpia de 2 Fases (Aviso -> Ataque -> Ventana Vulnerable)
 * para los 4 Jefes únicos de ASCII SURVIVOR (v0.11.0).
 */
export function updateUniqueBossAI(
  boss: EnemyState,
  dt: number,
  nx: number,
  ny: number,
  chillFactor: number,
  ctx: BossAIContext
): void {
  const archetype: BossArchetypeId = boss.bossArchetype ?? 'abyssal_watcher';
  const def = BOSS_DEFINITIONS_BY_ID[archetype];
  const baseAngle = Math.atan2(ny, nx);

  // Transiciones de fase: Coloso tiene 3 fases (66% y 33% rompiendo armadura); el resto 2 (<50%)
  const currentPhase = boss.bossPhase ?? 1;
  if (archetype === 'thorn_colossus') {
    if (currentPhase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.66) {
      boss.bossPhase = 2;
      boss.bossPunishTimer = Math.max(boss.bossPunishTimer ?? 0, 0.35);
      boss.bossLeapPhase = undefined;
      boss.bossLeapZ = 0;
      boss.dashTimer = Math.min(boss.dashTimer, 0.45);
      boss.bossPatternIndex = 1; // Próximo patrón: doble dash con disparos laterales ±90°
      spawnRing(ctx, boss.x, boss.y, 10, baseAngle, 140);
      ctx.onPhaseTwo(`${def.name} · ARMADURA ROTA`);
    } else if (currentPhase === 2 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.33) {
      boss.bossPhase = 3;
      boss.bossPunishTimer = Math.max(boss.bossPunishTimer ?? 0, 0.35);
      boss.bossLeapPhase = undefined;
      boss.bossLeapZ = 0;
      boss.dashTimer = Math.min(boss.dashTimer, 0.4);
      boss.bossPatternIndex = 1;
      spawnRing(ctx, boss.x, boss.y, 12, baseAngle, 156);
      ctx.onPhaseTwo(`${def.name} · NÚCLEO EXPUESTO`);
    }
  } else if (currentPhase === 1 && boss.hp > 0 && boss.hp <= boss.maxHp * 0.5) {
    boss.bossPhase = 2;
    boss.bossPunishTimer = Math.max(boss.bossPunishTimer ?? 0, 0.35);
    ctx.onPhaseTwo(def.name);
    if (archetype === 'abyssal_watcher' && !boss.bossMinionsSummoned) {
      boss.bossMinionsSummoned = true;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        ctx.spawnMinion('eyebat', boss.x + Math.cos(a) * 78, boss.y + Math.sin(a) * 78);
      }
    }
  }

  const phaseNum = boss.bossPhase ?? 1;
  const phase2 = phaseNum >= 2;
  const phase3 = phaseNum === 3;

  // Salto parabólico real A -> B del Coloso de Espinas (sin teletransporte ni daño aéreo)
  if (archetype === 'thorn_colossus' && boss.bossLeapPhase) {
    if (boss.bossLeapPhase === 'coil') {
      boss.bossLeapTimer = Math.max(0, (boss.bossLeapTimer ?? 0) - dt);
      if (boss.bossLeapTimer <= 0) {
        const airDur = phase3 ? 0.42 : 0.54;
        boss.bossLeapPhase = 'air';
        boss.bossLeapDuration = airDur;
        boss.bossLeapTimer = airDur;
        boss.bossLeapZ = 0;
      }
      return;
    }

    const airDur = boss.bossLeapDuration ?? 0.54;
    boss.bossLeapTimer = Math.max(0, (boss.bossLeapTimer ?? 0) - dt);
    const u = Math.max(0, Math.min(1, 1 - boss.bossLeapTimer / airDur));
    const sx = boss.bossLeapStartX ?? boss.x;
    const sy = boss.bossLeapStartY ?? boss.y;
    const tx = boss.bossTargetX ?? sx;
    const ty = boss.bossTargetY ?? sy;
    boss.x = sx + (tx - sx) * u;
    boss.y = sy + (ty - sy) * u;
    boss.bossLeapZ = 4 * u * (1 - u) * (boss.bossLeapHeight ?? 120);

    if (boss.bossLeapTimer <= 0) {
      boss.x = tx;
      boss.y = ty;
      boss.bossLeapPhase = undefined;
      boss.bossLeapZ = 0;
      boss.attackAnimTimer = phase3 ? 0.36 : 0.46;
      spawnRing(ctx, boss.x, boss.y, phase3 ? 10 : 8, baseAngle, phase3 ? 165 : 160);
      boss.bossPunishTimer = phase3 ? def.punishSeconds * 0.6 : def.punishSeconds;
      boss.dashTimer = def.baseCooldown * (phase3 ? 0.62 : phase2 ? 0.8 : 1);
    }
    return;
  }

  // Ventana vulnerable tras cada ataque (recompensa esquivar con Dash / movimiento)
  if ((boss.bossPunishTimer ?? 0) > 0) {
    boss.bossPunishTimer = Math.max(0, (boss.bossPunishTimer ?? 0) - dt);
    return;
  }

  // Ejecución de embestida activa
  if (boss.vx !== 0 || boss.vy !== 0) {
    boss.x += boss.vx * dt;
    boss.y += boss.vy * dt;
    boss.dashTimer -= dt;

    // En Fase 2/3, el Coloso dispara pares perpendiculares (±90°) hacia ambos costados en pleno dash
    if (archetype === 'thorn_colossus' && phase2) {
      boss.bossDashSideShotTimer = (boss.bossDashSideShotTimer ?? 0.05) - dt;
      if (boss.bossDashSideShotTimer <= 0) {
        boss.bossDashSideShotTimer = phase3 ? 0.08 : 0.1;
        const perp = Math.atan2(boss.dashDirY, boss.dashDirX) + Math.PI / 2;
        const sideSpeed = phase3 ? 195 : 172;
        pushBossOrb(ctx, boss.x + Math.cos(perp) * 14, boss.y + Math.sin(perp) * 14, perp, sideSpeed);
        pushBossOrb(
          ctx,
          boss.x - Math.cos(perp) * 14,
          boss.y - Math.sin(perp) * 14,
          perp + Math.PI,
          sideSpeed
        );
      }
    }

    if (boss.dashTimer <= 0) {
      if (archetype === 'thorn_colossus') {
        const perp = Math.atan2(boss.dashDirY, boss.dashDirX) + Math.PI / 2;
        for (const off of [-0.45, 0.45, Math.PI - 0.45, Math.PI + 0.45]) {
          pushBossOrb(ctx, boss.x, boss.y, perp + off, 165);
        }
      }
      boss.vx = 0;
      boss.vy = 0;
      boss.attackAnimTimer = 0.24;

      const chainSecondDash =
        !boss.bossDashedOnce &&
        ((archetype === 'thorn_colossus' && phase2) || archetype === 'night_herald');
      if (chainSecondDash) {
        boss.bossDashedOnce = true;
        boss.dashDirX = nx;
        boss.dashDirY = ny;
        boss.bossPendingAction = 'dash';
        boss.telegraphTimer = phase3 ? 0.38 : 0.55;
        return;
      }

      boss.bossDashedOnce = false;
      boss.bossPunishTimer = phase3 ? def.punishSeconds * 0.65 : def.punishSeconds;
      boss.dashTimer = def.baseCooldown * (phase3 ? 0.62 : phase2 ? 0.8 : 1);
    }
    return;
  }

  // Fase de aviso (telegrafiado fijo)
  if (boss.telegraphTimer > 0) {
    boss.telegraphTimer -= dt;
    if (boss.telegraphTimer <= 0) {
      executePendingBossAction(boss, phase2, def, ctx);
    }
    return;
  }

  // Movimiento base (Coloso acelera al perder armadura) + selección de próximo patrón
  const phaseSpeedFactor =
    archetype === 'thorn_colossus' ? (phase3 ? 1.55 : phase2 ? 1.28 : 1) : 1;
  boss.x += nx * boss.speed * phaseSpeedFactor * chillFactor * dt;
  boss.y += ny * boss.speed * phaseSpeedFactor * chillFactor * dt;
  boss.dashTimer -= dt;

  if (boss.dashTimer > 0) {
    return;
  }

  const step = boss.bossPatternIndex ?? 0;
  boss.bossPatternIndex = step + 1;
  boss.dashDirX = nx;
  boss.dashDirY = ny;
  boss.bossDashedOnce = false;

  if (archetype === 'abyssal_watcher') {
    if (step % 2 === 0) {
      boss.bossPendingAction = phase2 ? 'double_fan' : 'fan';
      boss.telegraphTimer = 0.6;
    } else {
      boss.bossPendingAction = 'dash';
      boss.telegraphTimer = 0.7;
    }
    return;
  }

  if (archetype === 'thorn_colossus') {
    if (step % 2 === 0) {
      const coilDur = phase3 ? 0.28 : 0.38;
      const airDur = phase3 ? 0.42 : 0.54;
      const totalTele = coilDur + airDur;
      boss.bossLeapPhase = 'coil';
      boss.bossLeapStartX = boss.x;
      boss.bossLeapStartY = boss.y;
      boss.bossTargetX = ctx.player.x;
      boss.bossTargetY = ctx.player.y;
      const dist = Math.hypot(boss.bossTargetX - boss.x, boss.bossTargetY - boss.y);
      boss.bossLeapHeight = Math.min(142, 74 + dist * 0.2);
      boss.bossLeapDuration = coilDur;
      boss.bossLeapTimer = coilDur;
      boss.bossLeapZ = 0;
      boss.telegraphTimer = 0;
      ctx.hazardZones.push({
        x: boss.bossTargetX,
        y: boss.bossTargetY,
        radius: 64,
        telegraphTimer: totalTele,
        maxTelegraph: totalTele,
        kind: 'leap'
      });
    } else {
      boss.bossPendingAction = 'dash';
      boss.bossDashSideShotTimer = 0.04;
      boss.telegraphTimer = phase3 ? 0.5 : 0.65;
    }
    return;
  }

  if (archetype === 'eclipse_weaver') {
    if (step % 2 === 0) {
      boss.bossPendingAction = 'curse';
      boss.telegraphTimer = 0.65;
      spawnCurseArc(ctx, 3, phase2 ? 0.78 : 0.85, 52);
    } else {
      boss.bossPendingAction = phase2 ? 'spiral' : 'teleport';
      boss.telegraphTimer = 0.6;
      if (step % 4 === 1 && !boss.bossMinionsSummoned) {
        boss.bossMinionsSummoned = true;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.spawnMinion('shadow', ctx.player.x + Math.cos(a) * 190, ctx.player.y + Math.sin(a) * 190);
        }
      }
    }
    void baseAngle;
    return;
  }

  // night_herald (Jefe Final 18:30)
  const mod = step % 3;
  if (mod === 0) {
    boss.bossPendingAction = 'cross';
    boss.telegraphTimer = 0.6;
    if (phase2) {
      spawnCurseArc(ctx, 2, 0.85, 50);
    }
  } else if (mod === 1) {
    boss.bossPendingAction = 'dash';
    boss.telegraphTimer = 0.65;
  } else {
    boss.bossPendingAction = 'spiral';
    boss.telegraphTimer = 0.65;
  }
}

function executePendingBossAction(
  boss: EnemyState,
  phase2: boolean,
  def: BossDefinition,
  ctx: BossAIContext
): void {
  const action = boss.bossPendingAction ?? 'dash';
  const aim = Math.atan2(boss.dashDirY, boss.dashDirX);
  boss.bossPendingAction = undefined;

  if (action === 'dash') {
    const dashSpeed =
      boss.bossArchetype === 'thorn_colossus'
        ? (boss.bossPhase === 3 ? 420 : boss.bossPhase === 2 ? 385 : 365)
        : 365;
    boss.vx = boss.dashDirX * dashSpeed;
    boss.vy = boss.dashDirY * dashSpeed;
    boss.bossDashSideShotTimer = 0.04;
    boss.dashTimer = boss.bossArchetype === 'thorn_colossus' && boss.bossPhase === 3 ? 0.44 : 0.52;
    return;
  }

  if (action === 'fan') {
    spawnFan(ctx, boss.x, boss.y, aim, 5, 1.15, 175);
    boss.bossPunishTimer = def.punishSeconds * 0.7;
    boss.dashTimer = def.baseCooldown;
    return;
  }

  if (action === 'double_fan') {
    spawnFan(ctx, boss.x, boss.y, aim, 5, 1.25, 180);
    spawnFan(ctx, boss.x, boss.y, aim + 0.16, 4, 0.95, 150);
    boss.bossPunishTimer = def.punishSeconds;
    boss.dashTimer = def.baseCooldown * 0.9;
    return;
  }

  if (action === 'leap') {
    if (boss.bossTargetX !== undefined && boss.bossTargetY !== undefined) {
      boss.x = boss.bossTargetX;
      boss.y = boss.bossTargetY;
    }
    spawnRing(ctx, boss.x, boss.y, 8, aim, 160);
    boss.bossPunishTimer = def.punishSeconds;
    boss.dashTimer = def.baseCooldown * (phase2 ? 0.85 : 1);
    return;
  }

  if (action === 'curse') {
    if (phase2) {
      spawnRing(ctx, boss.x, boss.y, 6, aim, 150);
    }
    boss.bossPunishTimer = def.punishSeconds * 0.75;
    boss.dashTimer = def.baseCooldown * (phase2 ? 0.85 : 1);
    return;
  }

  if (action === 'teleport') {
    const a = ctx.rng.next() * Math.PI * 2;
    boss.x = ctx.player.x + Math.cos(a) * 210;
    boss.y = ctx.player.y + Math.sin(a) * 210;
    spawnRing(ctx, boss.x, boss.y, 6, a, 155);
    boss.bossPunishTimer = def.punishSeconds * 0.8;
    boss.dashTimer = def.baseCooldown;
    return;
  }

  if (action === 'cross') {
    spawnRing(ctx, boss.x, boss.y, 4, aim, 190);
    spawnRing(ctx, boss.x, boss.y, 4, aim + Math.PI / 4, 150);
    boss.bossPunishTimer = def.punishSeconds * 0.85;
    boss.dashTimer = def.baseCooldown * (phase2 ? 0.85 : 1);
    return;
  }

  // spiral
  spawnRing(ctx, boss.x, boss.y, phase2 ? 10 : 8, (boss.bossPatternIndex ?? 0) * 0.45, 160);
  boss.bossPunishTimer = def.punishSeconds;
  boss.dashTimer = def.baseCooldown * (phase2 ? 0.88 : 1);
}
