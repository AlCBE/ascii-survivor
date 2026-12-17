import { GameMother } from '../game.mother';
import { ALL_WEAPON_IDS } from './catalog';
import { GameEngine } from './game-engine';

describe('GameEngine (Till Dawn)', () => {
  it('step_DisparoConMouseYRecarga_ConsumeMunicionYRecargaAutomaticamente', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');

    // Act: dispara las 2 flechas de la ballesta
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 20; i++) {
      engine.step(0.05, GameMother.crearInput({ firing: true, aimAngle: 0 }));
      if (engine.getState().player.isReloading) break;
    }

    // Assert: entra en recarga
    expect(engine.getState().player.isReloading).toBe(true);
    expect(engine.getState().bullets.length).toBeGreaterThan(0);

    // Act: esperar fin de recarga
    for (let i = 0; i < 30; i++) {
      engine.step(0.05, GameMother.crearInput());
      if (!engine.getState().player.isReloading) break;
    }

    // Assert: recarga completada
    expect(engine.getState().player.isReloading).toBe(false);
    expect(engine.getState().player.ammo).toBe(2);
  });

  it('step_TodasLasArmasPrincipales_DisparanCorrectamenteAlPresionarClick', () => {
    // Arrange & Act & Assert
    for (const weaponId of ALL_WEAPON_IDS) {
      const engine = new GameEngine({}, GameMother.crearRng([0.5]), weaponId);
      const sounds = engine.step(0.02, GameMother.crearInput({ firing: true }));
      expect(sounds).toContain('shoot');
      expect(engine.getState().bullets.length).toBeGreaterThan(0);
    }
  });

  it('step_DispararImpactaEnemigoConReboteExplosionYRayo_GeneraXpYLevelUp', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      player: { upgrades: Record<string, number>; synergies: string[]; shotsFired: number };
      enemies: unknown[];
    };
    mutable.player.upgrades = { ricochet: 1, blast: 2, frost: 1, lightning: 2, ghost_summon: 1 };
    mutable.player.synergies = ['frost_shatter', 'reload_storm', 'phantom_barrage'];
    mutable.player.shotsFired = 2;
    mutable.enemies.push(
      GameMother.crearEnemy({ id: 500, x: 45, y: 0, hp: 10, xpValue: 20 }),
      GameMother.crearEnemy({ id: 501, x: 95, y: 15, hp: 20, xpValue: 20 })
    );

    // Act: disparar y avanzar frames para recoger XP
    for (let i = 0; i < 35; i++) {
      engine.step(0.04, GameMother.crearInput({ firing: i === 0, aimAngle: 0 }));
      if (engine.getState().phase === 'level_up') break;
    }

    // Assert
    expect(engine.getState().player.kills).toBeGreaterThanOrEqual(1);
    expect(engine.getState().phase).toBe('level_up');

    const chosen = engine.getState().pendingUpgrades[0].id;
    expect(engine.chooseUpgrade(chosen)).toBe(true);
    expect(engine.getState().phase).toBe('playing');
  });

  it('step_JefeDerrotado_SueltaTomoYAbreModalChest', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.2]), 'crossbow');
    const mutable = engine.getState() as { enemies: unknown[] };
    mutable.enemies.push(GameMother.crearEnemy({ id: 700, x: 25, y: 0, hp: 10, isBoss: true, kind: 'boss' }));

    // Act
    for (let i = 0; i < 15; i++) {
      engine.step(0.03, GameMother.crearInput({ firing: i === 0, aimAngle: 0 }));
      if (engine.getState().phase === 'chest') break;
    }

    // Assert
    expect(engine.getState().phase).toBe('chest');
    expect(engine.getState().lastChestReward).not.toBeNull();
    engine.closeChestModal();
    expect(engine.getState().phase).toBe('playing');
  });

  it('step_DanoConUltimoCorazon_ActivaGameOver', () => {
    // Arrange
    const engine = new GameEngine({ startingHearts: 1 }, GameMother.crearRng([0.5]));
    const mutable = engine.getState() as { enemies: unknown[] };
    mutable.enemies.push(GameMother.crearEnemy({ x: 0, y: 0, hp: 999 }));

    // Act
    const sounds = engine.step(0.03, GameMother.crearInput());

    // Assert
    expect(engine.getState().player.hearts).toBe(0);
    expect(engine.getState().phase).toBe('game_over');
    expect(sounds).toContain('game_over');
  });

  it('step_CuentaRegresivaLlegaACero_ActivaVictoria', () => {
    // Arrange
    const engine = new GameEngine({ stageDurationSeconds: 0.05 }, GameMother.crearRng([0.5]));

    // Act
    const sounds = engine.step(0.05, GameMother.crearInput());

    // Assert
    expect(engine.getState().phase).toBe('victory');
    expect(sounds).toContain('victory');
  });

  it('step_ModoTactilConAnalogicoYAutoAim_MueveYApuntaAlEnemigoMasCercano', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as { enemies: unknown[] };
    mutable.enemies.push(GameMother.crearEnemy({ id: 888, x: 0, y: 120, hp: 50 }));

    // Act
    engine.step(
      0.04,
      GameMother.crearInput({ analogX: 0.8, analogY: 0, autoAim: true, firing: true })
    );
    const { player } = engine.getState();

    // Assert: se movió hacia +X y auto-apuntó hacia +Y (PI / 2)
    expect(player.x).toBeGreaterThan(0);
    expect(player.aimAngle).toBeCloseTo(Math.PI / 2, 1);
  });
});
