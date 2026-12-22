import { GameMother } from '../game.mother';
import { ALL_UPGRADE_IDS, UPGRADE_CATALOG } from './catalog';
import {
  ORGANIC_WEIGHTS,
  applyUpgradeOption,
  calculateOrganicUpgradeWeight,
  generateUpgradeOptions,
  isUpgradeEligible,
  resolveTomeChestReward
} from './upgrade-system';

describe('upgrade-system', () => {
  it('isUpgradeEligible_RespetaPrerequisitosDeArbolT1T2T3', () => {
    // Arrange
    const freshPlayer = GameMother.crearPlayer();
    const withT1 = GameMother.crearPlayer({ upgrades: { heavy_caliber: 1 } });
    const withT2 = GameMother.crearPlayer({ upgrades: { heavy_caliber: 1, splinter: 1 } });

    // Act & Assert
    expect(isUpgradeEligible(freshPlayer, 'heavy_caliber')).toBe(true);
    expect(isUpgradeEligible(freshPlayer, 'splinter')).toBe(false);
    expect(isUpgradeEligible(freshPlayer, 'reaper_rounds')).toBe(false);

    expect(isUpgradeEligible(withT1, 'splinter')).toBe(true);
    expect(isUpgradeEligible(withT1, 'reaper_rounds')).toBe(false);

    expect(isUpgradeEligible(withT2, 'reaper_rounds')).toBe(true);
  });

  it('generateUpgradeOptions_ConRamaActiva_PriorizaAlMenosUnaCartaDeRamaOSinergia', () => {
    // Arrange: tiene quick_hands (T1 Recarga) y chain_lightning (T1 Rayo) -> energized desbloquea Tormenta de Recarga
    const player = GameMother.crearPlayer({
      upgrades: { quick_hands: 1, chain_lightning: 1 }
    });

    // Act
    const options = generateUpgradeOptions(player, GameMother.crearRng([0.0, 0.5, 0.9]), 12);
    const energized = options.find((o) => o.upgradeId === 'energized');

    // Assert
    expect(energized?.synergyHint).toContain('Tormenta de Recarga');
    expect(energized?.tierLabel).toBe('T2');
  });

  it('generateUpgradeOptions_TodasAlMaximo_OfreceCuraYAlmas', () => {
    // Arrange
    const maxed: Record<string, number> = {};
    for (const id of ALL_UPGRADE_IDS) {
      maxed[id] = UPGRADE_CATALOG[id].maxLevel;
    }
    const player = GameMother.crearPlayer({ upgrades: maxed });

    // Act
    const options = generateUpgradeOptions(player, GameMother.crearRng());

    // Assert
    expect(options.map((o) => o.kind)).toEqual(['heal', 'gold']);
  });

  it('applyUpgradeOption_CombinacionDeRamas_DesbloqueaSinergiaAutomaticamente', () => {
    // Arrange
    const player = GameMother.crearPlayer({
      upgrades: { quick_hands: 1, chain_lightning: 1 }
    });

    // Act
    const synergy = applyUpgradeOption(player, {
      id: 'upgrade:energized',
      kind: 'upgrade',
      upgradeId: 'energized',
      title: 'Energizado',
      tag: 'ENER',
      levelLabel: 'T2 · RAYO',
      description: '',
      accent: 'cream'
    });

    // Assert
    expect(synergy).toBe('reload_storm');
    expect(player.synergies).toContain('reload_storm');
  });

  it('applyUpgradeOption_DarkHeartHolyShieldHealYGold_ActualizanEstado', () => {
    // Arrange
    const player = GameMother.crearPlayer({ hearts: 2, maxHearts: 4, gold: 10 });

    // Act
    applyUpgradeOption(player, {
      id: 'upgrade:dark_heart',
      kind: 'upgrade',
      upgradeId: 'dark_heart',
      title: 'Corazón Oscuro',
      tag: '+2♥',
      levelLabel: 'T2',
      description: '',
      accent: 'crimson'
    });
    applyUpgradeOption(player, {
      id: 'upgrade:holy_shield',
      kind: 'upgrade',
      upgradeId: 'holy_shield',
      title: 'Escudo Sagrado',
      tag: 'ESCU',
      levelLabel: 'T2',
      description: '',
      accent: 'cream'
    });
    applyUpgradeOption(player, {
      id: 'heal:heart',
      kind: 'heal',
      title: 'Curar',
      tag: '+♥',
      levelLabel: 'CURAR',
      description: '',
      accent: 'crimson'
    });
    applyUpgradeOption(player, {
      id: 'gold:souls',
      kind: 'gold',
      title: 'Almas',
      tag: '+ALMAS',
      levelLabel: '+50',
      description: '',
      accent: 'cream'
    });

    // Assert
    expect(player.maxHearts).toBe(6);
    expect(player.hearts).toBe(4);
    expect(player.holyShieldReady).toBe(true);
    expect(player.gold).toBe(60);
  });

  it('resolveTomeChestReward_TomoDeJefe_DesbloqueaSinergiaPendienteOTomoAncestral', () => {
    // Arrange: falta solo energized para reload_storm
    const playerWithPendingSynergy = GameMother.crearPlayer({
      upgrades: { quick_hands: 1, chain_lightning: 1 }
    });

    // Act
    const synergyReward = resolveTomeChestReward(playerWithPendingSynergy, GameMother.crearRng([0.0]));

    // Assert
    expect(synergyReward.title).toContain('SINERGIA');
    expect(playerWithPendingSynergy.synergies).toContain('reload_storm');

    // Arrange 2: todo al máximo
    const maxed: Record<string, number> = {};
    for (const id of ALL_UPGRADE_IDS) maxed[id] = UPGRADE_CATALOG[id].maxLevel;
    const maxedPlayer = GameMother.crearPlayer({ hearts: 2, maxHearts: 4, upgrades: maxed });

    // Act 2
    const ancestral = resolveTomeChestReward(maxedPlayer, GameMother.crearRng([0.0]));

    // Assert 2
    expect(ancestral.title).toBe('TOMO ANCESTRAL');
    expect(maxedPlayer.hearts).toBe(3);
  });

  it('calculateOrganicUpgradeWeight_RamaActivaSinergiaYEstilo_InclinaProbabilidadSinGarantizar100', () => {
    // Arrange: jugador con 2 cartas de estadísticas (frenzy_trigger + quick_hands)
    const player = GameMother.crearPlayer({
      upgrades: { frenzy_trigger: 1, quick_hands: 1 }
    });
    const activeBranches = new Set<'overdrive' | 'reload'>(['overdrive', 'reload']);

    // Act: comparar pesos de rama fría elemental vs continuación T2 vs carta que cierra Sinergia (short_salvo -> Tambor Relámpago)
    const coldElementalWeight = calculateOrganicUpgradeWeight(
      player,
      'crimson_flame',
      activeBranches,
      'weapon'
    );
    const activeBranchT2Weight = calculateOrganicUpgradeWeight(
      player,
      'chaos_ricochet',
      activeBranches,
      'weapon'
    );
    const synergyActiveWeight = calculateOrganicUpgradeWeight(
      player,
      'short_salvo',
      activeBranches,
      'weapon'
    );

    // Simular 200 sorteos deterministas: short_salvo/chaos_ricochet salen mucho más que crimson_flame, pero crimson_flame aún sale
    let seed = 42;
    const rng = {
      next: () => {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 0xffffffff;
      }
    };
    let shortSalvoCount = 0;
    let flameCount = 0;
    for (let i = 0; i < 200; i++) {
      const opts = generateUpgradeOptions(player, rng, 3);
      if (opts.some((o) => o.upgradeId === 'short_salvo')) shortSalvoCount += 1;
      if (opts.some((o) => o.upgradeId === 'crimson_flame')) flameCount += 1;
    }

    // Assert
    expect(coldElementalWeight).toBe(ORGANIC_WEIGHTS.NEW_BRANCH_BASE);
    expect(activeBranchT2Weight).toBeCloseTo(
      ORGANIC_WEIGHTS.ACTIVE_BRANCH_CONTINUATION * ORGANIC_WEIGHTS.DOMINANT_PLAYSTYLE_MULTIPLIER,
      2
    );
    expect(synergyActiveWeight).toBeCloseTo(
      ORGANIC_WEIGHTS.SYNERGY_IN_ACTIVE_BRANCH * ORGANIC_WEIGHTS.DOMINANT_PLAYSTYLE_MULTIPLIER,
      2
    );
    expect(shortSalvoCount).toBeGreaterThan(flameCount * 2);
    expect(shortSalvoCount).toBeLessThan(200);
    expect(flameCount).toBeGreaterThan(0);
  });
});
