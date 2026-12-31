import { describe, expect, it } from 'vitest';
import { GameMother } from '../game.mother';
import { pointToSegmentDist, updateCentaurBossAI } from './boss-centaur';
import { BOSS_DEFINITIONS_BY_ID } from './boss-patterns';
import { createEnemyForWave } from './wave-spawner';

describe('boss-centaur (El Centauro del Velo)', () => {
  it('pointToSegmentDist_PuntoSobreYFueraDeSegmento_CalculaDistanciaExacta', () => {
    // Arrange & Act & Assert
    expect(pointToSegmentDist(50, 0, 0, 0, 100, 0)).toBeCloseTo(0);
    expect(pointToSegmentDist(50, 12, 0, 0, 100, 0)).toBeCloseTo(12);
    expect(pointToSegmentDist(-10, 0, 0, 0, 100, 0)).toBeCloseTo(10);
    expect(pointToSegmentDist(5, 5, 5, 5, 5, 5)).toBeCloseTo(0);
  });

  it('updateCentaurBossAI_Fase2ADistancia_EjecutaDobleDashCruzadoEnXYCeroOrbes', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 260, y: 0 });
    const enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[] = [];
    let impacts = 0;
    let hazardHits = 0;
    const ctx = {
      player,
      enemyBullets,
      hazardZones: [],
      rng: GameMother.crearRng([0.4, 0.7]),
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
    const boss = createEnemyForWave(1, 840, 0, 0, 22, GameMother.crearRng([0.5]), true, 0, 'eclipse_centaur');
    boss.x = 0;
    boss.y = 0;
    boss.bossPhase = 2;
    boss.bossPatternIndex = 0;
    boss.dashTimer = 0.01;
    const def = BOSS_DEFINITIONS_BY_ID.eclipse_centaur;

    // Act
    let sawXCut = false;
    let sawScar = false;
    for (let i = 0; i < 65; i++) {
      updateCentaurBossAI(boss, 0.04, 1, 0, 1, true, def, ctx);
      if ((boss.centaur?.xCuts.length ?? 0) > 0) sawXCut = true;
      if ((boss.centaur?.floorScars.length ?? 0) > 0) sawScar = true;
    }

    // Assert
    expect(sawXCut).toBe(true);
    expect(sawScar).toBe(true);
    expect(impacts).toBeGreaterThanOrEqual(2);
    expect(hazardHits).toBeGreaterThanOrEqual(1);
    expect(enemyBullets.length).toBe(0);
  });

  it('updateCentaurBossAI_Fase2Cercano_EjecutaTajoXYRafagaFrontalConOndas', () => {
    // Arrange
    const player = GameMother.crearPlayer({ x: 95, y: 0 });
    let hazardHits = 0;
    const ctx = {
      player,
      enemyBullets: [],
      hazardZones: [],
      rng: GameMother.crearRng([0.2, 0.6]),
      nextEntityId: () => 1,
      spawnMinion: () => undefined,
      onPhaseTwo: () => undefined,
      onPlayerHazardHit: () => {
        hazardHits += 1;
      },
      onCentaurImpact: () => undefined
    };
    const boss = createEnemyForWave(2, 840, 0, 0, 22, GameMother.crearRng([0.5]), true, 0, 'eclipse_centaur');
    boss.x = 0;
    boss.y = 0;
    boss.bossPhase = 2;
    boss.bossPatternIndex = 1; // step impar <= 165px -> ráfaga frontal tipo E
    boss.dashTimer = 0.01;
    const def = BOSS_DEFINITIONS_BY_ID.eclipse_centaur;

    // Act
    let sawConeWaves = false;
    for (let i = 0; i < 32; i++) {
      updateCentaurBossAI(boss, 0.04, 1, 0, 1, true, def, ctx);
      if ((boss.centaur?.coneWaves.length ?? 0) > 0) sawConeWaves = true;
    }

    // Assert
    expect(sawConeWaves).toBe(true);
    expect(hazardHits).toBeGreaterThanOrEqual(1);
  });
});
