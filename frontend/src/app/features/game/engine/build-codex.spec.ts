import {
  buildBranchTrees,
  buildOwnedBossTomesList,
  buildOwnedUpgradesList,
  buildSynergyGuide
} from './build-codex';

describe('build-codex', () => {
  it('buildBranchTrees_SinMejoras_RetornaDiezRamasConT1DisponibleYT2T3Bloqueados', () => {
    // Arrange & Act
    const trees = buildBranchTrees({});

    // Assert
    expect(trees.length).toBe(13);
    for (const tree of trees) {
      expect(tree.ownedCount).toBe(0);
      expect(tree.totalCount).toBe(4);
      expect(tree.t1.status).toBe('available');
      expect(tree.t2.length).toBe(2);
      expect(tree.t2.every((n) => n.status === 'locked')).toBe(true);
      expect(tree.t3.status).toBe('locked');
    }
  });

  it('buildBranchTrees_ConT1YT2Obtenidos_DesbloqueaT3YActualizaContadores', () => {
    // Arrange & Act
    const trees = buildBranchTrees({ heavy_caliber: 1, splinter: 1 });
    const ballistics = trees.find((t) => t.branch === 'ballistics')!;

    // Assert
    expect(ballistics.ownedCount).toBe(2);
    expect(ballistics.t1.status).toBe('owned');
    expect(ballistics.t2.find((n) => n.id === 'splinter')?.status).toBe('owned');
    expect(ballistics.t2.find((n) => n.id === 'lethal_pierce')?.status).toBe('available');
    expect(ballistics.t3.status).toBe('available');
    expect(ballistics.t2.find((n) => n.id === 'splinter')?.synergyNames).toContain(
      'Lluvia de Astillas'
    );
  });

  it('buildOwnedUpgradesList_ConMejorasActivas_RetornaDetalleCompletoOrdenado', () => {
    // Arrange & Act
    const list = buildOwnedUpgradesList({
      quick_hands: 1,
      chain_lightning: 1,
      energized: 1
    });

    // Assert
    expect(list.length).toBe(3);
    expect(list.every((item) => item.description.length > 0)).toBe(true);
    expect(list.find((item) => item.id === 'energized')?.tierLabel).toBe('T2');
  });

  it('buildSynergyGuide_ConSinergiaActivaYUnaParcial_OrdenaActivasLuegoParcialesYDetalleDeIngredientes', () => {
    // Arrange & Act
    const guide = buildSynergyGuide(
      { quick_hands: 1, chain_lightning: 1, energized: 1, heavy_caliber: 1, splinter: 1 },
      ['reload_storm']
    );

    // Assert
    expect(guide.length).toBe(18);
    expect(guide[0].id).toBe('reload_storm');
    expect(guide[0].status).toBe('active');
    expect(guide[0].progressLabel).toBe('ACTIVA');

    const partial = guide.find((s) => s.id === 'splinter_rain')!;
    expect(partial.status).toBe('partial');
    expect(partial.progressLabel).toBe('1/2');
    expect(partial.requirements.find((r) => r.id === 'splinter')?.owned).toBe(true);
    expect(partial.requirements.find((r) => r.id === 'ricochet')?.owned).toBe(false);
  });

  it('buildOwnedBossTomesList_ConTomosYPactos_RetornaDetalleConVentajasYCastigos', () => {
    // Arrange & Act
    const tomes = buildOwnedBossTomesList(['strategist_tome', 'pact_of_glass']);

    // Assert
    expect(tomes.length).toBe(2);
    expect(tomes[0].category).toBe('tactical');
    expect(tomes[0].downside).toBeUndefined();
    expect(tomes[1].category).toBe('pact');
    expect(tomes[1].downside).toContain('1 corazón');
  });
});
