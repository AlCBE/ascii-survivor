import { describe, expect, it } from 'vitest';
import { GameMother } from '../game.mother';
import { BOSS_SCHEDULE, updateUniqueBossAI } from './boss-patterns';
import { BALANCE_LIMITS } from './combat-balance';
import { GameEngine } from './game-engine';
import { createEnemyForWave } from './wave-spawner';

describe('boss-patterns (4 Jefes Únicos de 2 Fases)', () => {
  it('BOSS_SCHEDULE_RespetaCuatroHitosUnicos', () => {
    // Arrange & Act & Assert
    expect(BOSS_SCHEDULE.map((b) => b.spawnSeconds)).toEqual([240, 540, 840, 1110]);
    expect(new Set(BOSS_SCHEDULE.map((b) => b.id)).size).toBe(4);
  });

  it('updateUniqueBossAI_VigiaColosoTejedoraYHeraldo_ActivanFase2YPatronesSinExcederTopeBalas', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 0, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    const hazardZones: { x: number; y: number; radius: number; telegraphTimer: number; maxTelegraph: number; kind: 'curse' | 'leap' }[] = [];
    let nextId = 1;
    let phase2Count = 0;
    let minionCount = 0;

    const ctx = {
      player,
      enemyBullets,
      hazardZones,
      rng: GameMother.crearRng([0.2, 0.6, 0.8]),
      nextEntityId: () => nextId++,
      spawnMinion: () => {
        minionCount += 1;
      },
      onPhaseTwo: () => {
        phase2Count += 1;
      }
    };

    // Act & Assert: cada uno de los 4 Jefes pasa a Fase 2 y emite sus patrones propios
    for (const def of BOSS_SCHEDULE) {
      const boss = createEnemyForWave(nextId++, def.spawnSeconds, 180, 0, 18, GameMother.crearRng([0.5]), true, 0, def.id);
      boss.hp = Math.round(boss.maxHp * 0.45);
      boss.dashTimer = 0.01;
      updateUniqueBossAI(boss, 0.05, -1, 0, 1, ctx);
      expect(boss.bossPhase).toBe(2);

      // Avanzar hasta que pase la pausa de cambio de fase, el aviso y ejecute el patrón
      for (let i = 0; i < 40; i++) {
        updateUniqueBossAI(boss, 0.05, -1, 0, 1, ctx);
      }
      expect(enemyBullets.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS);
    }

    expect(phase2Count).toBe(4);
    expect(minionCount).toBeGreaterThanOrEqual(3); // Vigía invoca 3 eyebats en Fase 2
    expect(hazardZones.length).toBeGreaterThanOrEqual(1); // Coloso/Tejedora/Heraldo generan zonas de aviso
  });

  it('GameEngine_InvocacionesPriorizanJefeYMuerteDeJefeLimpiaBalasYSueltaRespiro', () => {
    // Arrange: sombra cerca (90px) y Jefe vivo dentro de rango (320px) + Eco Depredador
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'ishamel');
    const mut = engine.getState() as {
      spawnTimer: number;
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
      enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[];
      player: { upgrades: Record<string, number>; daggerCooldown: number };
    };
    mut.spawnTimer = 999;
    mut.player.upgrades = { errant_daggers: 1, predator_echo: 1 };
    mut.player.daggerCooldown = 0.01;

    const shadow = GameMother.crearEnemy({ id: 10, x: 90, y: 0, speed: 0, hp: 500, maxHp: 500 });
    const boss = createEnemyForWave(20, 240, 300, 0, 15, GameMother.crearRng([0.5]), true, 0, 'abyssal_watcher');
    boss.x = 280;
    boss.y = 0;
    boss.hp = 10; // morirá en el primer impacto
    mut.enemies.push(shadow, boss);
    mut.enemyBullets.push({ id: 99, x: 150, y: 50, vx: 0, vy: 0, radius: 6, life: 3, fromBoss: true });

    // Act: disparar dagas (priorizan al Jefe), avanzan y lo matan
    for (let i = 0; i < 15; i++) {
      engine.step(0.05, GameMother.crearInput());
    }

    // Assert: Jefe derrotado, balas enemigas borradas, valle de respiro 10s, cofre y lluvia de gemas
    expect(engine.getState().enemies.some((e) => e.isBoss)).toBe(false);
    expect(engine.getState().enemyBullets.length).toBe(0);
    expect(engine.getState().bossRespiteTimer).toBeGreaterThan(8);
    expect(engine.getState().chests.length).toBe(1);
    expect(engine.getState().gems.length).toBeGreaterThanOrEqual(8);
  });
});
