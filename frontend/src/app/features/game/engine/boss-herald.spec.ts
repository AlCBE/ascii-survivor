import { describe, expect, it } from 'vitest';
import { GameMother } from '../game.mother';
import { updateHeraldBossAI } from './boss-herald';
import { BOSS_DEFINITIONS_BY_ID, updateUniqueBossAI } from './boss-patterns';
import { BALANCE_LIMITS } from './combat-balance';
import { createEnemyForWave } from './wave-spawner';

describe('boss-herald (Heraldo de la Noche — 3 Fases)', () => {
  it('updateHeraldBossAI_Fase1_EjecutaGuillotinaYDiveDashSinOrbes', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 140, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    let hazardHits = 0;
    let impacts = 0;
    const ctx = {
      player,
      enemyBullets,
      hazardZones: [],
      rng: GameMother.crearRng([0.5]),
      nextEntityId: () => 1,
      spawnMinion: () => undefined,
      onPhaseTwo: () => undefined,
      onPlayerHazardHit: () => {
        hazardHits += 1;
      },
      onCentaurImpact: () => {
        impacts += 1;
      }
    };
    const boss = createEnemyForWave(1, 1110, 0, 0, 26, GameMother.crearRng([0.5]), true, 0, 'night_herald');
    boss.x = 0;
    boss.y = 0;
    boss.dashTimer = 0.01;
    const def = BOSS_DEFINITIONS_BY_ID.night_herald;

    // Act — step 0: Guillotina; step 1: Dive-Dash (~6.4s total)
    let sawLineScar = false;
    let sawCrater = false;
    for (let i = 0; i < 165; i++) {
      updateHeraldBossAI(boss, 0.04, 1, 0, 1, 1, def, ctx);
      if (boss.herald?.scars.some((s) => s.kind === 'line')) sawLineScar = true;
      if (boss.herald?.scars.some((s) => s.kind === 'crater')) sawCrater = true;
    }

    // Assert
    expect(sawLineScar).toBe(true);
    expect(sawCrater).toBe(true);
    expect(hazardHits).toBeGreaterThanOrEqual(1);
    expect(impacts).toBeGreaterThanOrEqual(2);
    expect(enemyBullets.length).toBe(0);
  });

  it('updateHeraldBossAI_Fase2_EjecutaDescensoSimpleYTripleBlinkZSinOrbes', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 160, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    const ctx = {
      player,
      enemyBullets,
      hazardZones: [],
      rng: GameMother.crearRng([0.5]),
      nextEntityId: () => 1,
      spawnMinion: () => undefined,
      onPhaseTwo: () => undefined,
      onPlayerHazardHit: () => undefined,
      onCentaurImpact: () => undefined
    };
    const boss = createEnemyForWave(2, 1110, 0, 0, 26, GameMother.crearRng([0.5]), true, 0, 'night_herald');
    boss.x = 0;
    boss.y = 0;
    boss.dashTimer = 0.01;
    const def = BOSS_DEFINITIONS_BY_ID.night_herald;

    // Act — step 0: Descenso simple (solo X); step 1: Triple Blink Z
    let sawXScar = false;
    let sawZTele = false;
    let sawStar8 = false;
    for (let i = 0; i < 160; i++) {
      updateHeraldBossAI(boss, 0.04, 1, 0, 1, 2, def, ctx);
      if (boss.herald?.scars.some((s) => s.kind === 'x')) sawXScar = true;
      if (boss.herald?.scars.some((s) => s.kind === 'star8')) sawStar8 = true;
      if (boss.herald?.phaseState === 'zblink_tele') sawZTele = true;
    }

    // Assert
    expect(sawXScar).toBe(true);
    expect(sawStar8).toBe(false);
    expect(sawZTele).toBe(true);
    expect(enemyBullets.length).toBe(0);
  });

  it('updateUniqueBossAI_HeraldoFase3_AbreConSolNegroClonesYDescensoDobleStar8', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 180, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    const banners: string[] = [];
    let nextId = 1;
    const ctx = {
      player,
      enemyBullets,
      hazardZones: [],
      rng: GameMother.crearRng([0.5]),
      nextEntityId: () => nextId++,
      spawnMinion: () => undefined,
      onPhaseTwo: (name: string) => banners.push(name),
      onPlayerHazardHit: () => undefined,
      onCentaurImpact: () => undefined
    };
    const boss = createEnemyForWave(3, 1110, 0, 0, 26, GameMother.crearRng([0.5]), true, 0, 'night_herald');
    boss.x = 0;
    boss.y = 0;
    boss.bossPhase = 2;
    boss.hp = Math.round(boss.maxHp * 0.28);

    // Act — transiciona a F3 y abre de inmediato con Sol Negro -> Ecos Gemelos -> Descenso Doble (star8)
    let sawClones = false;
    let sawStar8 = false;
    let sawAura = false;
    for (let i = 0; i < 320; i++) {
      updateUniqueBossAI(boss, 0.04, 1, 0, 1, ctx);
      if (boss.herald?.aura) sawAura = true;
      if ((boss.herald?.clones.length ?? 0) > 0) sawClones = true;
      if (boss.herald?.scars.some((s) => s.kind === 'star8')) sawStar8 = true;
    }

    // Assert
    expect(boss.bossPhase).toBe(3);
    expect(banners[0]).toContain('ECLIPSE TOTAL');
    expect(sawAura).toBe(true);
    expect(sawClones).toBe(true);
    expect(sawStar8).toBe(true);
    expect(enemyBullets.length).toBeGreaterThanOrEqual(16);
    expect(enemyBullets.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_BOSS_ENEMY_BULLETS);
  });
});
