import { GameMother } from '../game.mother';
import {
  ALL_BOSS_TOME_IDS,
  BOSS_TOME_CATALOG,
  applyBossTomeOption,
  generateBossChestOptions
} from './boss-tome-system';

describe('boss-tome-system', () => {
  it('generateBossChestOptions_OfreceTresRecompensasDistintasYGarantizaPactoEnPrimerosDosJefes', () => {
    // Arrange: primer cofre con rng alto (0.95) no saca Pacto -> segundo cofre DEBE garantizar Pacto
    const player = GameMother.crearPlayer();

    // Act 1: cofre #1 sin pacto
    const chest1 = generateBossChestOptions(player, GameMother.crearRng([0.1, 0.2, 0.95, 0.3]));
    expect(chest1.length).toBe(3);
    expect(new Set(chest1.map((c) => c.tomeId)).size).toBe(3);
    expect(chest1.some((c) => c.category === 'direct')).toBe(true);
    expect(chest1.some((c) => c.category === 'tactical')).toBe(true);
    expect(chest1.some((c) => c.category === 'pact')).toBe(false);

    // Aplicar 1ra opción para marcar bossChestsOpened = 1
    applyBossTomeOption(player, chest1[0], GameMother.crearRng([0.2]));

    // Act 2: cofre #2 incluso con rng alto (0.99) garantiza 1 Pacto Maldito y no repite el ya obtenido
    const chest2 = generateBossChestOptions(player, GameMother.crearRng([0.2, 0.4, 0.99]));

    // Assert
    expect(chest2.length).toBe(3);
    expect(chest2.some((c) => c.category === 'pact')).toBe(true);
    expect(chest2.every((c) => c.tomeId !== chest1[0].tomeId)).toBe(true);
  });

  it('applyBossTomeOption_TomosTacticosDirectosYPactoCristal_ActualizanEstadoCorrectamente', () => {
    // Arrange
    const player = GameMother.crearPlayer({
      hearts: 2,
      maxHearts: 4,
      rerollsLeft: 2,
      upgrades: { quick_hands: 1, chain_lightning: 1 }
    });
    const toOption = (tomeId: keyof typeof BOSS_TOME_CATALOG) => ({
      id: `tome:${tomeId}`,
      tomeId,
      category: BOSS_TOME_CATALOG[tomeId].category,
      categoryLabel: BOSS_TOME_CATALOG[tomeId].categoryLabel,
      title: BOSS_TOME_CATALOG[tomeId].name,
      tag: BOSS_TOME_CATALOG[tomeId].tag,
      upside: BOSS_TOME_CATALOG[tomeId].upside,
      downside: BOSS_TOME_CATALOG[tomeId].downside,
      description: BOSS_TOME_CATALOG[tomeId].description,
      accent: BOSS_TOME_CATALOG[tomeId].accent,
      goldBonus: 50
    });

    // Act 1: Bastión Vivo (+1 máx, cura +2)
    applyBossTomeOption(player, toOption('living_bastion'), GameMother.crearRng([0.5]));
    expect(player.maxHearts).toBe(5);
    expect(player.hearts).toBe(4);

    // Act 2: Estratega (+4 rerolls)
    applyBossTomeOption(player, toOption('strategist_tome'), GameMother.crearRng([0.5]));
    expect(player.rerollsLeft).toBe(6);

    // Act 3: Imán Abisal solicita magnetizar todas las gemas
    const magRes = applyBossTomeOption(player, toOption('abyssal_magnet'), GameMother.crearRng([0.5]));
    expect(magRes.magnetizeAllGems).toBe(true);

    // Act 4: Convergencia desbloquea Tormenta de Recarga (falta energized)
    const convRes = applyBossTomeOption(
      player,
      toOption('synergy_convergence'),
      GameMother.crearRng([0.0])
    );
    expect(convRes.unlockedSynergy).toBe('reload_storm');

    // Act 5: Pacto de Cristal fija vida máxima en 1 ♥ y recorta corazones actuales a 1 ♥
    applyBossTomeOption(player, toOption('pact_of_glass'), GameMother.crearRng([0.5]));
    expect(player.maxHearts).toBe(1);
    expect(player.hearts).toBe(1);
    expect(player.bossTomes.length).toBe(5);
    expect(player.gold).toBe(250);
  });

  it('generateBossChestOptions_CuandoPoseeLosCatorceTomos_RetornaRespaldoSinVaciarModal', () => {
    // Arrange
    const player = GameMother.crearPlayer({ bossTomes: [...ALL_BOSS_TOME_IDS] });

    // Act
    const options = generateBossChestOptions(player, GameMother.crearRng([0.3]));

    // Assert
    expect(options.length).toBe(3);
  });
});
