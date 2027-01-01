import { GameMother } from '../game.mother';
import { ALL_WEAPON_IDS } from './catalog';
import { BALANCE_LIMITS } from './combat-balance';
import { GameEngine } from './game-engine';

describe('GameEngine (Till Dawn)', () => {
  it('step_DisparoConMouseYRecarga_ConsumeMunicionYActivaPasivaBallestaVorticeLunar', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');

    // Act: dispara las 2 flechas de la ballesta
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 20; i++) {
      engine.step(0.05, GameMother.crearInput({ firing: true, aimAngle: 0 }));
      if (engine.getState().player.isReloading) break;
    }

    // Assert: entra en recarga al quedarse sin balas e invoca el 1er Vórtice Lunar táctico (80px, 1.75s)
    expect(engine.getState().player.isReloading).toBe(true);
    expect(engine.getState().player.ammo).toBe(0);
    expect(engine.getState().bullets.length).toBeGreaterThan(0);
    expect(engine.getState().vortices.length).toBe(1);
    expect(engine.getState().vortices[0].radius).toBe(BALANCE_LIMITS.VORTEX_RADIUS);
    expect(engine.getState().vortices[0].maxLife).toBe(BALANCE_LIMITS.VORTEX_DURATION);

    // Act: con recarga/cadencia base el vórtice no sostiene un bucle infinito por sí solo
    for (let i = 0; i < 30; i++) {
      engine.step(0.05, GameMother.crearInput());
      if (!engine.getState().player.isReloading) break;
    }

    expect(engine.getState().player.isReloading).toBe(false);
    expect(engine.getState().player.ammo).toBe(2);

    for (let i = 0; i < 20; i++) {
      engine.step(0.04, GameMother.crearInput({ firing: true, aimAngle: 0.6 }));
      if (engine.getState().player.isReloading) break;
    }

    // Assert: a nivel 1 sin mejoras el 1ro ya expiró al completar el siguiente ciclo (ventana respirable)
    expect(engine.getState().vortices.length).toBe(1);
  });

  it('step_BallestaRecargaManualConBalasRestantes_NoInvocaVorticeLunarYAcumulaMultiplesAlVaciar', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');
    const mut = engine.getState() as {
      player: { upgrades: Record<string, number>; synergies: string[] };
    };
    // Build rápida de recarga/cadencia para vaciar cargadores seguidos
    mut.player.upgrades = { quick_hands: 1, short_salvo: 1, frenzy_trigger: 1 };
    mut.player.synergies = ['mini_clip'];

    // Act 1: con un arma de 2 balas base, probamos primero recarga manual sin vaciar en un motor limpio
    const clean = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');
    clean.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    expect(clean.getState().player.ammo).toBe(1);
    clean.step(0.02, GameMother.crearInput({ reloadRequested: true }));
    for (let i = 0; i < 30; i++) {
      clean.step(0.05, GameMother.crearInput());
      if (!clean.getState().player.isReloading) break;
    }

    // Assert 1: recargar manualmente sin vaciar el cargador NO invoca ningún Agujero Negro
    expect(clean.getState().vortices.length).toBe(0);

    // Act 2: disparar y vaciar repetidamente con la build rápida durante 2.4s (duración 1.75s)
    for (let i = 0; i < 60; i++) {
      engine.step(0.04, GameMother.crearInput({ firing: true, aimAngle: i * 0.1 }));
    }

    // Assert 2: con build de cadencia/recarga siguen coexistiendo múltiples vórtices simultáneos en distintas posiciones
    const vortices = engine.getState().vortices;
    expect(vortices.length).toBeGreaterThanOrEqual(2);
    expect(vortices[0].x).not.toBe(vortices[1].x);
  });

  it('step_VorticeLunar_AplicaTraccionGradualTopeJefeYFatigaGravitatoriaAntiBucle', () => {
    // Arrange 1: tracción gradual (borde 75 px vs núcleo 20 px)
    const gradEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');
    const gradMut = gradEngine.getState() as {
      spawnTimer: number;
      vortices: { x: number; y: number; radius: number; life: number; maxLife: number }[];
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    gradMut.spawnTimer = 999;
    const edgeEnemy = GameMother.crearEnemy({ id: 101, x: 275, y: 0, speed: 0, hp: 500, maxHp: 500 });
    const coreEnemy = GameMother.crearEnemy({ id: 102, x: 220, y: 0, speed: 0, hp: 500, maxHp: 500 });
    gradMut.enemies.push(edgeEnemy, coreEnemy);
    gradMut.vortices.push({ x: 200, y: 0, radius: 80, life: 1.75, maxLife: 1.75 });

    // Act 1
    gradEngine.step(0.05, GameMother.crearInput());

    // Assert 1: pull en borde (~58 px/s -> ~2.9 px) es menor que cerca del centro (~92 px/s -> ~4.6 px)
    const edgePull = 275 - edgeEnemy.x;
    const corePull = 220 - coreEnemy.x;
    expect(edgePull).toBeGreaterThan(2.5);
    expect(edgePull).toBeLessThan(3.3);
    expect(corePull).toBeGreaterThan(edgePull + 1.2);

    // Arrange 2: 3 vórtices apilados sobre común y Jefe (topes duros 115 px/s y 28 px/s)
    const capEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');
    const capMut = capEngine.getState() as {
      spawnTimer: number;
      vortices: { x: number; y: number; radius: number; life: number; maxLife: number }[];
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    capMut.spawnTimer = 999;
    const common = GameMother.crearEnemy({ id: 201, x: -230, y: 0, speed: 0, hp: 500, maxHp: 500 });
    const boss = GameMother.crearEnemy({
      id: 202,
      kind: 'boss',
      isBoss: true,
      x: 170,
      y: 0,
      speed: 74,
      hp: 2000,
      maxHp: 2000,
      dashTimer: 99
    });
    capMut.enemies.push(common, boss);
    for (let i = 0; i < 3; i++) {
      capMut.vortices.push({ x: -200, y: 0, radius: 80, life: 1.75, maxLife: 1.75 });
      capMut.vortices.push({ x: 200, y: 0, radius: 80, life: 1.75, maxLife: 1.75 });
    }

    // Act 2
    const dt = 0.05;
    capEngine.step(dt, GameMother.crearInput());

    // Assert 2: común limitado a 115 px/s y Jefe sigue avanzando hacia (0,0) pese a 3 vórtices detrás (74 - 28 = 46 px/s)
    expect(common.x - -230).toBeCloseTo(BALANCE_LIMITS.VORTEX_MAX_TOTAL_PULL_SPEED * dt, 2);
    expect(boss.x).toBeLessThan(170 - 2.0);
    expect(170 - boss.x).toBeCloseTo((74 - BALANCE_LIMITS.VORTEX_BOSS_MAX_TOTAL_PULL_SPEED) * dt, 1);

    // Arrange 3: Fatiga Gravitatoria (1.5s atrapado -> 1.4s con 70% menos tracción), incluso en núcleo exacto (d <= 4)
    const fatigueEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');
    const fatMut = fatigueEngine.getState() as {
      spawnTimer: number;
      vortices: { x: number; y: number; radius: number; life: number; maxLife: number }[];
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    fatMut.spawnTimer = 999;
    const pinned = GameMother.crearEnemy({ id: 301, x: 202, y: 0, speed: 0, hp: 500, maxHp: 500 });
    const pullable = GameMother.crearEnemy({ id: 302, x: 240, y: 0, speed: 0, hp: 500, maxHp: 500 });
    fatMut.enemies.push(pinned, pullable);
    fatMut.vortices.push({ x: 200, y: 0, radius: 80, life: 5.0, maxLife: 5.0 });

    // Act 3a: 1.0s atrapado + brecha de 0.4s sin vórtice (solo decae 0.2s -> queda 0.8s)
    for (let i = 0; i < 20; i++) {
      fatigueEngine.step(0.05, GameMother.crearInput());
    }
    expect(pinned.vortexExposureTimer).toBeCloseTo(1.0, 2);
    const savedVortices = [...fatMut.vortices];
    fatMut.vortices.length = 0;
    for (let i = 0; i < 8; i++) {
      fatigueEngine.step(0.05, GameMother.crearInput());
    }
    expect(pinned.vortexExposureTimer).toBeCloseTo(0.8, 2);

    // Act 3b: vuelve el vórtice 0.75s -> supera 1.5s y activa resistencia 1.4s
    fatMut.vortices.push(...savedVortices);
    for (let i = 0; i < 15; i++) {
      fatigueEngine.step(0.05, GameMother.crearInput());
    }
    expect(pinned.vortexResistTimer).toBeGreaterThan(1.25);
    expect(pullable.vortexResistTimer).toBeGreaterThan(1.25);

    // Act 3c: comprobar tracción reducida al 30% durante resistencia
    pullable.x = 240;
    fatigueEngine.step(0.05, GameMother.crearInput());
    const expectedNormalPullAtMid =
      (BALANCE_LIMITS.VORTEX_PULL_MIN_SPEED +
        (BALANCE_LIMITS.VORTEX_PULL_SPEED - BALANCE_LIMITS.VORTEX_PULL_MIN_SPEED) * 0.5) *
      0.05;
    expect(240 - pullable.x).toBeCloseTo(
      expectedNormalPullAtMid * BALANCE_LIMITS.VORTEX_RESIST_PULL_FACTOR,
      2
    );

    // Act 3d: sin vórtices, el temporizador de resistencia expira limpiamente
    fatMut.vortices.length = 0;
    for (let i = 0; i < 32; i++) {
      fatigueEngine.step(0.05, GameMother.crearInput());
    }
    expect(pinned.vortexResistTimer).toBe(0);
    expect(pullable.vortexResistTimer).toBe(0);
  });

  it('step_RayoEnCadena_SoloSeActivaPorImpactoDeBalaYRespetaCooldownInterno', () => {
    // Arrange: Revólver con Rayo en Cadena, sin enemigos al principio
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mut = engine.getState() as {
      player: { upgrades: Record<string, number> };
      enemies: unknown[];
    };
    mut.player.upgrades = { chain_lightning: 1 };

    // Act 1: disparar 3 veces al aire sin acertar ningún enemigo
    for (let i = 0; i < 30; i++) {
      engine.step(0.04, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    }

    // Assert 1: cero impactos = cero relámpagos
    expect(engine.getState().player.shotsFired).toBeGreaterThanOrEqual(3);
    expect(engine.getState().player.lightningHitCounter).toBe(0);
    expect(engine.getState().lightningArcs.length).toBe(0);

    // Act 2: colocar 2 enemigos en línea y acertar 3 balas con un Revólver con cargador lleno
    const revHit = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const revMut = revHit.getState() as {
      player: { upgrades: Record<string, number> };
      enemies: unknown[];
    };
    revMut.player.upgrades = { chain_lightning: 1 };
    revMut.enemies.push(
      GameMother.crearEnemy({ id: 401, x: 55, y: 0, hp: 500, maxHp: 500 }),
      GameMother.crearEnemy({ id: 402, x: 130, y: 12, hp: 500, maxHp: 500 })
    );
    for (let i = 0; i < 35; i++) {
      revHit.step(0.04, GameMother.crearInput({ firing: true, aimAngle: 0 }));
      if (revHit.getState().lightningArcs.length > 0) break;
    }

    // Assert 2: al 3er impacto descarga el rayo sobre el enemigo golpeado y salta al vecino con ICD activo
    expect(revHit.getState().lightningArcs.length).toBeGreaterThanOrEqual(2);
    expect(revHit.getState().player.chainLightningCooldown).toBeGreaterThan(0);

    // Act 3: Escopeta + Doble Disparo (7 perdigones) golpeando un objetivo resistente en <0.1s solo dispara 1 cadena por ICD 0.22s
    const shg = new GameEngine({}, GameMother.crearRng([0.5]), 'shotgun');
    const shgMut = shg.getState() as {
      player: { upgrades: Record<string, number> };
      enemies: unknown[];
    };
    shgMut.player.upgrades = { chain_lightning: 1, double_shot: 1 };
    shgMut.enemies.push(
      GameMother.crearEnemy({ id: 501, kind: 'boss', isBoss: true, x: 48, y: 0, radius: 32, hp: 1000, maxHp: 1000 }),
      GameMother.crearEnemy({ id: 502, x: 130, y: 0, hp: 500, maxHp: 500 })
    );
    shg.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 5; i++) {
      shg.step(0.02, GameMother.crearInput());
    }

    // Assert 3: aunque impacten 7 perdigones juntos (<0.12s), ICD 0.22s acota a 1 sola cadena (2 arcos, nunca 4)
    expect(shg.getState().lightningArcs.length).toBe(2);
    expect(shg.getState().player.chainLightningCooldown).toBeGreaterThan(0);
  });

  it('step_EscopetaOndaIncendiaria_EmpujaYQuemaEnBordeVisualYMantieneBrechaMientrasGiraElHuracan', () => {
    // Arrange: avanzar recarga de Escopeta hasta justo antes de completar, y situar enemigo en el borde visual (118 px <= 108 + 14)
    const shg = new GameEngine({}, GameMother.crearRng([0.5]), 'shotgun');
    const mut = shg.getState() as {
      player: { ammo: number; reloadTimer: number };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    mut.player.ammo = 1;
    shg.step(0.02, GameMother.crearInput({ reloadRequested: true }));
    mut.player.reloadTimer = 0.02;
    mut.enemies.push(
      GameMother.crearEnemy({ id: 701, x: 118, y: 0, radius: 14, hp: 300, maxHp: 300, speed: 90 })
    );

    // Act 1: completar recarga para detonar Onda Incendiaria sobre el enemigo del borde visual
    shg.step(0.03, GameMother.crearInput());

    const rimEnemy = shg.getState().enemies.find((e) => e.id === 701);
    expect(rimEnemy).toBeDefined();
    expect(rimEnemy!.burnTimer).toBeGreaterThan(2.5);
    expect(rimEnemy!.x).toBeGreaterThan(165); // empujado +56 px desde 118 px

    // Act 2: un enemigo nuevo entra dentro del huracán mientras sigue activo (life > 0.55)
    mut.enemies.push(
      GameMother.crearEnemy({ id: 702, x: 90, y: 0, radius: 14, hp: 300, maxHp: 300, speed: 90 })
    );
    const xBefore = 90;
    for (let i = 0; i < 10; i++) {
      shg.step(0.05, GameMother.crearInput());
    }

    const intruder = shg.getState().enemies.find((e) => e.id === 702);
    // Assert 2: el huracán activo lo frena/empuja hacia afuera (> 90 px) y lo prende fuego
    expect(intruder).toBeDefined();
    expect(intruder!.x).toBeGreaterThan(xBefore);
    expect(intruder!.burnTimer).toBeGreaterThan(0);
  });

  it('step_PasivasUnicasDeEscopetaRevolverYSmg_SeActivanCorrectamente', () => {
    // 1. Revólver empieza con +2 rerolls extra (4 totales)
    const revEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    expect(revEngine.getState().player.rerollsLeft).toBe(4);

    // 2. Escopeta Ceniza libera onda incendiaria al completar recarga
    const shgEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'shotgun');
    const shgMut = shgEngine.getState() as { enemies: unknown[]; player: { ammo: number } };
    shgMut.enemies.push(GameMother.crearEnemy({ id: 10, x: 60, y: 0, hp: 100 }));
    shgMut.player.ammo = 1;
    shgEngine.step(0.02, GameMother.crearInput({ reloadRequested: true }));
    for (let i = 0; i < 35; i++) {
      shgEngine.step(0.05, GameMother.crearInput());
      if (!shgEngine.getState().player.isReloading) break;
    }
    const burntEnemy = shgEngine.getState().enemies.find((e) => e.id === 10);
    expect(burntEnemy?.burnTimer ?? 0).toBeGreaterThan(0);

    // 3. Subfusiles Tormenta activan Chispa Viva con rng < 0.10 y respetan cooldown
    const smgEngine = new GameEngine({}, GameMother.crearRng([0.05]), 'smg');
    const smgMut = smgEngine.getState() as { enemies: unknown[] };
    smgMut.enemies.push(GameMother.crearEnemy({ id: 20, x: 40, y: 0, hp: 100 }));
    for (let i = 0; i < 5; i++) {
      smgEngine.step(0.02, GameMother.crearInput({ firing: i === 0, aimAngle: 0 }));
    }
    expect(smgEngine.getState().player.sparkCooldown).toBeGreaterThan(0);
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

  it('step_RamasSinergiasYReroll_GeneraXpLevelUpYRerolleaCartas', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.1, 0.4, 0.7]), 'revolver');
    const mutable = engine.getState() as {
      player: { upgrades: Record<string, number>; synergies: string[]; shotsFired: number };
      enemies: unknown[];
    };
    mutable.player.upgrades = {
      heavy_caliber: 1,
      splinter: 1,
      ricochet: 1,
      crimson_flame: 1,
      combustion: 1,
      night_frost: 1,
      frostbite: 1,
      chain_lightning: 1,
      ghost_summon: 1,
      orbital_scythes: 1,
      magic_lens: 1
    };
    mutable.player.synergies = ['frost_fire', 'overload', 'splinter_rain'];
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

    const rerollsBefore = engine.getState().player.rerollsLeft;
    expect(engine.rerollUpgrades()).toBe(true);
    expect(engine.getState().player.rerollsLeft).toBe(rerollsBefore - 1);

    const chosen = engine.getState().pendingUpgrades[0].id;
    expect(engine.chooseUpgrade(chosen)).toBe(true);
    expect(engine.getState().phase).toBe('playing');
  });

  it('step_EscudoSagradoConFortalezaEspectral_RecargaCompletamenteVariasVecesSinTrabarseEn22s', () => {
    // Arrange: Escudo Sagrado + Fortaleza Espectral
    const engine = new GameEngine({ startingHearts: 4 }, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      player: {
        upgrades: Record<string, number>;
        synergies: string[];
        holyShieldReady: boolean;
        holyShieldCooldown: number;
        invulnerableTimer: number;
      };
      enemies: unknown[];
    };
    mutable.player.upgrades = {
      swift_steps: 1,
      holy_shield: 1,
      ghost_summon: 1,
      orbital_scythes: 1
    };
    mutable.player.synergies = ['spectral_fortress'];
    mutable.player.holyShieldReady = true;
    mutable.enemies.push(GameMother.crearEnemy({ id: 600, x: 0, y: 0, hp: 999 }));

    // Act 1: golpe #1 rompe el escudo sin perder corazón
    engine.step(0.02, GameMother.crearInput());
    expect(engine.getState().player.hearts).toBe(4);
    expect(engine.getState().player.holyShieldReady).toBe(false);

    // Act 2: simular que quedan 5s de recarga y matar 25 enemigos (regresión: antes saltaba a 22s!)
    mutable.enemies.length = 0;
    mutable.player.holyShieldCooldown = 5;
    for (let i = 0; i < 25; i++) {
      mutable.enemies.push(GameMother.crearEnemy({ id: 610 + i, x: 300, y: 0, hp: 0, xpValue: 0 }));
    }
    engine.step(0.05, GameMother.crearInput());

    // Assert 2: el cooldown BAJÓ por debajo de 3s en lugar de volver a subir a 22s
    expect(engine.getState().player.holyShieldCooldown).toBeLessThan(3);

    // Act 3: esperar 2.5s para que termine de recargar y recibir un 2do golpe
    for (let i = 0; i < 60; i++) {
      engine.step(0.05, GameMother.crearInput());
    }
    expect(engine.getState().player.holyShieldReady).toBe(true);

    mutable.player.invulnerableTimer = 0;
    mutable.enemies.push(GameMother.crearEnemy({ id: 699, x: 0, y: 0, hp: 999 }));
    engine.step(0.02, GameMother.crearInput());

    // Assert 3: el escudo volvió a absorber el 2do golpe sin perder corazones
    expect(engine.getState().player.hearts).toBe(4);
    expect(engine.getState().player.holyShieldReady).toBe(false);
    expect(engine.getState().player.holyShieldCooldown).toBeGreaterThanOrEqual(49);

    // Act 4: verificar que matar 300 enemigos justo tras romperse no baja de 22s (Hard Cap)
    mutable.enemies.length = 0;
    for (let i = 0; i < 300; i++) {
      mutable.enemies.push(GameMother.crearEnemy({ id: 700 + i, x: 300, y: 0, hp: 0, xpValue: 0 }));
    }
    engine.step(0.02, GameMother.crearInput());
    expect(engine.getState().player.holyShieldCooldown).toBeGreaterThanOrEqual(21.9);
  });

  it('step_CaminarSinPararEnUnaSolaDireccion_ReubicaEnemigosLejanosYMantienePresion', () => {
    // Arrange: 110 enemigos (MAX_ENEMIES) rezagados lejos detrás del jugador (-1300px)
    // Usamos Ishamel para aislar la reubicación sin que el Ciclo Elemental del Mago mate la horda al caminar sin disparar
    const engine = new GameEngine(
      { startingHearts: 99 },
      GameMother.crearRng([0.1, 0.35, 0.65, 0.9]),
      'revolver',
      'ishamel'
    );
    const mutable = engine.getState() as { enemies: unknown[] };
    for (let i = 0; i < 110; i++) {
      mutable.enemies.push(
        GameMother.crearEnemy({
          id: 1000 + i,
          x: -1300 - i * 5,
          y: (i % 7 - 3) * 40,
          hp: 50,
          shootTelegraphTimer: 0.4
        })
      );
    }

    // Act: caminar continuamente hacia la derecha durante 10 segundos (> 1800 px recorridos)
    let timesSeenAhead = 0;
    for (let i = 0; i < 200; i++) {
      engine.step(0.05, GameMother.crearInput({ right: true }));
      const st = engine.getState();
      if (st.enemies.some((e) => e.x > st.player.x + 100)) {
        timesSeenAhead += 1;
      }
    }

    // Assert: ningún enemigo quedó varado a más de 820px y los enemigos siguen apareciendo adelante
    const state = engine.getState();
    const { player } = state;
    expect(player.x).toBeGreaterThan(1800);
    const strandedFar = state.enemies.filter((e) => Math.hypot(e.x - player.x, e.y - player.y) > 820);
    expect(strandedFar.length).toBe(0);
    expect(timesSeenAhead).toBeGreaterThan(95);
  });

  it('step_EscudoSagradoActivo_AbsorbeGolpeSinPerderCorazon', () => {
    // Arrange
    const engine = new GameEngine({ startingHearts: 4 }, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      player: { upgrades: Record<string, number>; holyShieldReady: boolean };
      enemies: unknown[];
    };
    mutable.player.upgrades = { swift_steps: 1, holy_shield: 1 };
    mutable.player.holyShieldReady = true;
    mutable.enemies.push(GameMother.crearEnemy({ id: 600, x: 0, y: 0, hp: 999 }));

    // Act
    engine.step(0.02, GameMother.crearInput());

    // Assert: el escudo absorbe el golpe sin quitar corazones
    expect(engine.getState().player.hearts).toBe(4);
    expect(engine.getState().player.holyShieldReady).toBe(false);
    expect(engine.getState().player.holyShieldCooldown).toBeGreaterThan(0);
  });

  it('step_JefeDerrotado_SueltaTomoConTresOpcionesYAplicaEleccion', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.2, 0.4, 0.3]), 'crossbow');
    const mutable = engine.getState() as { enemies: unknown[] };
    mutable.enemies.push(GameMother.crearEnemy({ id: 700, x: 25, y: 0, hp: 10, isBoss: true, kind: 'boss' }));

    // Act
    for (let i = 0; i < 15; i++) {
      engine.step(0.03, GameMother.crearInput({ firing: i === 0, aimAngle: 0 }));
      if (engine.getState().phase === 'chest') break;
    }

    // Assert: abre modal chest con 3 opciones exclusivas de Jefe
    expect(engine.getState().phase).toBe('chest');
    expect(engine.getState().pendingChestOptions.length).toBe(3);

    const picked = engine.getState().pendingChestOptions[0];
    expect(engine.chooseChestOption(picked.id)).toBe(true);
    expect(engine.getState().phase).toBe('playing');
    expect(engine.getState().player.bossTomes).toContain(picked.tomeId);
  });

  it('step_ImpactoDeBalaEnemigaConOtrasBalasEnPantalla_LimpiaSinDejarUndefined', () => {
    // Arrange: regresión de mutación concurrente en updateEnemyBullets -> damagePlayer -> clearNearbyThreatsOnHit
    const engine = new GameEngine({ startingHearts: 4 }, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as { enemyBullets: unknown[] };
    mutable.enemyBullets.push(
      { id: 1, x: 40, y: 0, vx: 0, vy: 0, radius: 6, life: 3, fromBoss: false },
      { id: 2, x: 0, y: 0, vx: 0, vy: 0, radius: 6, life: 3, fromBoss: false },
      { id: 3, x: 260, y: 0, vx: 0, vy: 0, radius: 6, life: 3, fromBoss: false }
    );

    // Act: avanza 2 frames seguidos (el 2do fallaría si hubiera huecos undefined)
    engine.step(0.02, GameMother.crearInput());
    engine.step(0.02, GameMother.crearInput());

    // Assert
    const remaining = engine.getState().enemyBullets;
    expect(engine.getState().player.hearts).toBe(3);
    expect(remaining.length).toBe(1);
    expect(remaining[0].id).toBe(3);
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

  it('step_FuegoEscarchaBolaDeFuegoYAstillasDeHielo_AplicaEstadosYEstallidoHelado', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.1]), 'revolver');
    const mutable = engine.getState() as {
      player: {
        upgrades: Record<string, number>;
        synergies: string[];
        shotsFired: number;
        ammo: number;
        hearts: number;
        fireKillsForHeal: number;
      };
      enemies: unknown[];
    };
    mutable.player.upgrades = {
      crimson_flame: 1,
      combustion: 1,
      fireball: 1,
      soothing_heat: 1,
      night_frost: 1,
      frostbite: 1,
      ice_shards: 1,
      glacial_shatter: 1,
      swift_steps: 1
    };
    mutable.player.synergies = ['frost_fire', 'glacial_stride'];
    mutable.player.shotsFired = 4; // próximo disparo es el 5to -> bola de fuego
    mutable.player.ammo = 1; // próximo disparo vacía cargador -> 4 astillas de hielo
    mutable.player.hearts = 2;
    mutable.player.fireKillsForHeal = 39;
    mutable.enemies.push(
      GameMother.crearEnemy({ id: 910, x: 55, y: 0, hp: 30, maxHp: 100, xpValue: 1 }),
      GameMother.crearEnemy({ id: 911, x: 95, y: 0, hp: 80, maxHp: 100, xpValue: 1 })
    );

    // Act: disparar (lanza bola de fuego + astillas de hielo) y moverse para crear zona glacial
    for (let i = 0; i < 22; i++) {
      engine.step(0.05, GameMother.crearInput({ right: true, firing: i === 0, aimAngle: 0 }));
    }

    // Assert: genera zonas de Paso Glacial, mata enemigo quemado curando +1 ♥ y congela vecino
    expect(engine.getState().frostZones.length).toBeGreaterThan(0);
    expect(engine.getState().player.hearts).toBe(3);
  });

  it('step_UltimoAlientoTormentaPasivaEnergizadoYCuartaRecargaRevolver_ActivanTodosSusEfectos', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.05]), 'revolver');
    const mutable = engine.getState() as {
      player: {
        upgrades: Record<string, number>;
        synergies: string[];
        ammo: number;
        reloadsCompleted: number;
        passiveStormTimer: number;
      };
      enemies: unknown[];
    };
    mutable.player.upgrades = {
      quick_hands: 1,
      fresh_clip: 1,
      last_stand: 1,
      chain_lightning: 1,
      energized: 1,
      passive_storm: 1,
      electro_mastery: 1,
      heavy_caliber: 1,
      reaper_rounds: 1
    };
    mutable.player.synergies = ['reload_storm', 'overload'];
    mutable.player.ammo = 1;
    mutable.player.reloadsCompleted = 3; // próxima recarga será la 4ta -> ★ AS CARGADO
    mutable.player.passiveStormTimer = 0.02;
    mutable.enemies.push(
      GameMother.crearEnemy({ id: 920, x: 65, y: 0, hp: 200, maxHp: 200, burnTimer: 3, burnStacks: 1 })
    );

    // Act: dispara última bala (Último Aliento), dispara Tormenta Pasiva y completa 4ta recarga
    engine.step(0.03, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 30; i++) {
      engine.step(0.05, GameMother.crearInput());
      if (!engine.getState().player.isReloading && engine.getState().player.reloadsCompleted >= 4) break;
    }

    // Assert: 4ta recarga activó As Cargado, Cargador Fresco y Generador de Tormenta de Recarga
    expect(engine.getState().player.empoweredMagShots).toBeGreaterThan(0);
    expect(engine.getState().player.freshClipTimer).toBeGreaterThan(0);
    expect(engine.getState().player.generatorTimer).toBeGreaterThan(0);
  });

  it('step_LenteMagicoPrismaPerforanteYGuadanas_AmplificaBalasYGolpeaEnemigos', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      player: {
        upgrades: Record<string, number>;
        synergies: string[];
        lensAngle: number;
        scytheAngle: number;
      };
      enemies: unknown[];
    };
    mutable.player.upgrades = {
      heavy_caliber: 1,
      lethal_pierce: 1,
      ghost_summon: 1,
      orbital_scythes: 1,
      magic_lens: 1,
      spectral_bond: 1,
      crimson_flame: 1,
      night_frost: 1,
      swift_steps: 1,
      holy_shield: 1
    };
    mutable.player.synergies = ['piercing_prism', 'spectral_fortress'];
    mutable.player.lensAngle = 0; // lente en (+82, 0) justo en la línea de disparo
    mutable.player.scytheAngle = 0; // guadaña en (+68, 0)
    mutable.enemies.push(GameMother.crearEnemy({ id: 930, x: 68, y: 0, hp: 200, maxHp: 200 }));

    // Act: disparar a través del lente en ángulo 0
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 8; i++) {
      engine.step(0.02, GameMother.crearInput({ aimAngle: 0 }));
    }

    // Assert: bala atravesó lente amplificándose y guadaña aplicó daño/elementos al enemigo
    const enemy = engine.getState().enemies.find((e) => e.id === 930);
    expect(enemy?.hp ?? 200).toBeLessThan(200);
    expect((enemy?.burnTimer ?? 0) > 0 || (enemy?.chillTimer ?? 0) > 0).toBe(true);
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

  it('step_ExcesoDeGemasEnMaxGems_FusionaEnSuperGemaEnSueloSinRegalarXpAlBolsillo', () => {
    // Arrange: llenar el suelo con MAX_GEMS fuera del imán y colocar enemigo con hp=0 (regresión OPEN-03)
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      gems: ReturnType<typeof GameMother.crearXpGem>[];
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    for (let i = 0; i < BALANCE_LIMITS.MAX_GEMS; i++) {
      mutable.gems.push(
        GameMother.crearXpGem({ id: 2000 + i, x: 260 + i * 2, y: 0, value: 5, large: false, superGem: false })
      );
    }
    mutable.enemies.push(GameMother.crearEnemy({ id: 3001, x: 300, y: 0, hp: 0, xpValue: 20 }));

    // Act 1: el exceso se fusiona en una Super-Gema y NO va gratis a player.xp
    engine.step(0.05, GameMother.crearInput());

    const superGems = engine.getState().gems.filter((g) => g.superGem);
    expect(engine.getState().player.xp).toBe(0);
    expect(engine.getState().gems.length).toBe(BALANCE_LIMITS.MAX_GEMS);
    expect(superGems.length).toBe(1);
    expect(superGems[0].value).toBe(25);
    expect(superGems[0].large).toBe(true);

    // Act 2: si la Super-Gema quedó >900px atrás y cae otro exceso, se acumula y se acerca a la zona de drop
    superGems[0].x = -1200;
    superGems[0].y = 0;
    mutable.enemies.push(GameMother.crearEnemy({ id: 3002, x: 240, y: 20, hp: 0, xpValue: 15 }));
    engine.step(0.05, GameMother.crearInput());

    // Assert 2
    expect(engine.getState().player.xp).toBe(0);
    expect(superGems[0].value).toBe(40);
    expect(superGems[0].x).toBe(240);
    expect(superGems[0].y).toBe(20);
  });

  it('step_JefeYComunConSueloLlenoASeiscientosPx_NoPierdeXpYAcercaSuperGema', () => {
    // Arrange: MAX_GEMS lleno con Super-Gema a 650 px (antes quedaba oculta porque el umbral era 900 px)
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver', 'ishamel');
    const state = engine.getState() as { gems: ReturnType<typeof GameMother.crearXpGem>[]; enemies: ReturnType<typeof GameMother.crearEnemy>[] };
    for (let i = 0; i < BALANCE_LIMITS.MAX_GEMS; i++) {
      state.gems.push(
        GameMother.crearXpGem({
          id: 3000 + i,
          x: i === 0 ? 650 : 280 + (i % 20) * 8,
          y: 0,
          value: 5,
          large: i === 0,
          superGem: i === 0
        })
      );
    }
    const xpBefore = state.gems.reduce((acc, g) => acc + g.value, 0);
    state.enemies.push(
      GameMother.crearEnemy({ id: 3500, x: 180, y: 0, hp: 0, maxHp: 500, xpValue: 65, isBoss: true, bossArchetype: 'abyssal_watcher' })
    );

    // Act
    engine.step(0.05, GameMother.crearInput());

    // Assert: jamás se pierde la XP del Jefe (140 XP) y la Super-Gema vuelve cerca de la baja
    const xpAfter = engine.getState().gems.reduce((acc, g) => acc + g.value, 0);
    const superGem = engine.getState().gems.find((g) => g.superGem)!;
    expect(engine.getState().gems.length).toBe(BALANCE_LIMITS.MAX_GEMS);
    expect(xpAfter - xpBefore).toBe(140);
    expect(Math.hypot(superGem.x, superGem.y)).toBeLessThanOrEqual(380);
  });

  it('step_ConPoolDeBalasLleno_RespetaMaxPlayerBulletsYPriorizaDisparoPrincipal', () => {
    // Arrange: regresión de FIXED-13 (cap de balas activas con Astillas/Doble Disparo)
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      player: { upgrades: Record<string, number> };
      bullets: unknown[];
      enemies: unknown[];
    };
    mutable.player.upgrades = { heavy_caliber: 1, splinter: 1 };
    for (let i = 0; i < BALANCE_LIMITS.MAX_PLAYER_BULLETS; i++) {
      mutable.bullets.push({
        id: 5000 + i,
        x: 300,
        y: 300,
        prevX: 295,
        prevY: 300,
        vx: 10,
        vy: 0,
        radius: 3.5,
        damage: 5,
        life: 1,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 0,
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: true,
        hitEnemyIds: []
      });
    }
    mutable.enemies.push(GameMother.crearEnemy({ id: 5999, x: -300, y: 0, hp: 0, xpValue: 5 }));

    // Act: disparar arma principal mientras muere un enemigo que intenta soltar 3 astillas
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));

    // Assert: nunca supera MAX_PLAYER_BULLETS y la bala principal entró reemplazando una esquirla
    const bullets = engine.getState().bullets;
    expect(bullets.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_PLAYER_BULLETS);
    expect(bullets.some((b) => !b.isSplinter)).toBe(true);
  });

  it('step_SinergiasTradeOffYImanAbisal_ActivanTamborRelampagoEscudoDeVidrioYAspiranMapa', () => {
    // Arrange: Tambor Relámpago + Escudo de Vidrio + Imán Abisal
    const engine = new GameEngine({}, GameMother.crearRng([0.2]), 'revolver');
    const mutable = engine.getState() as {
      phase: string;
      player: {
        ammo: number;
        upgrades: Record<string, number>;
        synergies: string[];
        holyShieldReady: boolean;
      };
      enemies: unknown[];
      gems: ReturnType<typeof GameMother.crearXpGem>[];
      pendingChestOptions: unknown[];
    };
    mutable.player.upgrades = {
      frenzy_trigger: 1,
      short_salvo: 1,
      quick_hands: 1,
      crystal_edge: 1,
      swift_steps: 1,
      holy_shield: 1
    };
    mutable.player.synergies = ['lightning_drum', 'glass_aegis'];
    mutable.player.ammo = 1;
    mutable.player.holyShieldReady = true;
    mutable.gems.push(GameMother.crearXpGem({ id: 777, x: 500, y: 0, value: 10, magnetized: false }));

    // Act 1: disparar última bala dispara los proyectiles base + descarga extra de 3 balas (Tambor Relámpago)
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    const splintersFired = engine.getState().bullets.filter((b) => b.isSplinter).length;

    // Act 2: recibir golpe con Escudo de Vidrio da 2.0s de invulnerabilidad + boost de velocidad
    mutable.enemies.push(GameMother.crearEnemy({ id: 778, x: 0, y: 0, hp: 500 }));
    engine.step(0.02, GameMother.crearInput());

    // Act 3: elegir Tomo del Imán Abisal magnetiza todas las gemas del mapa
    mutable.phase = 'chest';
    mutable.pendingChestOptions = [
      {
        id: 'tome:abyssal_magnet',
        tomeId: 'abyssal_magnet',
        category: 'tactical',
        categoryLabel: '◈ TOMO TÁCTICO',
        title: 'Tomo del Imán Abisal',
        tag: 'IMÁN+',
        upside: '',
        description: '',
        accent: 'sage',
        goldBonus: 50
      }
    ];
    engine.chooseChestOption('tome:abyssal_magnet');

    // Assert
    expect(splintersFired).toBe(3);
    expect(engine.getState().player.invulnerableTimer).toBeGreaterThanOrEqual(1.9);
    expect(engine.getState().player.glassAegisBoostTimer).toBeGreaterThanOrEqual(1.9);
    expect(engine.getState().gems[0].magnetized).toBe(true);
  });

  it('step_PasivasDeArmas_EmitenMetadatosVfxHuracanColapsoRelampagoDivinoYAsDemoniaco', () => {
    // 1. Escopeta Ceniza emite shockwave kind='fire_hurricane' con tope de 2 simultáneos
    const shg = new GameEngine({}, GameMother.crearRng([0.5]), 'shotgun');
    const shgMut = shg.getState() as { player: { ammo: number }; shockwaves: { kind?: string }[] };
    for (let cycle = 0; cycle < 3; cycle++) {
      shgMut.player.ammo = 1;
      shg.step(0.02, GameMother.crearInput({ reloadRequested: true }));
      for (let i = 0; i < 35; i++) {
        shg.step(0.05, GameMother.crearInput());
        if (!shg.getState().player.isReloading) break;
      }
    }
    const hurricanes = shg.getState().shockwaves.filter((sw) => sw.kind === 'fire_hurricane');
    expect(hurricanes.length).toBeGreaterThanOrEqual(1);
    expect(hurricanes.length).toBeLessThanOrEqual(2);

    // 2. Ballesta emite kind='vortex_collapse' al expirar un Vórtice Lunar activo
    const xbw = new GameEngine({}, GameMother.crearRng([0.5]), 'crossbow');
    const xbwMut = xbw.getState() as {
      vortices: { x: number; y: number; radius: number; life: number; maxLife: number }[];
    };
    xbwMut.vortices.push({ x: 100, y: 0, radius: 120, life: 0.02, maxLife: 3.4 });
    xbw.step(0.05, GameMother.crearInput());
    expect(xbw.getState().vortices.length).toBe(0);
    expect(xbw.getState().shockwaves.some((sw) => sw.kind === 'vortex_collapse')).toBe(true);

    // 3. Revólver en 4ta recarga enciende aceIgnitionTimer, marca balas isEmpowered y detona ace_impact
    const rev = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const revMut = rev.getState() as {
      player: { ammo: number; reloadsCompleted: number };
      enemies: unknown[];
    };
    revMut.player.reloadsCompleted = 3;
    revMut.player.ammo = 1;
    rev.step(0.02, GameMother.crearInput({ reloadRequested: true }));
    for (let i = 0; i < 30; i++) {
      rev.step(0.05, GameMother.crearInput());
      if (!rev.getState().player.isReloading) break;
    }
    expect(rev.getState().player.aceIgnitionTimer).toBeGreaterThan(1.0);
    revMut.enemies.push(GameMother.crearEnemy({ id: 950, x: 95, y: 0, hp: 200, maxHp: 200 }));
    rev.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    expect(rev.getState().bullets.some((b) => b.isEmpowered)).toBe(true);
    for (let i = 0; i < 8; i++) {
      rev.step(0.02, GameMother.crearInput());
    }
    expect(rev.getState().shockwaves.some((sw) => sw.kind === 'ace_impact')).toBe(true);

    // 4. SMG / Rayo en Cadena por impacto marca el impacto primario como isDivineStrike y saltos secundarios como false
    const smg = new GameEngine({}, GameMother.crearRng([0.5]), 'smg');
    const smgMut = smg.getState() as {
      player: { upgrades: Record<string, number>; lightningHitCounter: number };
      enemies: unknown[];
    };
    smgMut.player.upgrades = { chain_lightning: 1 };
    smgMut.player.lightningHitCounter = 2;
    smgMut.enemies.push(
      GameMother.crearEnemy({ id: 960, x: 55, y: 0, hp: 200 }),
      GameMother.crearEnemy({ id: 961, x: 130, y: 15, hp: 200 })
    );
    smg.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 6; i++) {
      smg.step(0.02, GameMother.crearInput());
      if (smg.getState().lightningArcs.length > 0) break;
    }
    const arcs = smg.getState().lightningArcs;
    expect(arcs.some((a) => a.isDivineStrike === true)).toBe(true);
    expect(arcs.some((a) => a.isDivineStrike === false)).toBe(true);
  });

  it('step_IshamelBalaDragon_ImpactoYReboteSonDanoDeBalaYEstelaQuemaSoloConDanoDeInvocacion', () => {
    // Arrange: Ishamel con Revólver + Rebote; semilla < 0.35 para que la bala-dragón deje camino de fuego
    const engine = new GameEngine({}, GameMother.crearRng([0.2]), 'revolver', 'ishamel');
    const mut = engine.getState() as {
      spawnTimer: number;
      player: { upgrades: Record<string, number>; bossTomes: string[] };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    mut.spawnTimer = 999;
    mut.player.upgrades = { heavy_caliber: 1, ricochet: 1 };
    mut.player.bossTomes = ['spectral_legion']; // +40% summonDamageMultiplier (no afecta daño de bala)

    const target1 = GameMother.crearEnemy({ id: 701, x: 95, y: 0, speed: 0, hp: 200, maxHp: 200 });
    const target2 = GameMother.crearEnemy({ id: 702, x: 160, y: 90, speed: 0, hp: 200, maxHp: 200 });
    mut.enemies.push(target1, target2);

    // Act: dispara bala-dragón que golpea target1, rebota hacia target2 y deja 2 líneas de fuego
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    expect(engine.getState().bullets[0].isDragon).toBe(true);
    const bulletDmg = engine.getCombatStats().damage;
    expect(bulletDmg).toBe(Math.round(24 * 1.25)); // +25% heavy_caliber, 0% spectral_legion

    for (let i = 0; i < 20; i++) {
      engine.step(0.02, GameMother.crearInput());
    }

    // Assert 1: se crearon >= 2 segmentos independientes de fuego (vuelo inicial + rebote)
    expect(engine.getState().fireTrails.length).toBeGreaterThanOrEqual(2);
    expect(engine.getState().fireTrails.length).toBeLessThanOrEqual(
      BALANCE_LIMITS.MAX_FIRE_TRAIL_SEGMENTS
    );

    // Assert 2: el daño de estela sobre un enemigo nuevo que SOLO pisa el fuego escala 100% con invocación
    const seg = engine.getState().fireTrails[0];
    const walker = GameMother.crearEnemy({
      id: 703,
      x: (seg.x1 + seg.x2) / 2,
      y: (seg.y1 + seg.y2) / 2,
      speed: 0,
      hp: 100,
      maxHp: 100
    });
    mut.enemies.length = 0;
    mut.enemies.push(walker);
    const expectedTrailDmg = Math.round(
      BALANCE_LIMITS.FIRE_TRAIL_BASE_DAMAGE * engine.getCombatStats().summonDamageMultiplier
    );
    expect(expectedTrailDmg).toBe(Math.round(BALANCE_LIMITS.FIRE_TRAIL_BASE_DAMAGE * 1.6)); // 16 (sin heavy_caliber)

    engine.step(0.02, GameMother.crearInput());
    expect(100 - walker.hp).toBe(expectedTrailDmg);
    expect(walker.dragonTrailCooldown).toBeGreaterThan(0.3);

    // Assert 3: cooldown anti-exploit impide tick doble inmediato al solaparse líneas
    engine.step(0.05, GameMother.crearInput());
    expect(100 - walker.hp).toBe(expectedTrailDmg);
  });

  it('step_MagoErrante_AlternaCuatroElementosSinRepetirYRaicesInmovilizanComunesYSoloRalentizanJefe', () => {
    // Arrange: Mago Errante con rng que elige cada elemento sin repetir
    const engine = new GameEngine({}, GameMother.crearRng([0.99, 0.0, 0.5, 0.99]), 'revolver', 'mage');
    const mut = engine.getState() as {
      spawnTimer: number;
      player: { mageElementTimer: number; lastMageElement: string | null; pendingMageElement: string | null };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    mut.spawnTimer = 999;

    const common = GameMother.crearEnemy({ id: 801, x: 140, y: 0, speed: 90, hp: 400, maxHp: 400 });
    const boss = GameMother.crearEnemy({
      id: 802,
      kind: 'boss',
      isBoss: true,
      x: 155,
      y: 20,
      speed: 74,
      hp: 2000,
      maxHp: 2000,
      dashTimer: 99
    });
    mut.enemies.push(common, boss);

    // Act 1: forzar telégrafo de Naturaleza (último slot del pool) y lanzar
    mut.player.lastMageElement = 'fire';
    mut.player.pendingMageElement = 'nature';
    mut.player.mageElementTimer = 0.01;
    engine.step(0.05, GameMother.crearInput());

    // Assert 1: se crearon rootZones, el común quedó rooted (rootTimer > 0) y el Jefe NO quedó stunned
    expect(engine.getState().rootZones.length).toBeGreaterThanOrEqual(1);
    expect(engine.getState().rootZones.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_ROOT_ZONES);
    expect(common.rootTimer).toBeGreaterThan(1.0);
    expect(boss.rootTimer).toBe(0);
    expect(boss.chillTimer).toBeGreaterThan(0);

    // Act 2: comprobar que el común rooted NO camina mientras el Jefe SÍ sigue avanzando
    const commonXBefore = common.x;
    const bossXBefore = boss.x;
    engine.step(0.05, GameMother.crearInput());
    expect(common.x).toBe(commonXBefore);
    expect(boss.x).toBeLessThan(bossXBefore);

    // Act 3: verificar que los siguientes ciclos no repiten el elemento inmediato anterior
    const seen = new Set<string>(['nature']);
    for (let cycle = 0; cycle < 4; cycle++) {
      const prev = engine.getState().player.lastMageElement;
      mut.player.mageElementTimer = 0.6;
      mut.player.pendingMageElement = null;
      engine.step(0.05, GameMother.crearInput());
      const pending = engine.getState().player.pendingMageElement;
      expect(pending).not.toBe(prev);
      if (pending) seen.add(pending);
      mut.player.mageElementTimer = 0.01;
      engine.step(0.05, GameMother.crearInput());
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it('step_DashEstiloHades_EsquivaOrbeConIframesActivaPactoSombraYRespetaCooldown', () => {
    // Arrange: 1 carga base (4.5s), Pacto de la Sombra Veloz (-35% CD -> 2.93s >= 2.4s) + orbe entrante
    const engine = new GameEngine({ startingHearts: 4 }, GameMother.crearRng([0.5]), 'revolver', 'ishamel');
    const mut = engine.getState() as {
      spawnTimer: number;
      player: { bossTomes: string[]; hearts: number };
      enemyBullets: { id: number; x: number; y: number; vx: number; vy: number; radius: number; life: number; fromBoss: boolean }[];
    };
    mut.spawnTimer = 999;
    mut.player.bossTomes = ['swift_shadow_pact'];
    mut.enemyBullets.push({ id: 901, x: 40, y: 0, vx: -200, vy: 0, radius: 6, life: 2, fromBoss: false });

    // Act 1: activar Dash y atravesar el orbe mientras hay i-frames (incluso disparando)
    engine.step(0.05, GameMother.crearInput({ right: true, dashRequested: true, firing: true }));

    // Assert 1: no perdió corazón, consumió la carga, activó buff de Esquiva Perfecta y CD >= 2.4s
    expect(engine.getState().player.hearts).toBe(4);
    expect(engine.getState().player.dashCharges).toBe(0);
    expect(engine.getState().player.dashCooldown).toBeGreaterThanOrEqual(BALANCE_LIMITS.DASH_MIN_COOLDOWN - 0.1);
    expect(engine.getState().player.dashPerfectBuffTimer).toBeGreaterThan(1.0);
    expect(engine.getState().player.x).toBeGreaterThan(25);

    // Act 2: avanzar ~3.1s para recargar Dash
    for (let i = 0; i < 65; i++) {
      engine.step(0.05, GameMother.crearInput());
    }
    expect(engine.getState().player.dashCharges).toBe(1);
  });

  it('step_BurnYChispaViva_EscalanConDanoElementalYBonusContraRaices', () => {
    // Arrange: Mago con Tomo del Cataclismo (+35% daño elem.) y enemigo quemado + enraizado
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'mage');
    const mut = engine.getState() as {
      spawnTimer: number;
      player: { bossTomes: string[] };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    mut.spawnTimer = 999;
    mut.player.bossTomes = ['elemental_cataclysm']; // 1.35x elemental

    const plainBurn = GameMother.crearEnemy({
      id: 911,
      x: 220,
      y: 0,
      speed: 0,
      hp: 200,
      maxHp: 200,
      burnTimer: 2,
      burnStacks: 2,
      burnTickTimer: 0.48
    });
    const rootedBurn = GameMother.crearEnemy({
      id: 912,
      x: 260,
      y: 0,
      speed: 0,
      hp: 200,
      maxHp: 200,
      burnTimer: 2,
      burnStacks: 2,
      burnTickTimer: 0.48,
      rootTimer: 1.0
    });
    mut.enemies.push(plainBurn, rootedBurn);

    // Act
    engine.step(0.05, GameMother.crearInput());

    // Assert: base 3.5 * 2 = 7; con 1.35x = 9; con 1.35x * 1.25x (root) = 12
    expect(200 - plainBurn.hp).toBe(9);
    expect(200 - rootedBurn.hp).toBe(12);
  });

  it('step_TresRamasNuevas_ProgenieDraconicaLanzasDelVacioYNaturalezaYAlientoCompartidoFuncionan', () => {
    // Arrange: Ishamel con las 3 ramas nuevas + sinergia híbrida Aliento Compartido
    const engine = new GameEngine({}, GameMother.crearRng([0.0]), 'revolver', 'ishamel');
    const mut = engine.getState() as {
      spawnTimer: number;
      player: {
        upgrades: Record<string, number>;
        synergies: string[];
        babyDragonCooldown: number;
        daggerCooldown: number;
      };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    mut.spawnTimer = 999;
    mut.player.upgrades = {
      dragon_egg: 1,
      scorching_breath: 1,
      elder_dragon: 1,
      errant_daggers: 1,
      soul_choir: 1,
      predator_echo: 1,
      thorn_seed: 1,
      venom_sprout: 1
    };
    mut.player.synergies = ['shared_breath'];
    mut.player.babyDragonCooldown = 0.01;
    mut.player.daggerCooldown = 0.01;

    const target = GameMother.crearEnemy({
      id: 951,
      x: 150,
      y: 0,
      speed: 0,
      hp: 800,
      maxHp: 800,
      rootTimer: 1.0,
      venomTimer: 2,
      venomStacks: 2,
      venomTickTimer: 0.48
    });
    mut.enemies.push(target);

    // Act: paso de combate dispara cría dragón (doble aliento perforante) + 4 dagas + tick veneno + bala con Aliento Compartido
    const stats = engine.getCombatStats();
    engine.step(0.05, GameMother.crearInput({ firing: true, aimAngle: 0 }));

    // Assert: summonDamageMultiplier sube fuerte (+15+20+35+15 = +85%), shared_breath alimenta el arma
    expect(stats.summonDamageMultiplier).toBeCloseTo(1.85, 2);
    expect(stats.damage).toBeGreaterThan(24);
    expect(engine.getState().bullets.some((b) => b.isDagger)).toBe(true);
    expect(engine.getState().bullets.some((b) => b.fromGhost && b.isDragon)).toBe(true);
    expect(target.hp).toBeLessThan(800);
  });

  it('updateCamera_DisableCameraLookAheadEnMovil_MantieneCamaraCentradaEnJugador', () => {
    // Arrange
    const mobileEngine = new GameEngine({}, GameMother.crearRng([0.5]));
    const desktopEngine = new GameEngine({}, GameMother.crearRng([0.5]));

    // Act
    for (let i = 0; i < 30; i++) {
      mobileEngine.step(0.05, GameMother.crearInput({ aimAngle: 0, disableCameraLookAhead: true }));
      desktopEngine.step(0.05, GameMother.crearInput({ aimAngle: 0, disableCameraLookAhead: false }));
    }

    // Assert
    expect(mobileEngine.getState().cameraX).toBe(0);
    expect(mobileEngine.getState().cameraY).toBe(0);
    expect(desktopEngine.getState().cameraX).toBeGreaterThan(25);
  });

  it('ishamelDragon_CaminoDeFuego35PorCiento_YQuemadoSiempreMientrasSueloArde', () => {
    // Arrange: RNG < 0.35 deja camino de fuego; RNG >= 0.35 dispara dragón SIN camino; el fuego siempre quema (100%)
    const buildEngine = (roll: number) => {
      const engine = new GameEngine({}, GameMother.crearRng([roll]), 'revolver', 'ishamel');
      const mut = engine.getState() as {
        spawnTimer: number;
        player: { upgrades: Record<string, number> };
        enemies: ReturnType<typeof GameMother.crearEnemy>[];
        fireTrails: {
          id: number;
          bulletId: number;
          x1: number;
          y1: number;
          x2: number;
          y2: number;
          halfWidth: number;
          life: number;
          maxLife: number;
        }[];
      };
      mut.spawnTimer = 999;
      mut.player.upgrades = { dragon_egg: 1, scorching_breath: 1 };
      return { engine, mut };
    };

    const withTrail = buildEngine(0.2);
    const withoutTrail = buildEngine(0.5);
    const walker = GameMother.crearEnemy({ id: 9, x: -30, y: 0, speed: 0, hp: 500, maxHp: 500 });
    withoutTrail.mut.enemies.push(walker);
    withoutTrail.mut.fireTrails.push({
      id: 77,
      bulletId: -1,
      x1: -50,
      y1: 0,
      x2: -10,
      y2: 0,
      halfWidth: 11,
      life: 2,
      maxLife: 2
    });

    // Act
    withTrail.engine.step(0.05, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    withTrail.engine.step(0.05, GameMother.crearInput());

    withoutTrail.engine.step(0.05, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    withoutTrail.engine.step(0.05, GameMother.crearInput());

    // Assert
    expect(withTrail.engine.getState().bullets[0].isDragon).toBe(true);
    expect(withTrail.engine.getState().bullets[0].leavesFireTrail).toBe(true);
    expect(withTrail.engine.getState().fireTrails.length).toBeGreaterThanOrEqual(1);

    // Con roll=0.5 el dragón igual sale visualmente, pero NO genera nuevo camino de fuego
    expect(withoutTrail.engine.getState().bullets[0].isDragon).toBe(true);
    expect(withoutTrail.engine.getState().bullets[0].leavesFireTrail).toBe(false);
    expect(withoutTrail.engine.getState().fireTrails.length).toBe(1);
    // Y el suelo que YA tenía fuego sí aplica Quemadura al 100% (incluso con roll=0.5)
    expect(walker.burnTimer).toBeGreaterThan(0);
  });

  it('step_LampreaAbisalAlMorir_TelegrafiaLeechBurstYSeLimpiaAlMorirJefe', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mut = engine.getState() as {
      spawnTimer: number;
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
      hazardZones: { kind: string; radius: number; telegraphTimer: number; maxTelegraph: number }[];
    };
    mut.spawnTimer = 999;
    mut.enemies.push(
      GameMother.crearEnemy({
        id: 501,
        kind: 'abyssal_leech',
        x: 65,
        y: 0,
        hp: 10,
        maxHp: 34,
        xpValue: 0,
        speed: 0
      })
    );

    // Act 1: abatir a la Lamprea Abisal
    engine.step(0.02, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 10; i++) {
      engine.step(0.03, GameMother.crearInput());
      if (mut.hazardZones.length > 0) break;
    }

    // Assert 1: genera zona telegrafiada justa de 0.78s y radio 60px
    expect(mut.hazardZones.length).toBe(1);
    expect(mut.hazardZones[0].kind).toBe('leech_burst');
    expect(mut.hazardZones[0].radius).toBe(BALANCE_LIMITS.LEECH_BURST_RADIUS);
    expect(mut.hazardZones[0].maxTelegraph).toBe(BALANCE_LIMITS.LEECH_BURST_TELEGRAPH_SECONDS);

    // Act 2: abatir a un Jefe mientras existe la zona activa
    mut.enemies.push(
      GameMother.crearEnemy({
        id: 502,
        kind: 'boss',
        isBoss: true,
        x: 70,
        y: 0,
        hp: 10,
        maxHp: 720,
        speed: 0
      })
    );
    for (let i = 0; i < 20; i++) {
      engine.step(0.04, GameMother.crearInput({ firing: true, aimAngle: 0 }));
      if (mut.enemies.every((e) => !e.isBoss)) break;
    }

    // Assert 2: el Jefe murió y limpió el hazard pendiente
    expect(mut.enemies.every((e) => !e.isBoss)).toBe(true);
    expect(mut.hazardZones.length).toBe(0);
  });

  it('step_BastionEscudoFrontal_ReduceDanoFrontal50PorCientoYNoBloqueaFlancoNiPerforantesNiFantasmas', () => {
    // Arrange
    const createScenario = (opts: {
      bulletX: number;
      bulletY: number;
      vx: number;
      vy: number;
      pierce?: number;
      fromGhost?: boolean;
      isFireball?: boolean;
    }) => {
      const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
      const mut = engine.getState() as {
        spawnTimer: number;
        enemies: ReturnType<typeof GameMother.crearEnemy>[];
        bullets: {
          id: number;
          x: number;
          y: number;
          prevX: number;
          prevY: number;
          vx: number;
          vy: number;
          radius: number;
          damage: number;
          life: number;
          pierce: number;
          bouncesLeft: number;
          knockback: number;
          fromGhost: boolean;
          isFireball: boolean;
          amplifiedByLens: boolean;
          hitEnemyIds: number[];
        }[];
      };
      mut.spawnTimer = 999;
      const bastion = GameMother.crearEnemy({
        id: 601,
        kind: 'bastion',
        x: 120,
        y: 0,
        radius: 22,
        hp: 200,
        maxHp: 200,
        speed: 0
      });
      mut.enemies.push(bastion);
      mut.bullets.push({
        id: 901,
        x: opts.bulletX,
        y: opts.bulletY,
        prevX: opts.bulletX,
        prevY: opts.bulletY,
        vx: opts.vx,
        vy: opts.vy,
        radius: 6,
        damage: 40,
        life: 1,
        pierce: opts.pierce ?? 1,
        bouncesLeft: 0,
        knockback: 4,
        fromGhost: opts.fromGhost ?? false,
        isFireball: opts.isFireball ?? false,
        amplifiedByLens: false,
        hitEnemyIds: []
      });
      engine.step(0.016, GameMother.crearInput());
      return bastion;
    };

    // Act: frontal normal vs flanco vs perforante vs invocación fantasma vs bola de fuego
    const frontal = createScenario({ bulletX: 98, bulletY: 0, vx: 500, vy: 0 });
    const flank = createScenario({ bulletX: 120, bulletY: -22, vx: 0, vy: 500 });
    const piercing = createScenario({ bulletX: 98, bulletY: 0, vx: 500, vy: 0, pierce: 2 });
    const ghost = createScenario({ bulletX: 98, bulletY: 0, vx: 500, vy: 0, fromGhost: true });
    const fireball = createScenario({ bulletX: 98, bulletY: 0, vx: 500, vy: 0, isFireball: true });

    // Assert
    expect(frontal.maxHp - frontal.hp).toBe(20);
    expect(frontal.attackAnimTimer).toBeGreaterThan(0);
    expect(flank.maxHp - flank.hp).toBe(40);
    expect(piercing.maxHp - piercing.hp).toBe(40);
    expect(ghost.maxHp - ghost.hp).toBe(40);
    // La bola de fuego no es bloqueada por el escudo (además añade daño AoE)
    expect(fireball.maxHp - fireball.hp).toBeGreaterThanOrEqual(40);
  });

  it('step_ManadaDeSabuesos_ApareceDesdeElMismoFlancoEnOleadaDeActo', () => {
    // Arrange: RNG 0.05 activa manada de 3 sabuesos en Acto 2 (elapsedSeconds = 360) sin disparar Jefe
    const engine = new GameEngine({}, GameMother.crearRng([0.05, 0.25, 0.5, 0.5, 0.5, 0.5]), 'revolver');
    const mut = engine.getState() as { elapsedSeconds: number; spawnTimer: number; nextBossAtSeconds: number };
    mut.elapsedSeconds = 360;
    mut.spawnTimer = 0.01;
    mut.nextBossAtSeconds = 9999;

    // Act
    engine.step(0.02, GameMother.crearInput());

    // Assert: los 3 sabuesos comparten flanco (distancia entre ellos muy inferior a la distancia al jugador)
    const hounds = engine.getState().enemies.filter((e) => e.kind === 'hound');
    expect(hounds.length).toBe(3);
    const pairDist = Math.hypot(hounds[1].x - hounds[0].x, hounds[1].y - hounds[0].y);
    const playerDist = Math.hypot(hounds[0].x, hounds[0].y);
    expect(pairDist).toBeLessThan(80);
    expect(playerDist).toBeGreaterThanOrEqual(450);
  });

  it('step_BallestaVirotePesado_GarantizaFuegoEscarchaYAceleraRayo', () => {
    // Arrange: RNG 0.99 fallaría probabilidades normales (0.35 / 0.50), pero el virote pesado siempre aplica Fuego/Escarcha y suma +2 a Rayo
    const engine = new GameEngine({}, GameMother.crearRng([0.99]), 'crossbow');
    const mut = engine.getState() as {
      spawnTimer: number;
      player: {
        upgrades: Record<string, number>;
        lightningHitCounter: number;
        chainLightningCooldown: number;
      };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
      bullets: unknown[];
    };
    mut.spawnTimer = 999;
    mut.player.upgrades = { crimson_flame: 1, night_frost: 1, chain_lightning: 1 };
    mut.player.lightningHitCounter = 0;
    mut.player.chainLightningCooldown = 0;
    mut.enemies.push(
      GameMother.crearEnemy({ id: 880, x: 90, y: 0, speed: 0, hp: 300, maxHp: 300 })
    );
    mut.bullets.push({
      id: 881,
      x: 84,
      y: 0,
      prevX: 70,
      prevY: 0,
      vx: 760,
      vy: 0,
      radius: 6,
      damage: 46,
      life: 1,
      pierce: 3,
      bouncesLeft: 0,
      knockback: 22,
      fromGhost: false,
      amplifiedByLens: false,
      isFireball: false,
      isFrostShard: false,
      isSplinter: false,
      hitEnemyIds: []
    });

    // Act
    engine.step(0.02, GameMother.crearInput());

    // Assert
    const target = engine.getState().enemies[0];
    expect(target.burnTimer).toBeGreaterThan(0);
    expect(target.chillTimer).toBeGreaterThan(0);
    expect(engine.getState().player.lightningHitCounter).toBe(2);
  });
});
