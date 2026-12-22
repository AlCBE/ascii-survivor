import { GameMother } from '../game.mother';
import { UpgradeBranchId, UpgradeId } from '../models/game.models';
import { ALL_BOSS_TOME_IDS } from './boss-tome-system';
import {
  ALL_BRANCH_IDS,
  ALL_UPGRADE_IDS,
  ALL_WEAPON_IDS,
  SYNERGY_CATALOG,
  UPGRADE_CATALOG,
  WEAPON_CATALOG
} from './catalog';
import {
  BALANCE_LIMITS,
  WEAPON_DPS_CORRIDORS,
  calculateElementalDamage,
  calculateEnemyHpScale,
  calculateSustainedWeaponDps,
  calculateXpToNextLevel,
  resolveChillSpeedFactor
} from './combat-balance';
import { GameEngine } from './game-engine';
import { calculateCombatStats } from './stats-calculator';

describe('Balance Invariants (GAME_BALANCE_GUIDE)', () => {
  it('calculateSustainedWeaponDps_TodasLasArmas_CaenDentroDeSuCorredorDeBalance', () => {
    // Arrange & Act & Assert
    for (const weaponId of ALL_WEAPON_IDS) {
      const weapon = WEAPON_CATALOG[weaponId];
      const dps = calculateSustainedWeaponDps(weapon);
      const corridor = WEAPON_DPS_CORRIDORS[weapon.role];

      expect(dps).toBeGreaterThanOrEqual(corridor.min);
      expect(dps).toBeLessThanOrEqual(corridor.max);
      expect(weapon.passiveName.length).toBeGreaterThan(0);
    }
  });

  it('SYNERGY_CATALOG_GrafoDeDoceSinergias_UsaSoloT1T2SinParesDuplicadosYConectaDiezRamas', () => {
    // Arrange
    const branchAppearances = new Map<UpgradeBranchId, number>();
    const branchPairs = new Set<string>();
    for (const b of ALL_BRANCH_IDS) {
      branchAppearances.set(b, 0);
    }

    // Act
    for (const syn of SYNERGY_CATALOG) {
      const [aId, bId] = syn.requires;
      const aDef = UPGRADE_CATALOG[aId];
      const bDef = UPGRADE_CATALOG[bId];

      // Assert: ninguna sinergia exige un T3 y siempre une 2 ramas distintas
      expect(aDef.tier).toBeLessThanOrEqual(2);
      expect(bDef.tier).toBeLessThanOrEqual(2);
      expect(aDef.branch).not.toBe(bDef.branch);

      const pairKey = [aDef.branch, bDef.branch].sort().join('+');
      expect(branchPairs.has(pairKey)).toBe(false);
      branchPairs.add(pairKey);

      branchAppearances.set(aDef.branch, (branchAppearances.get(aDef.branch) ?? 0) + 1);
      branchAppearances.set(bDef.branch, (branchAppearances.get(bDef.branch) ?? 0) + 1);
    }

    // Assert: 13 ramas, 52 cartas, 18 sinergias y cada rama participa en al menos 2 sinergias
    expect(ALL_BRANCH_IDS.length).toBe(13);
    expect(ALL_UPGRADE_IDS.length).toBe(52);
    expect(SYNERGY_CATALOG.length).toBe(18);
    for (const branch of ALL_BRANCH_IDS) {
      expect(branchAppearances.get(branch)).toBeGreaterThanOrEqual(2);
    }
  });

  it('calculateCombatStats_TodosLosCastigosYPactosActivos_RespetaPisosDurosSeguros', () => {
    // Arrange: apilar TODOS los trade-offs negativos + TODOS los Pactos Malditos a la vez
    const penaltyUpgrades: Partial<Record<UpgradeId, number>> = {
      crystal_edge: 1,
      heavy_cannon: 1,
      cold_blood: 1,
      glass_heart: 1,
      frenzy_trigger: 1,
      chaos_ricochet: 1,
      short_salvo: 1,
      relentless_hail: 1,
      double_shot: 1
    };

    // Act & Assert
    for (const weaponId of ALL_WEAPON_IDS) {
      const weapon = WEAPON_CATALOG[weaponId];
      const stats = calculateCombatStats(weaponId, penaltyUpgrades, 4, {
        isMoving: true,
        isFullHp: false,
        synergies: SYNERGY_CATALOG.map((s) => s.id),
        bossTomes: [...ALL_BOSS_TOME_IDS]
      });

      expect(stats.maxHearts).toBe(1);
      expect(stats.magazineSize).toBeGreaterThanOrEqual(1);
      expect(stats.damage).toBeGreaterThanOrEqual(
        Math.max(1, Math.round(weapon.damage * BALANCE_LIMITS.MIN_DAMAGE_MULTIPLIER))
      );
      expect(1 / stats.fireInterval).toBeGreaterThanOrEqual(
        BALANCE_LIMITS.MIN_FIRE_RATE_PER_SECOND - 0.01
      );
      expect(stats.reloadTime).toBeGreaterThanOrEqual(BALANCE_LIMITS.MIN_RELOAD_TIME_SECONDS);
      expect(stats.dashCooldown).toBeGreaterThanOrEqual(BALANCE_LIMITS.DASH_MIN_COOLDOWN);
      expect(stats.lightRadius).toBeGreaterThanOrEqual(BALANCE_LIMITS.MIN_LIGHT_RADIUS);
      expect(stats.firingMoveFactor).toBeGreaterThanOrEqual(BALANCE_LIMITS.MIN_FIRING_MOVE_FACTOR);
      expect(stats.moveSpeed).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_PLAYER_MOVE_SPEED);
      expect(stats.bounces).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_PLAYER_BOUNCES);
      expect(stats.bulletRadius).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_PLAYER_BULLET_RADIUS);
      expect(stats.spreadRad).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_PLAYER_BULLET_SPREAD_RAD);
    }
  });

  it('calculateCombatStats_TodasLasMejorasYMiniCargador_RespetaHardCapsDeVelocidadYRecarga', () => {
    // Arrange
    const allUpgrades: Partial<Record<UpgradeId, number>> = {};
    for (const id of ALL_UPGRADE_IDS) {
      allUpgrades[id] = 1;
    }

    // Act & Assert
    for (const weaponId of ALL_WEAPON_IDS) {
      const stats = calculateCombatStats(weaponId, allUpgrades, 4, {
        freshClipActive: true,
        generatorActive: true,
        empoweredMagActive: true,
        shieldActive: true,
        isMoving: true,
        synergies: SYNERGY_CATALOG.map((s) => s.id)
      });

      expect(stats.reloadTime).toBeGreaterThanOrEqual(BALANCE_LIMITS.MIN_RELOAD_TIME_SECONDS);
      expect(stats.moveSpeed).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_PLAYER_MOVE_SPEED);
      expect(stats.magazineSize).toBeGreaterThanOrEqual(1);
    }
  });

  it('resolveChillSpeedFactor_EscarchaEnComunesYJefes_NuncaSuperaTopesDuros', () => {
    // Arrange & Act
    const commonBase = resolveChillSpeedFactor(2, false, false);
    const commonMax = resolveChillSpeedFactor(2, false, true);
    const bossMax = resolveChillSpeedFactor(0.8, true, true);
    const unchilled = resolveChillSpeedFactor(0, true, true);

    // Assert
    expect(1 - commonBase).toBeCloseTo(0.45, 2);
    expect(1 - commonMax).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_COMMON_CHILL_SLOW + 0.001);
    expect(1 - bossMax).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_BOSS_CHILL_SLOW + 0.001);
    expect(unchilled).toBe(1);
  });

  it('calculateElementalDamage_EscopetaYBallestaVsSmg_NoPenalizaArmasMultiPerdigon', () => {
    // Arrange
    const shotgunStats = calculateCombatStats('shotgun', {});
    const smgStats = calculateCombatStats('smg', {});
    const crossbowStats = calculateCombatStats('crossbow', {});

    // Act
    const shgBolt = calculateElementalDamage(20, shotgunStats.totalShotDamage, 0.2, 28);
    const smgBolt = calculateElementalDamage(20, smgStats.totalShotDamage, 0.2, 28);
    const xbwBolt = calculateElementalDamage(20, crossbowStats.totalShotDamage, 0.2, 28);

    // Assert: la Escopeta no queda por debajo del SMG gracias a totalShotDamage + base propia
    expect(shgBolt).toBeGreaterThanOrEqual(smgBolt);
    expect(xbwBolt).toBeGreaterThanOrEqual(smgBolt);
  });

  it('calculateEnemyHpScale_CurvaPolinomicaSuave_CumpleHitosPorMinuto', () => {
    // Arrange & Act
    const min0 = calculateEnemyHpScale(0);
    const min5 = calculateEnemyHpScale(300);
    const min10 = calculateEnemyHpScale(600);
    const min20 = calculateEnemyHpScale(1200);

    // Assert
    expect(min0).toBeCloseTo(1, 2);
    expect(min5).toBeCloseTo(2.55, 2);
    expect(min10).toBeCloseTo(5.0, 2);
    expect(min20).toBeCloseTo(12.6, 2);
  });

  it('step_MultiplesTiradoresActivos_RespetaTopeDeBalasSinDisparosAQuemarropa', () => {
    // Arrange 1: tirador aislado a quemarropa (80px < 115px) NO debe telegrafiar ni disparar
    const closeEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const closeMutable = closeEngine.getState() as { enemies: unknown[] };
    closeMutable.enemies.push(
      GameMother.crearEnemy({ id: 1, kind: 'eyebat', x: 80, y: 0, speed: 0, shootTimer: 0.01 })
    );
    for (let i = 0; i < 25; i++) {
      closeEngine.step(0.04, GameMother.crearInput());
    }
    expect(closeEngine.getState().enemyBullets.length).toBe(0);
    expect(closeEngine.getState().enemies[0].shootTelegraphTimer).toBe(0);

    // Arrange 2: 12 cultistas en rango justo (200px) querrían disparar 36 balas si no hubiera tope
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as { enemies: unknown[] };
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      mutable.enemies.push(
        GameMother.crearEnemy({
          id: 10 + i,
          kind: 'cultist',
          x: Math.cos(a) * 200,
          y: Math.sin(a) * 200,
          speed: 0,
          shootTimer: 0.01
        })
      );
    }

    // Act: avanzar 3 segundos
    for (let i = 0; i < 60; i++) {
      engine.step(0.05, GameMother.crearInput());
    }

    // Assert: nunca se excede MAX_COMMON_ENEMY_BULLETS (16)
    const commonBullets = engine.getState().enemyBullets.filter((b) => !b.fromBoss);
    expect(commonBullets.length).toBeLessThanOrEqual(BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS);
  });

  it('damagePlayer_ConBalasEnemigasCercanas_LimpiaProyectilesDentroDe140Px', () => {
    // Arrange
    const engine = new GameEngine({ startingHearts: 4 }, GameMother.crearRng([0.5]), 'revolver');
    const mutable = engine.getState() as {
      enemies: unknown[];
      enemyBullets: unknown[];
    };
    mutable.enemies.push(GameMother.crearEnemy({ id: 900, x: 0, y: 0, hp: 999 }));
    mutable.enemyBullets.push(
      { id: 1, x: 50, y: 0, vx: 0, vy: 0, radius: 6, life: 3, fromBoss: false },
      { id: 2, x: 300, y: 0, vx: 0, vy: 0, radius: 6, life: 3, fromBoss: false }
    );

    // Act
    engine.step(0.02, GameMother.crearInput());

    // Assert: la bala a 50px fue limpiada; la lejana a 300px permanece
    expect(engine.getState().player.hearts).toBe(3);
    expect(engine.getState().enemyBullets.length).toBe(1);
    expect(engine.getState().enemyBullets[0].id).toBe(2);
  });

  it('calculateXpToNextLevel_CurvaDosTramos_ArrancaAgilYAcotaNivelFinalEn20Min', () => {
    // Arrange & Act
    const lvl1 = calculateXpToNextLevel(1);
    let cumToLvl10 = 0;
    let cumToLvl25 = 0;
    let cumToLvl40 = 0;
    let previous = 0;

    for (let level = 1; level <= 40; level++) {
      const req = calculateXpToNextLevel(level);
      expect(req).toBeGreaterThan(previous);
      previous = req;
      if (level < 10) cumToLvl10 += req;
      if (level < 25) cumToLvl25 += req;
      if (level < 40) cumToLvl40 += req;
    }

    // Assert: arranque rápido (Nvl 2 en ~15s), Nvl 10 ágil, Nvl 25 en presupuesto 4-Jefes (~50-95k XP) y Nvl 40 inalcanzable
    expect(lvl1).toBeLessThanOrEqual(16);
    expect(cumToLvl10).toBeLessThan(1500);
    expect(cumToLvl25).toBeGreaterThanOrEqual(50_000);
    expect(cumToLvl25).toBeLessThanOrEqual(95_000);
    expect(cumToLvl40).toBeGreaterThan(300_000);
  });
});
