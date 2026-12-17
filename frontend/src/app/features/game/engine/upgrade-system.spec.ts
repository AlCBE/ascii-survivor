import { GameMother } from '../game.mother';
import { ALL_UPGRADE_IDS, UPGRADE_CATALOG } from './catalog';
import {
  applyUpgradeOption,
  generateUpgradeOptions,
  resolveTomeChestReward
} from './upgrade-system';

describe('upgrade-system', () => {
  it('generateUpgradeOptions_MejorasDisponibles_RetornaTresOpcionesConPistaSinergia', () => {
    // Arrange
    const player = GameMother.crearPlayer({ upgrades: { lightning: 1 } });

    // Act
    const options = generateUpgradeOptions(player, GameMother.crearRng([0.0, 0.5, 0.9]), 10);
    const quickReload = options.find((o) => o.upgradeId === 'quick_reload');

    // Assert
    expect(options.length).toBe(10);
    expect(quickReload?.synergyHint).toContain('Tormenta de Recarga');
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
    const player = GameMother.crearPlayer({ upgrades: { lightning: 1 } });

    // Act
    const synergy = applyUpgradeOption(player, {
      id: 'upgrade:quick_reload',
      kind: 'upgrade',
      upgradeId: 'quick_reload',
      title: 'Recarga Relámpago',
      tag: 'REC-',
      levelLabel: 'NUEVA',
      description: '',
      accent: 'cream'
    });

    // Assert
    expect(synergy).toBe('reload_storm');
    expect(player.synergies).toContain('reload_storm');
  });

  it('applyUpgradeOption_VitalityHealYGold_ModificanCorazonesYAlmas', () => {
    // Arrange
    const player = GameMother.crearPlayer({ hearts: 2, maxHearts: 4, gold: 10 });

    // Act
    applyUpgradeOption(player, {
      id: 'upgrade:vitality',
      kind: 'upgrade',
      upgradeId: 'vitality',
      title: 'Corazón Oscuro',
      tag: '+♥',
      levelLabel: 'NUEVA',
      description: '',
      accent: 'crimson'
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
    expect(player.maxHearts).toBe(5);
    expect(player.hearts).toBe(4);
    expect(player.gold).toBe(60);
  });

  it('resolveTomeChestReward_TomoDeJefe_DesbloqueaSinergiaOMejoraOAlmas', () => {
    // Arrange
    const playerWithPendingSynergy = GameMother.crearPlayer({
      upgrades: { blast: 4, double_shot: 4, lightning: 4, quick_reload: 4, pierce: 4, ghost_summon: 4, vitality: 3, swiftness: 4, ricochet: 3 },
      synergies: ['reload_storm', 'phantom_barrage']
    });

    // Act: solo queda 'frost' -> desbloquea frost_shatter
    const synergyReward = resolveTomeChestReward(playerWithPendingSynergy, GameMother.crearRng([0.0]));

    // Assert
    expect(synergyReward.title).toContain('SINERGIA');
    expect(playerWithPendingSynergy.synergies).toContain('frost_shatter');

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
});
