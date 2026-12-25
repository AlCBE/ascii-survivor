import { GameMother } from '../game.mother';
import { BALANCE_LIMITS } from './combat-balance';
import { chooseWaveEnemyKind, createEnemyForWave, getSpawnIntervalSeconds } from './wave-spawner';

describe('wave-spawner', () => {
  it('getSpawnIntervalSeconds_AlAvanzarTiempo_ReduceIntervaloHastaTope', () => {
    // Arrange & Act
    const start = getSpawnIntervalSeconds(0);
    const mid = getSpawnIntervalSeconds(300);
    const late = getSpawnIntervalSeconds(1200);

    // Assert
    expect(start).toBeCloseTo(1.05);
    expect(mid).toBeLessThan(start);
    expect(late).toBe(0.2);
  });

  it('chooseWaveEnemyKind_SegunTiempoYLimiteDeTiradores_RespetaTopeAntiSopaDeBalas', () => {
    // Arrange & Act
    const earlyShadow = chooseWaveEnemyKind(10, GameMother.crearRng([0.2]), 0);
    const earlyEyebat = chooseWaveEnemyKind(10, GameMother.crearRng([0.9]), 0);
    const midCultist = chooseWaveEnemyKind(80, GameMother.crearRng([0.95]), 0);
    const lateBrute = chooseWaveEnemyKind(180, GameMother.crearRng([0.6]), 0);
    const cappedRanged = chooseWaveEnemyKind(
      180,
      GameMother.crearRng([0.95]),
      BALANCE_LIMITS.MAX_COMMON_RANGED_ENEMIES
    );

    // Assert
    expect(earlyShadow).toBe('shadow');
    expect(earlyEyebat).toBe('eyebat');
    expect(midCultist).toBe('cultist');
    expect(lateBrute).toBe('brute');
    expect(cappedRanged).toBe('brute');
  });

  it('createEnemyForWave_JefeYComunes_EscalanConCurvaPolinomicaYVelocidadAcotada', () => {
    // Arrange & Act
    const bossLow = createEnemyForWave(1, 90, 0, 0, 1, GameMother.crearRng([0.5]), true);
    const bossHigh = createEnemyForWave(2, 90, 0, 0, 10, GameMother.crearRng([0.5]), true);
    const lateShadow = createEnemyForWave(3, 1200, 0, 0, 15, GameMother.crearRng([0.1]), false);

    // Assert
    expect(bossLow.isBoss).toBe(true);
    expect(bossHigh.maxHp).toBeGreaterThan(bossLow.maxHp);
    expect(lateShadow.speed).toBeLessThanOrEqual(BALANCE_LIMITS.BASE_MOVE_SPEED * 0.72 + 0.01);
  });

  it('createEnemyForWave_Jefes_UsanBaseHp720TrasSubidaDe50PorCiento', () => {
    // Arrange & Act
    const bossMin0 = createEnemyForWave(1, 0, 0, 0, 0, GameMother.crearRng([0.5]), true);
    const bossMin4 = createEnemyForWave(2, 240, 0, 0, 0, GameMother.crearRng([0.5]), true);

    // Assert: 720 * 1.00 = 720; 720 * (1 + 0.25*4 + 0.032*16) = 720 * 2.512 = 1809
    expect(bossMin0.maxHp).toBe(720);
    expect(bossMin4.maxHp).toBe(1809);
  });
});
