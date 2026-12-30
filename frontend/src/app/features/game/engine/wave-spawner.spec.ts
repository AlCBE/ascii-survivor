import { GameMother } from '../game.mother';
import { BALANCE_LIMITS } from './combat-balance';
import {
  chooseWaveEnemyKind,
  createEnemyForWave,
  createEnemyWithKind,
  getHoundPackSize,
  getSpawnIntervalSeconds
} from './wave-spawner';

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

  it('getHoundPackSize_SegunTiempoYLimite_RespetaVentanaYTopeVeinte', () => {
    // Arrange & Act
    const beforeAct = getHoundPackSize(119, GameMother.crearRng([0.01]), 0);
    const earlyPack = getHoundPackSize(150, GameMother.crearRng([0.05]), 0);
    const earlyMiss = getHoundPackSize(150, GameMother.crearRng([0.5]), 0);
    const midPack = getHoundPackSize(360, GameMother.crearRng([0.1]), 0);
    const clampedPack = getHoundPackSize(780, GameMother.crearRng([0.1]), BALANCE_LIMITS.MAX_ACTIVE_HOUNDS - 1);
    const cappedPack = getHoundPackSize(780, GameMother.crearRng([0.01]), BALANCE_LIMITS.MAX_ACTIVE_HOUNDS);

    // Assert
    expect(beforeAct).toBe(0);
    expect(earlyPack).toBe(2);
    expect(earlyMiss).toBe(0);
    expect(midPack).toBe(3);
    expect(clampedPack).toBe(1);
    expect(cappedPack).toBe(0);
  });

  it('chooseWaveEnemyKind_BastionYLamprea_SoloAparecenEnSuActoYRespetanTope', () => {
    // Arrange & Act
    const earlyNotBastion = chooseWaveEnemyKind(300, GameMother.crearRng([0.02]), 0, 0, 0);
    const bastionAt9Min = chooseWaveEnemyKind(540, GameMother.crearRng([0.02]), 0, 0, 0);
    const bastionCapped = chooseWaveEnemyKind(540, GameMother.crearRng([0.02]), 0, 0, BALANCE_LIMITS.MAX_ACTIVE_BASTIONS);
    const earlyNotLeech = chooseWaveEnemyKind(300, GameMother.crearRng([0.08]), 0, 0, 0);
    const leechAt6Min = chooseWaveEnemyKind(360, GameMother.crearRng([0.05]), 0, 0, 0);
    const leechCapped = chooseWaveEnemyKind(360, GameMother.crearRng([0.05]), 0, BALANCE_LIMITS.MAX_ACTIVE_LEECHES, 0);
    const rangedAt14Min = chooseWaveEnemyKind(840, GameMother.crearRng([0.92]), 0, 0, 0);
    const rangedCapped = chooseWaveEnemyKind(840, GameMother.crearRng([0.92]), BALANCE_LIMITS.MAX_COMMON_RANGED_ENEMIES, 0, 0);

    // Assert
    expect(earlyNotBastion).toBe('shadow');
    expect(bastionAt9Min).toBe('bastion');
    expect(bastionCapped).toBe('shadow');
    expect(earlyNotLeech).toBe('shadow');
    expect(leechAt6Min).toBe('abyssal_leech');
    expect(leechCapped).toBe('shadow');
    expect(rangedAt14Min).toBe('cultist');
    expect(rangedCapped).toBe('brute');
  });

  it('createEnemyWithKind_SabuesoTopeVelocidadYArquetiposNuevos_CumplenPresupuestos', () => {
    // Arrange & Act
    const lateHound = createEnemyWithKind(1, 'hound', 1200, 100, 0, 15, GameMother.crearRng([0.5]));
    const leech = createEnemyWithKind(2, 'abyssal_leech', 0, 100, 0, 1, GameMother.crearRng([0.5]));
    const bastion = createEnemyWithKind(3, 'bastion', 0, 100, 0, 1, GameMother.crearRng([0.5]));

    // Assert
    expect(lateHound.speed).toBe(BALANCE_LIMITS.HOUND_MAX_SPEED);
    expect(lateHound.radius).toBe(12);
    expect(leech.maxHp).toBe(34);
    expect(bastion.maxHp).toBe(140);
    expect(bastion.radius).toBe(22);
  });
});
