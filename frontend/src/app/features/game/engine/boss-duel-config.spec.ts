import {
  ALL_BOSS_DUEL_BOSS_IDS,
  ALL_BOSS_DUEL_BUILD_IDS,
  buildBossDuelSnapshot,
  isBossDuelBossId,
  isBossDuelBuildId,
  isBossDuelMode
} from './boss-duel-config';
import { UPGRADE_CATALOG } from './catalog';
import { GameEngine } from './game-engine';
import { GameMother } from '../game.mother';

describe('boss-duel-config', () => {
  it('buildBossDuelSnapshot_TodosLosJefesYBuilds_RespetaDependenciasYEscalaPorActo', () => {
    // Arrange & Act & Assert
    for (const bossId of ALL_BOSS_DUEL_BOSS_IDS) {
      for (const buildId of ALL_BOSS_DUEL_BUILD_IDS) {
        const snap = buildBossDuelSnapshot(bossId, buildId);
        const ownedIds = Object.keys(snap.upgrades) as Array<keyof typeof UPGRADE_CATALOG>;

        expect(ownedIds.length).toBe(snap.boss.upgradeCount);
        expect(snap.bossTomes.length).toBe(snap.boss.tomeCount);
        expect(snap.level).toBe(snap.boss.level);
        expect(snap.spawnSeconds).toBe(snap.boss.spawnSeconds);

        for (const id of ownedIds) {
          const def = UPGRADE_CATALOG[id];
          if (def.requiresAny) {
            expect(def.requiresAny.some((req) => (snap.upgrades[req] ?? 0) > 0)).toBe(true);
          }
        }
      }
    }
  });

  it('buildBossDuelSnapshot_JefeFinalYHibrido_ActivaSinergiasYTomos', () => {
    // Arrange & Act
    const snap = buildBossDuelSnapshot('night_herald', 'hybrid');

    // Assert
    expect(snap.synergies.length).toBeGreaterThanOrEqual(4);
    expect(snap.bossTomes.length).toBe(3);
    expect(snap.spawnSeconds).toBe(1110);
  });

  it('typeGuards_ValoresValidosEInvalidos_FiltranCorrectamente', () => {
    // Arrange & Act & Assert
    expect(isBossDuelBossId('night_herald')).toBe(true);
    expect(isBossDuelBossId('eclipse_centaur')).toBe(true);
    expect(isBossDuelBossId('fake_boss')).toBe(false);
    expect(isBossDuelBossId(null)).toBe(false);

    expect(isBossDuelBuildId('hybrid')).toBe(true);
    expect(isBossDuelBuildId('summon')).toBe(true);
    expect(isBossDuelBuildId('invalid')).toBe(false);
  });

  it('gameEngineReset_ConDueloDeJefe_PreEquipaBuildSinIntroYGanaAlDerrotarlo', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'eclipse');

    // Act 1: iniciar duelo contra el Heraldo con build Híbrido
    engine.reset('revolver', 'eclipse', { bossId: 'night_herald', buildId: 'hybrid' });
    const startState = engine.getState();
    const boss = startState.enemies.find((e) => e.isBoss);

    // Assert 1: estado limpio de práctica 1v1 sin intro ni spawns de oleada
    expect(engine.isBossDuel()).toBe(true);
    expect(boss?.bossArchetype).toBe('night_herald');
    expect(startState.enemies.length).toBe(1);
    expect(startState.player.eclipseIntroTimer).toBe(0);
    expect(startState.player.dashCharges).toBe(2);
    expect(Object.keys(startState.player.upgrades).length).toBe(26);
    expect(startState.player.bossTomes.length).toBe(3);

    // Act 2: derrotar al Jefe del duelo
    if (boss) {
      boss.hp = 1;
      (startState as { bullets: unknown[] }).bullets.push({
        id: 999,
        x: boss.x - 2,
        y: boss.y,
        prevX: boss.x - 16,
        prevY: boss.y,
        vx: 650,
        vy: 0,
        radius: 6,
        damage: 999,
        life: 1,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 0,
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: false,
        hitEnemyIds: []
      });
    }
    const sounds = engine.step(0.02, GameMother.crearInput());

    // Assert 2: pasa directo a victoria con sonido y banner de duelo superado
    expect(engine.getState().phase).toBe('victory');
    expect(sounds).toContain('victory');
    expect(engine.getState().lastSynergyBanner).toContain('DUELO SUPERADO');
  });

  it('gameEngineReset_ModoSoul_SinItemsUnSoloDashYJefeMasLento', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng([0.5]), 'revolver', 'eclipse');

    // Act
    engine.reset('revolver', 'eclipse', {
      bossId: 'eclipse_centaur',
      buildId: 'normal',
      mode: 'soul'
    });
    const st = engine.getState();
    const stats = engine.getCombatStats();
    const boss = st.enemies[0];

    // Assert
    expect(isBossDuelMode('soul')).toBe(true);
    expect(isBossDuelMode('preset')).toBe(true);
    expect(isBossDuelMode('other')).toBe(false);
    expect(engine.isSoulDuel()).toBe(true);
    expect(Object.keys(st.player.upgrades).length).toBe(0);
    expect(st.player.synergies.length).toBe(0);
    expect(st.player.bossTomes.length).toBe(0);
    expect(st.player.dashMaxCharges).toBe(1);
    expect(st.player.dashCharges).toBe(1);
    expect(st.player.maxHearts).toBe(2);
    expect(stats.dashCooldown).toBe(2.6);
    expect(boss.bossArchetype).toBe('eclipse_centaur');
    expect(boss.maxHp).toBe(5400);
  });
});
