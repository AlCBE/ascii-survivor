import { GameMother } from '../game.mother';
import { DAWN_PALETTE, GameSoundEvent, GameState } from '../models/game.models';
import { BALANCE_LIMITS } from './combat-balance';
import { applyEclipseBulletEffects } from './eclipse-hero-system';
import {
  relocateFarEnemy,
  resolvePredatorEchoMultiplier,
  updateHazardZones
} from './enemy-ai-system';
import { GameEngine } from './game-engine';
import { updateMageElementalCycle } from './mage-elemental-system';

describe('engine systems (eclipse, mage elemental y enemy AI)', () => {
  it('applyEclipseBulletEffects_MarcaAngelSobreDemonio_DetonaExplosionYConsumeMarcaDemonio', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.1]), 'revolver', 'eclipse');
    const state = engine.getState() as GameState;
    state.player.eclipseIntroTimer = 0;
    state.player.eclipseForm = 'angel';
    state.player.eclipseSwapWindowTimer = 1.5;
    state.player.eclipseSwapRewardClaimed = false;
    state.player.eclipseVow = 0;
    state.player.eclipseCrossProcCooldown = 0;

    const target = GameMother.crearEnemy({
      id: 101,
      x: 80,
      y: 0,
      hp: 300,
      maxHp: 300,
      demonMarkTimer: 2.0
    });
    state.enemies.push(target);

    const explosions: { radius: number; color: string; damage: number }[] = [];
    const sounds: GameSoundEvent[] = [];

    // Act
    applyEclipseBulletEffects(
      state,
      target,
      'angel',
      20,
      engine.getCombatStats(),
      sounds,
      (_origin, radius, damage, color) => {
        explosions.push({ radius, color, damage });
      }
    );

    // Assert
    expect(target.demonMarkTimer).toBe(0);
    expect(target.angelMarkTimer).toBe(BALANCE_LIMITS.ECLIPSE_ANGEL_MARK_DURATION);
    expect(target.hp).toBeLessThan(300);
    expect(state.player.eclipseSwapRewardClaimed).toBe(true);
    expect(state.player.eclipseVow).toBe(
      BALANCE_LIMITS.ECLIPSE_VOW_SWAP_HIT + BALANCE_LIMITS.ECLIPSE_VOW_CROSS_MARK
    );
    expect(explosions.length).toBe(1);
    expect(explosions[0].color).toBe(DAWN_PALETTE.cream);
  });

  it('applyEclipseBulletEffects_MarcaDemonio_SalpicaVecinosYDetonaSiExisteMarcaAngel', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.8]), 'revolver', 'eclipse');
    const state = engine.getState() as GameState;
    state.player.eclipseIntroTimer = 0;
    state.player.eclipseForm = 'demon';
    state.player.eclipseCrossProcCooldown = 0;

    const primary = GameMother.crearEnemy({
      id: 201,
      x: 100,
      y: 0,
      hp: 300,
      maxHp: 300,
      angelMarkTimer: 2.0
    });
    const neighbor = GameMother.crearEnemy({
      id: 202,
      x: 100 + Math.floor(BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_RADIUS * 0.5),
      y: 0,
      hp: 200,
      maxHp: 200
    });
    const farEnemy = GameMother.crearEnemy({
      id: 203,
      x: 100 + BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_RADIUS + 80,
      y: 0,
      hp: 200,
      maxHp: 200
    });
    state.enemies.push(primary, neighbor, farEnemy);

    const explosions: { color: string }[] = [];

    // Act
    applyEclipseBulletEffects(
      state,
      primary,
      'demon',
      40,
      engine.getCombatStats(),
      [],
      (_origin, _radius, _damage, color) => {
        explosions.push({ color });
      }
    );

    // Assert
    expect(primary.angelMarkTimer).toBe(0);
    expect(primary.demonMarkTimer).toBe(BALANCE_LIMITS.ECLIPSE_DEMON_MARK_DURATION);
    expect(primary.burnTimer).toBeGreaterThanOrEqual(1.8);
    expect(neighbor.hp).toBeLessThan(200);
    expect(farEnemy.hp).toBe(200);
    expect(explosions.length).toBe(1);
    expect(explosions[0].color).toBe(DAWN_PALETTE.crimson);
  });

  it('updateMageElementalCycle_EscarchaYRaices_CreaZonasAplicaChillYRespetaFallbackDisperso', () => {
    // Arrange: escenario Escarcha con 1 enemigo (fuerza relleno disperso hasta 3 zonas) y tope MAX_FROST_ZONES
    const engine = new GameEngine({}, GameMother.crearRng([0.35]), 'revolver', 'mage');
    const state = engine.getState() as GameState;
    const stats = engine.getCombatStats();
    const target = GameMother.crearEnemy({ id: 301, x: 90, y: 0, hp: 200, maxHp: 200 });
    state.enemies.push(target);
    for (let i = 0; i < BALANCE_LIMITS.MAX_FROST_ZONES; i++) {
      state.frostZones.push({ x: -200 - i * 20, y: 0, radius: 40, life: 1, maxLife: 1 });
    }
    state.player.pendingMageElement = 'frost';
    state.player.mageElementTimer = 0.01;
    const chilledIds: number[] = [];
    const frostSounds: GameSoundEvent[] = [];

    // Act 1: castear Escarcha
    updateMageElementalCycle(state, GameMother.crearRng([0.35]), 0.02, stats, frostSounds, {
      applyChill: (e) => {
        chilledIds.push(e.id);
      },
      triggerExplosion: () => undefined
    });

    // Assert 1: respetó tope MAX_FROST_ZONES, aplicó daño y chill al enemigo y emitió 'blast'
    expect(state.frostZones.length).toBe(BALANCE_LIMITS.MAX_FROST_ZONES);
    expect(chilledIds).toContain(target.id);
    expect(target.hp).toBeLessThan(200);
    expect(state.player.lastMageElement).toBe('frost');
    expect(frostSounds).toContain('blast');

    // Act 2: castear Raíces respetando tope MAX_ROOT_ZONES
    for (let i = 0; i < BALANCE_LIMITS.MAX_ROOT_ZONES; i++) {
      state.rootZones.push({ x: -300 - i * 20, y: 0, radius: 40, life: 1, maxLife: 1 });
    }
    state.player.pendingMageElement = 'nature';
    state.player.mageElementTimer = 0.01;
    const natureSounds: GameSoundEvent[] = [];

    updateMageElementalCycle(state, GameMother.crearRng([0.5]), 0.02, stats, natureSounds, {
      applyChill: () => undefined,
      triggerExplosion: () => undefined
    });

    // Assert 2: creó zonas de raíces respetando tope y emitió 'blast'
    expect(state.rootZones.length).toBe(BALANCE_LIMITS.MAX_ROOT_ZONES);
    expect(state.player.lastMageElement).toBe('nature');
    expect(natureSounds).toContain('blast');
  });

  it('updateMageElementalCycle_SinPendienteYEnVentanaTelegrafiada_EligeSiguienteElemento', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.9]), 'revolver', 'mage');
    const state = engine.getState() as GameState;
    state.player.lastMageElement = 'fire';
    state.player.pendingMageElement = null;
    state.player.mageElementTimer = BALANCE_LIMITS.MAGE_ELEMENT_TELEGRAPH_SECONDS - 0.01;

    // Act
    updateMageElementalCycle(
      state,
      GameMother.crearRng([0.9]),
      0.01,
      engine.getCombatStats(),
      [],
      { applyChill: () => undefined, triggerExplosion: () => undefined }
    );

    // Assert: nunca repite el último elemento casteado
    expect(state.player.pendingMageElement).not.toBeNull();
    expect(state.player.pendingMageElement).not.toBe('fire');
  });

  it('updateHazardZones_TelegraphExpirado_EsquivaConIframesODanaSinIframes', () => {
    // Arrange: 1 zona activa con telegraph casi en 0, 1 futura que sigue viva
    const engine = new GameEngine({}, GameMother.crearRng([0.1]), 'revolver', 'mage');
    const state = engine.getState() as GameState;
    state.hazardZones.push(
      { x: 0, y: 0, radius: 50, telegraphTimer: 0.01, maxTelegraph: 0.8, kind: 'leap' },
      { x: 120, y: 0, radius: 40, telegraphTimer: 0.6, maxTelegraph: 0.8, kind: 'curse' }
    );
    state.player.dashIframesTimer = 0.2;
    let dodges = 0;
    let hits = 0;

    // Act 1: detona con iframes activos -> esquiva perfecta
    updateHazardZones(
      state,
      0.05,
      [],
      () => {
        dodges += 1;
      },
      () => {
        hits += 1;
      }
    );

    // Assert 1
    expect(dodges).toBe(1);
    expect(hits).toBe(0);
    expect(state.hazardZones.length).toBe(1);
    expect(state.shockwaves.length).toBe(1);

    // Act 2: acercar zona restante y detonar sin iframes -> daño al jugador
    state.player.dashIframesTimer = 0;
    state.hazardZones[0].x = 0;
    state.hazardZones[0].telegraphTimer = 0.01;
    updateHazardZones(
      state,
      0.05,
      [],
      () => {
        dodges += 1;
      },
      () => {
        hits += 1;
      }
    );

    // Assert 2
    expect(dodges).toBe(1);
    expect(hits).toBe(1);
    expect(state.hazardZones.length).toBe(0);
  });

  it('enemyAiHelpers_RelocateYPredatorEcho_ReposicionaLejanoYEscalaContraJefesOEstados', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'mage');
    const state = engine.getState() as GameState;
    state.player.vx = 100;
    state.player.vy = 0;
    const farEnemy = GameMother.crearEnemy({
      id: 401,
      x: -900,
      y: -900,
      telegraphTimer: 0.4,
      shootTelegraphTimer: 0.3
    });
    const boss = GameMother.crearEnemy({ id: 402, isBoss: true });
    const burned = GameMother.crearEnemy({ id: 403, burnTimer: 1.5 });
    const plain = GameMother.crearEnemy({ id: 404 });

    // Act 1: sin predator_echo devuelve 1
    const baseMult = resolvePredatorEchoMultiplier(state, boss);

    // Act 2: con predator_echo y reubicación de enemigo lejano
    state.player.upgrades['predator_echo'] = 1;
    relocateFarEnemy(state, GameMother.crearRng([0.5]), farEnemy);

    // Assert
    expect(baseMult).toBe(1);
    expect(resolvePredatorEchoMultiplier(state, boss)).toBe(1.55);
    expect(resolvePredatorEchoMultiplier(state, burned)).toBe(1.35);
    expect(resolvePredatorEchoMultiplier(state, plain)).toBe(1);
    expect(Math.hypot(farEnemy.x - state.player.x, farEnemy.y - state.player.y)).toBeGreaterThanOrEqual(
      459
    );
    expect(farEnemy.telegraphTimer).toBe(0);
    expect(farEnemy.shootTelegraphTimer).toBe(0);
  });
});
