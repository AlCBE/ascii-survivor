import { calculateCombatStats } from './stats-calculator';

describe('stats-calculator', () => {
  it('calculateCombatStats_RevolverSinMejoras_RetornaValoresBase', () => {
    // Arrange & Act
    const stats = calculateCombatStats('revolver', {}, 4);

    // Assert
    expect(stats.maxHearts).toBe(4);
    expect(stats.magazineSize).toBe(6);
    expect(stats.damage).toBe(24);
    expect(stats.totalShotDamage).toBe(24);
    expect(stats.projectilesPerShot).toBe(1);
    expect(stats.pierce).toBe(1);
    expect(stats.lightRadius).toBe(250);
  });

  it('calculateCombatStats_EscopetaConRamasYSinergias_EscalaAditivoYRespetaTopes', () => {
    // Arrange & Act
    const stats = calculateCombatStats(
      'shotgun',
      {
        heavy_caliber: 1,
        double_shot: 1,
        quick_hands: 1,
        extended_mag: 1,
        lethal_pierce: 1,
        dark_heart: 1,
        swift_steps: 1,
        ricochet: 1,
        run_and_gun: 1
      },
      4,
      {
        freshClipActive: true,
        isMoving: true,
        synergies: ['mini_clip']
      }
    );

    // Assert
    expect(stats.maxHearts).toBe(6);
    expect(stats.projectilesPerShot).toBe(7); // 5 base + 2 por double_shot en escopeta
    expect(stats.magazineSize).toBe(2); // floor(round(3*1.4) / 2) por mini_clip
    expect(stats.reloadTime).toBeLessThan(1.35);
    expect(stats.reloadTime).toBeGreaterThanOrEqual(0.28);
    expect(stats.pierce).toBe(3);
    expect(stats.bounces).toBe(2);
    expect(stats.firingMoveFactor).toBe(1);
    expect(stats.lightRadius).toBeGreaterThan(250);
  });
});
