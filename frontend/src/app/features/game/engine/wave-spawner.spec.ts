import { GameMother } from '../game.mother';
import { chooseWaveEnemyKind, createEnemyForWave, getSpawnIntervalSeconds } from './wave-spawner';

describe('wave-spawner', () => {
  it('getSpawnIntervalSeconds_AlAvanzarTiempo_ReduceIntervaloHastaTope', () => {
    // Arrange & Act
    const start = getSpawnIntervalSeconds(0);
    const mid = getSpawnIntervalSeconds(300);
    const late = getSpawnIntervalSeconds(1200);

    // Assert
    expect(start).toBeCloseTo(1.1);
    expect(mid).toBeLessThan(start);
    expect(late).toBe(0.26);
  });

  it('chooseWaveEnemyKind_SegunTiempo_IntroduceEyebatCultistYBrute', () => {
    // Arrange & Act
    const earlyShadow = chooseWaveEnemyKind(10, GameMother.crearRng([0.2]));
    const earlyEyebat = chooseWaveEnemyKind(10, GameMother.crearRng([0.9]));
    const midCultist = chooseWaveEnemyKind(80, GameMother.crearRng([0.9]));
    const lateBrute = chooseWaveEnemyKind(180, GameMother.crearRng([0.9]));

    // Assert
    expect(earlyShadow).toBe('shadow');
    expect(earlyEyebat).toBe('eyebat');
    expect(midCultist).toBe('cultist');
    expect(lateBrute).toBe('brute');
  });

  it('createEnemyForWave_Jefe_EscalaVidaConNivelDelJugador', () => {
    // Arrange & Act
    const bossLow = createEnemyForWave(1, 90, 0, 0, 1, GameMother.crearRng([0.5]), true);
    const bossHigh = createEnemyForWave(2, 90, 0, 0, 10, GameMother.crearRng([0.5]), true);

    // Assert
    expect(bossLow.isBoss).toBe(true);
    expect(bossHigh.maxHp).toBeGreaterThan(bossLow.maxHp);
  });
});
