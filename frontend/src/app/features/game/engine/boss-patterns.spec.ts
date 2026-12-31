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

    // Act & Assert: Vigía/Tejedora/Heraldo pasan a Fase 2 y Coloso a Fase 2 (66%)
    for (const def of BOSS_SCHEDULE) {
      const boss = createEnemyForWave(nextId++, def.spawnSeconds, 180, 0, 18, GameMother.crearRng([0.5]), true, 0, def.id);
      boss.hp = Math.round(boss.maxHp * (def.id === 'thorn_colossus' ? 0.6 : 0.45));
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

  it('updateUniqueBossAI_ColosoFase1Fase2YFase3_SaltaEnArcoRompeArmaduraYDisparaLateralmente', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 200, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    const hazardZones: { x: number; y: number; radius: number; telegraphTimer: number; maxTelegraph: number; kind: 'curse' | 'leap' }[] = [];
    let nextId = 1;
    const phaseBanners: string[] = [];
    const ctx = {
      player,
      enemyBullets,
      hazardZones,
      rng: GameMother.crearRng([0.3, 0.7]),
      nextEntityId: () => nextId++,
      spawnMinion: () => undefined,
      onPhaseTwo: (name: string) => {
        phaseBanners.push(name);
      }
    };

    const boss = createEnemyForWave(99, 540, 0, 0, 20, GameMother.crearRng([0.5]), true, 0, 'thorn_colossus');
    boss.x = 0;
    boss.y = 0;
    boss.dashTimer = 0.01;

    // Act 1: step 0 en Fase 1 -> salto parabólico A -> B (coil -> air con z>0 -> aterrizaje en 200 con 8 orbes)
    let sawMidAir = false;
    for (let i = 0; i < 24; i++) {
      updateUniqueBossAI(boss, 0.05, 1, 0, 1, ctx);
      if (boss.bossLeapPhase === 'air' && (boss.bossLeapZ ?? 0) > 20 && boss.x > 0 && boss.x < 200) {
        sawMidAir = true;
      }
    }

    // Assert 1
    expect(hazardZones.some((z) => z.kind === 'leap')).toBe(true);
    expect(sawMidAir).toBe(true);
    expect(boss.bossLeapPhase).toBeUndefined();
    expect(boss.x).toBe(200);
    expect(enemyBullets.length).toBe(8);

    // Act 2: bajar a Fase 2 (<= 66%) -> explosión radial de 10 orbes + doble embestida con disparos ±90°
    enemyBullets.length = 0;
    boss.hp = Math.round(boss.maxHp * 0.6);
    boss.bossPunishTimer = 0;
    let sawChainedDash = false;
    for (let i = 0; i < 90; i++) {
      updateUniqueBossAI(boss, 0.05, 1, 0, 1, ctx);
      if (boss.bossDashedOnce) sawChainedDash = true;
    }

    // Assert 2: 10 orbes por cambio de fase + disparos laterales + 4 orbes finales, <= MAX_BOSS_ENEMY_BULLETS
    expect(boss.bossPhase).toBe(2);
    expect(phaseBanners[0]).toContain('ARMADURA ROTA');
    expect(sawChainedDash).toBe(true);
    expect(enemyBullets.length).toBeGreaterThanOrEqual(20);
    expect(enemyBullets.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS);

    // Act 3: bajar a Fase 3 (<= 33%) -> segunda explosión radial y aceleración
    enemyBullets.length = 0;
    boss.hp = Math.round(boss.maxHp * 0.3);
    updateUniqueBossAI(boss, 0.05, 1, 0, 1, ctx);

    // Assert 3
    expect(boss.bossPhase).toBe(3);
    expect(phaseBanners[1]).toContain('NÚCLEO EXPUESTO');
    expect(enemyBullets.length).toBe(12);
  });

  it('updateUniqueBossAI_TejedoraYHeraldo_CubrenMaldicionesTeletransporteCruzYEspiral', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 0, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    const hazardZones: { x: number; y: number; radius: number; telegraphTimer: number; maxTelegraph: number; kind: 'curse' | 'leap' }[] = [];
    let nextId = 1;
    let shadowsSummoned = 0;
    const ctx = {
      player,
      enemyBullets,
      hazardZones,
      rng: GameMother.crearRng([0.25, 0.5, 0.75]),
      nextEntityId: () => nextId++,
      spawnMinion: (kind: string) => {
        if (kind === 'shadow') shadowsSummoned += 1;
      },
      onPhaseTwo: () => undefined
    };

    // Act 1: Tejedora en Fase 1 recorre curse (step 0) y teleport + 4 sombras (step 1)
    const weaver = createEnemyForWave(200, 840, 160, 0, 22, GameMother.crearRng([0.5]), true, 0, 'eclipse_weaver');
    weaver.bossPhase = 1;
    weaver.dashTimer = 0.01;
    for (let i = 0; i < 35; i++) updateUniqueBossAI(weaver, 0.05, -1, 0, 1, ctx);
    weaver.bossPunishTimer = 0;
    weaver.dashTimer = 0.01;
    for (let i = 0; i < 35; i++) updateUniqueBossAI(weaver, 0.05, -1, 0, 1, ctx);

    // Assert 1
    expect(hazardZones.filter((z) => z.kind === 'curse').length).toBe(3);
    expect(shadowsSummoned).toBe(4);

    // Act 2: Heraldo en Fase 2 recorre los 3 pasos (cross + maldiciones, doble dash, spiral)
    enemyBullets.length = 0;
    const herald = createEnemyForWave(300, 1110, 180, 0, 25, GameMother.crearRng([0.5]), true, 0, 'night_herald');
    herald.hp = Math.round(herald.maxHp * 0.4);
    for (let cycle = 0; cycle < 3; cycle++) {
      herald.bossPunishTimer = 0;
      herald.dashTimer = 0.01;
      for (let i = 0; i < 65; i++) updateUniqueBossAI(herald, 0.05, -1, 0, 1, ctx);
    }

    // Assert 2: cruz (8) + dash + espiral (10) acotados por MAX_BOSS_ENEMY_BULLETS (26)
    expect(herald.bossPhase).toBe(2);
    expect(enemyBullets.length).toBeGreaterThanOrEqual(18);
    expect(enemyBullets.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS);
    expect(hazardZones.filter((z) => z.kind === 'curse').length).toBeGreaterThanOrEqual(5);
  });

  it('updateUniqueBossAI_VigiaFase1YTopeDeBalas_EjecutaAbanicoSimpleYRespetaCap', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 0, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    let nextId = 1;
    const ctx = {
      player,
      enemyBullets,
      hazardZones: [],
      rng: GameMother.crearRng([0.5]),
      nextEntityId: () => nextId++,
      spawnMinion: () => undefined,
      onPhaseTwo: () => undefined
    };
    const watcher = createEnemyForWave(400, 240, 200, 0, 12, GameMother.crearRng([0.5]), true, 0, 'abyssal_watcher');
    watcher.dashTimer = 0.01;

    // Act 1: Fase 1 step 0 -> abanico de 5 orbes
    for (let i = 0; i < 20; i++) updateUniqueBossAI(watcher, 0.05, -1, 0, 1, ctx);
    expect(enemyBullets.length).toBe(5);

    // Act 2: llenar pool al tope antes de step 1/2 -> nunca supera MAX_BOSS_ENEMY_BULLETS
    while (enemyBullets.length < BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS) {
      enemyBullets.push({ id: nextId++, x: 0, y: 0, vx: 0, vy: 0, radius: 7, life: 4, fromBoss: true });
    }
    watcher.bossPhase = 2;
    watcher.bossPatternIndex = 0;
    watcher.bossPunishTimer = 0;
    watcher.dashTimer = 0.01;
    for (let i = 0; i < 25; i++) updateUniqueBossAI(watcher, 0.05, -1, 0, 1, ctx);

    // Assert 2
    expect(enemyBullets.length).toBe(BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS);
  });
});
