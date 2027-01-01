import { GameMother } from '../game.mother';
import { BALANCE_LIMITS } from './combat-balance';
import { GameEngine } from './game-engine';

describe('Voto del Eclipse (Aurel y Véspera)', () => {
  it('constructor_MonedaAzarDeterminista_EligeInicialYCongelaCombateDuranteIntro', () => {
    // Arrange
    const angelEngine = new GameEngine({}, GameMother.crearRng([0.2]), 'revolver', 'eclipse');
    const demonEngine = new GameEngine({}, GameMother.crearRng([0.8]), 'revolver', 'eclipse');

    // Act 1: avanzar 1 frame durante el lanzamiento de moneda intentando moverse
    angelEngine.step(1 / 60, GameMother.crearInput({ right: true }));

    // Assert 1: el reloj y el combate quedan congelados hasta que termine la moneda (3.35s)
    expect(angelEngine.getState().player.eclipseCoinStarter).toBe('angel');
    expect(angelEngine.getState().player.eclipseForm).toBe('angel');
    expect(angelEngine.getState().player.eclipseIntroTimer).toBeLessThan(
      BALANCE_LIMITS.ECLIPSE_INTRO_SECONDS
    );
    expect(angelEngine.getState().elapsedSeconds).toBe(0);
    expect(angelEngine.getState().player.x).toBe(0);

    expect(demonEngine.getState().player.eclipseCoinStarter).toBe('demon');
    expect(demonEngine.getState().player.eclipseForm).toBe('demon');

    // Act 2: completar la intro (3.35s en pasos cortos <= 0.05s) y luego moverse
    for (let i = 0; i < 75; i++) {
      angelEngine.step(0.05, GameMother.crearInput());
    }
    angelEngine.step(1 / 60, GameMother.crearInput({ right: true }));

    // Assert 2: el combate arranca de inmediato sin perder tiempo ni posición
    expect(angelEngine.getState().player.eclipseIntroTimer).toBe(0);
    expect(angelEngine.getState().player.x).toBeGreaterThan(0);
  });

  it('dash_RelevoYPrimerImpacto_CambiaParejaYCargaVotoSoloSiAcierta', () => {
    // Arrange: empieza con Aurel (ángel) tras la moneda inicial y un enemigo al alcance
    const engine = new GameEngine({}, GameMother.crearRng([0.1]), 'revolver', 'eclipse');
    const mutable = engine.getState() as {
      player: { eclipseIntroTimer: number };
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
    };
    mutable.player.eclipseIntroTimer = 0;
    mutable.enemies.push(GameMother.crearEnemy({ id: 50, x: 90, y: 0, hp: 500, maxHp: 500 }));

    // Act 1: Dash releva hacia Véspera (demonio)
    engine.step(1 / 60, GameMother.crearInput({ dashRequested: true, aimAngle: 0 }));
    const afterSwap = engine.getState().player;

    // Assert 1: cambió a demonio y abrió ventana sin regalar voto al vacío
    expect(afterSwap.eclipseForm).toBe('demon');
    expect(afterSwap.eclipseVow).toBe(0);

    // Act 2: disparar y acertar dentro de la ventana de 2.0s
    engine.step(1 / 60, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 12; i++) {
      engine.step(1 / 60, GameMother.crearInput({ aimAngle: 0 }));
    }

    // Assert 2: primer impacto real otorga +28 de Voto y aplica marca Ceniza
    expect(engine.getState().player.eclipseVow).toBeGreaterThanOrEqual(
      BALANCE_LIMITS.ECLIPSE_VOW_SWAP_HIT
    );
    expect(engine.getState().enemies[0].demonMarkTimer).toBeGreaterThan(0);
  });

  it('applyBulletHit_MarcasCruzadas_DetonanReaccionDeParejaYVulnerabilidad', () => {
    // Arrange: enemigo ya marcado por Aurel (ángel), atacamos con Véspera (demonio)
    const engine = new GameEngine({}, GameMother.crearRng([0.8]), 'revolver', 'eclipse');
    const state = engine.getState() as {
      enemies: ReturnType<typeof GameMother.crearEnemy>[];
      player: { eclipseForm: 'angel' | 'demon'; ammo: number; eclipseIntroTimer: number };
    };
    state.player.eclipseIntroTimer = 0;
    state.player.eclipseForm = 'demon';
    state.enemies.push(
      GameMother.crearEnemy({
        id: 77,
        x: 70,
        y: 0,
        hp: 400,
        maxHp: 400,
        angelMarkTimer: 1.8
      })
    );

    // Act
    engine.step(1 / 60, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    for (let i = 0; i < 10; i++) {
      engine.step(1 / 60, GameMother.crearInput({ aimAngle: 0 }));
    }

    // Assert: consumió marca de Ángel, aplicó marca de Demonio y sumó Voto
    const e = engine.getState().enemies[0];
    expect(e.angelMarkTimer).toBe(0);
    expect(e.demonMarkTimer).toBeGreaterThan(0);
    expect(engine.getState().player.eclipseVow).toBe(BALANCE_LIMITS.ECLIPSE_VOW_CROSS_MARK);
    expect(e.hp).toBeLessThan(350);
  });

  it('votoAlCien_SeArmaYProximoDashActivaUnion180SinClonarInvocaciones', () => {
    // Arrange: equipar Espíritu Nocturno + Rebote + Perforación y Voto armado en 100
    const engine = new GameEngine({}, GameMother.crearRng([0.1]), 'revolver', 'eclipse');
    const state = engine.getState() as {
      player: {
        eclipseIntroTimer: number;
        eclipseVow: number;
        eclipseVowArmed: boolean;
        dashCharges: number;
        upgrades: Record<string, number>;
      };
      enemyBullets: {
        id: number;
        x: number;
        y: number;
        vx: number;
        vy: number;
        radius: number;
        life: number;
        fromBoss: boolean;
      }[];
      bullets: { fromEclipseTwin?: boolean; fromGhost?: boolean; bouncesLeft: number; damage: number }[];
    };
    state.player.eclipseIntroTimer = 0;
    state.player.eclipseVow = 100;
    state.player.eclipseVowArmed = true;
    state.player.upgrades['ghost_summon'] = 1;
    state.player.upgrades['ricochet'] = 1;
    state.enemyBullets.push({
      id: 1,
      x: 50,
      y: 0,
      vx: -100,
      vy: 0,
      radius: 6,
      life: 2,
      fromBoss: false
    });

    // Act 1: Dash detona Unión de 4.0s y limpia proyectiles cercanos
    engine.step(1 / 60, GameMother.crearInput({ dashRequested: true, aimAngle: 0 }));

    // Assert 1
    expect(engine.getState().player.eclipseUnionTimer).toBeCloseTo(
      BALANCE_LIMITS.ECLIPSE_UNION_DURATION - 1 / 60,
      1
    );
    expect(engine.getState().player.eclipseVowArmed).toBe(false);
    expect(engine.getState().enemyBullets.length).toBe(0);

    // Act 2: Disparar durante la Unión hacia la derecha (0 rad)
    engine.step(1 / 60, GameMother.crearInput({ firing: true, aimAngle: 0 }));
    const twinBullets = engine.getState().bullets.filter((b) => b.fromEclipseTwin);
    const frontBullets = engine.getState().bullets.filter((b) => !b.fromEclipseTwin && !b.fromGhost);

    // Assert 2: Clon dispara en paralelo opuesto (vx < 0) con 70% daño, rebote heredado y sin clonar invocación
    expect(frontBullets.length).toBe(1);
    expect(twinBullets.length).toBe(1);
    expect(twinBullets[0].vx).toBeLessThan(0);
    expect(frontBullets[0].vx).toBeGreaterThan(0);
    expect(twinBullets[0].bouncesLeft).toBe(frontBullets[0].bouncesLeft);
    expect(twinBullets[0].damage).toBe(Math.max(1, Math.round(frontBullets[0].damage * 0.7)));

    // Act 3: Agotar la Unión (10.0s)
    for (let i = 0; i < 610; i++) {
      engine.step(1 / 60, GameMother.crearInput());
    }

    // Assert 3: vuelve a enfriamiento (5.0s)
    expect(engine.getState().player.eclipseUnionTimer).toBe(0);
    expect(engine.getState().player.eclipseUnionCooldown).toBeGreaterThan(0);
  });

  it('esquivaPerfectaEnDash_SumaTreintaVotoSinSuperarCien', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.1]), 'revolver', 'eclipse');
    const state = engine.getState() as {
      player: { eclipseIntroTimer: number; eclipseVow: number; dashIframesTimer: number; dashCharges: number };
      enemyBullets: {
        id: number;
        x: number;
        y: number;
        vx: number;
        vy: number;
        radius: number;
        life: number;
        fromBoss: boolean;
      }[];
    };
    state.player.eclipseIntroTimer = 0;
    state.player.eclipseVow = 80;
    state.player.dashIframesTimer = 0.2;
    state.enemyBullets.push({
      id: 2,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 8,
      life: 1,
      fromBoss: false
    });

    // Act
    engine.step(1 / 60, GameMother.crearInput());

    // Assert
    expect(engine.getState().player.eclipseVow).toBe(100);
    expect(engine.getState().player.eclipseVowArmed).toBe(true);
  });

  it('cansancioPorNoRelevar_NoReduceDanoBaseDelArma', () => {
    // Arrange
    const freshEngine = new GameEngine({}, GameMother.crearRng([0.8]), 'revolver', 'eclipse');
    const tiredEngine = new GameEngine({}, GameMother.crearRng([0.8]), 'revolver', 'eclipse');
    const tiredMutable = tiredEngine.getState() as {
      player: { eclipseStanceTime: number };
    };
    tiredMutable.player.eclipseStanceTime = 14;

    // Act
    const freshDmg = freshEngine.getCombatStats().damage;
    const tiredDmg = tiredEngine.getCombatStats().damage;

    // Assert
    expect(tiredDmg).toBe(freshDmg);
  });

  it('constructor_HeroeEclipse_ArrancaConDosCargasDeDashPermanentesYCooldownPropio', () => {
    // Arrange
    const eclipseEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'eclipse');
    const mageEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'mage');
    const mageStepEngine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'mage');
    (mageStepEngine.getState() as { player: { bossTomes: string[] } }).player.bossTomes = [
      'spectral_step'
    ];

    // Act
    const eclStats = eclipseEngine.getCombatStats();
    const mageStats = mageEngine.getCombatStats();
    const mageStepStats = mageStepEngine.getCombatStats();

    // Assert
    expect(eclipseEngine.getState().player.dashCharges).toBe(2);
    expect(eclipseEngine.getState().player.dashMaxCharges).toBe(2);
    expect(eclStats.dashMaxCharges).toBe(2);
    expect(eclStats.dashCooldown).toBe(BALANCE_LIMITS.ECLIPSE_DASH_COOLDOWN);
    expect(mageStats.dashMaxCharges).toBe(1);
    expect(mageStepStats.dashCooldown).toBe(BALANCE_LIMITS.DASH_TWO_CHARGE_COOLDOWN);
  });
});
