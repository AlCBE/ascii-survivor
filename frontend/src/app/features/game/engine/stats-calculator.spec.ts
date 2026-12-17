import { calculateCombatStats } from './stats-calculator';

describe('stats-calculator', () => {
  it('calculateCombatStats_RevolverSinMejoras_RetornaValoresBase', () => {
    // Arrange & Act
    const stats = calculateCombatStats('revolver', {}, 4);

    // Assert
    expect(stats.maxHearts).toBe(4);
    expect(stats.magazineSize).toBe(6);
    expect(stats.damage).toBe(24);
    expect(stats.projectilesPerShot).toBe(1);
    expect(stats.pierce).toBe(1);
    expect(stats.lightRadius).toBe(250);
  });

  it('calculateCombatStats_EscopetaConMejoras_EscalaCargadorDanoVelocidadYProyectiles', () => {
    // Arrange & Act
    const stats = calculateCombatStats(
      'shotgun',
      {
        double_shot: 2,
        quick_reload: 2,
        pierce: 2,
        vitality: 1,
        swiftness: 2,
        ricochet: 1
      },
      4
    );

    // Assert
    expect(stats.maxHearts).toBe(5);
    expect(stats.projectilesPerShot).toBe(7);
    expect(stats.magazineSize).toBe(5);
    expect(stats.reloadTime).toBeLessThan(1.35);
    expect(stats.pierce).toBe(3);
    expect(stats.bounces).toBe(1);
    expect(stats.lightRadius).toBeGreaterThan(250);
  });
});
