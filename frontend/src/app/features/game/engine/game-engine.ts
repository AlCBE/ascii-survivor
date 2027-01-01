import {
  BulletState,
  DAWN_PALETTE,
  DEFAULT_GAME_CONFIG,
  EclipseForm,
  EffectiveCombatStats,
  EnemyState,
  GameConfig,
  GameSoundEvent,
  GameState,
  HeroId,
  InputState,
  PrimaryWeaponId,
  Rng,
  UpgradeId
} from '../models/game.models';
import { BossDuelConfig, buildBossDuelSnapshot } from './boss-duel-config';
import {
  BOSS_DEFINITIONS_BY_ID,
  BOSS_SCHEDULE
} from './boss-patterns';
import {
  updateActiveFireHurricanes as updateActiveFireHurricanesState,
  updateFireTrailsAndRootZones as updateFireTrailsAndRootZonesState,
  updateVortexAndFrostZones as updateVortexAndFrostZonesState
} from './arena-zones-system';
import {
  applyBurn as applyBurnState,
  applyChill as applyChillState,
  updateBullets as updateBulletsState
} from './bullet-collision-system';
import {
  relocateFarEnemy as relocateFarEnemyState,
  resolvePredatorEchoMultiplier as resolvePredatorEchoMultiplierState,
  tickEnemyStatuses as tickEnemyStatusesState,
  updateBossBehavior as updateBossBehaviorState,
  updateFairRangedEnemyAttack as updateFairRangedEnemyAttackState,
  updateHazardZones as updateHazardZonesState
} from './enemy-ai-system';
import { applyBossTomeOption } from './boss-tome-system';
import { SYNERGY_CATALOG, UPGRADE_CATALOG, WEAPON_CATALOG } from './catalog';
import {
  BALANCE_LIMITS,
  calculateElementalDamage,
  calculateXpToNextLevel,
  resolveChillSpeedFactor
} from './combat-balance';
import {
  addEclipseVow as addEclipseVowState,
  handleEclipseDash as handleEclipseDashState,
  tickEclipseTimers as tickEclipseTimersState
} from './eclipse-hero-system';
import {
  addShake as addShakeState,
  clearEnemyBulletsInRadius as clearEnemyBulletsInRadiusState,
  compactFloatingTexts,
  compactLightningArcs,
  compactParticles,
  compactShockwaves,
  findNearestEnemy as findNearestEnemyState,
  pushPlayerBullet as pushPlayerBulletState,
  spawnFloatingText as spawnFloatingTextState,
  spawnParticles as spawnParticlesState
} from './engine-effects';
import {
  computeLightningDamage as computeLightningDamageState,
  triggerLightningBurst as triggerLightningBurstState,
  updatePassiveStorm as updatePassiveStormState
} from './lightning-system';
import {
  mergeOverflowGem as mergeOverflowGemState,
  updateChests as updateChestsState,
  updateGems as updateGemsState
} from './loot-system';
import { updateMageElementalCycle as updateMageElementalCycleState } from './mage-elemental-system';
import { updateSummons as updateSummonsState } from './summons-system';
import { updateWeaponAndReload as updateWeaponAndReloadState } from './weapon-fire-system';
import { calculateCombatStats } from './stats-calculator';
import { applyUpgradeOption, generateUpgradeOptions } from './upgrade-system';
import {
  createEnemyForWave,
  createEnemyWithKind,
  getHoundPackSize,
  getSpawnIntervalSeconds,
  isRangedEnemyKind
} from './wave-spawner';

export class GameEngine {
  private readonly config: GameConfig;
  private readonly rng: Rng;
  private state: GameState;
  private shieldKillsCounter = 0;
  private shieldReductionUsed = 0;
  private activeDuel: BossDuelConfig | null = null;

  constructor(
    config: Partial<GameConfig> = {},
    rng: Rng = { next: () => Math.random() },
    startingWeapon: PrimaryWeaponId = 'revolver',
    startingHero: HeroId = 'mage'
  ) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.rng = rng;
    this.state = this.createInitialState(startingWeapon, startingHero);
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  getCombatStats(): EffectiveCombatStats {
    const p = this.state.player;
    const isMoving = Math.hypot(p.vx, p.vy) > 25;
    return calculateCombatStats(p.weaponId, p.upgrades, this.config.startingHearts, {
      freshClipActive: p.freshClipTimer > 0,
      generatorActive: p.generatorTimer > 0,
      empoweredMagActive: p.empoweredMagShots > 0,
      shieldActive: p.holyShieldReady,
      glassAegisBoostActive: p.glassAegisBoostTimer > 0,
      dashPerfectBuffActive: p.dashPerfectBuffTimer > 0,
      isMoving,
      isFullHp: p.hearts >= p.maxHearts,
      synergies: p.synergies,
      bossTomes: p.bossTomes,
      heroId: p.heroId,
      soulDuel: this.isSoulDuel()
    });
  }

  isBossDuel(): boolean {
    return this.activeDuel !== null;
  }

  isSoulDuel(): boolean {
    return this.activeDuel?.mode === 'soul';
  }

  getActiveDuel(): BossDuelConfig | null {
    return this.activeDuel;
  }

  reset(
    startingWeapon: PrimaryWeaponId = 'revolver',
    startingHero: HeroId = 'mage',
    duel: BossDuelConfig | null = null
  ): void {
    this.shieldKillsCounter = 0;
    this.shieldReductionUsed = 0;
    this.activeDuel = duel;
    this.state = this.createInitialState(startingWeapon, startingHero);
    if (duel) {
      this.applyBossDuelSetup(duel);
    }
  }

  private applyBossDuelSetup(duel: BossDuelConfig): void {
    const isSoul = duel.mode === 'soul';
    const snap = buildBossDuelSnapshot(duel.bossId, duel.buildId);
    const p = this.state.player;
    this.state.elapsedSeconds = isSoul ? 0 : snap.spawnSeconds;
    this.state.remainingSeconds = isSoul
      ? this.config.stageDurationSeconds
      : Math.max(60, this.config.stageDurationSeconds - snap.spawnSeconds);
    p.level = isSoul ? 1 : snap.level;
    p.xp = 0;
    p.xpToNext = calculateXpToNextLevel(p.level);
    p.upgrades = isSoul ? {} : { ...snap.upgrades };
    p.synergies = isSoul ? [] : [...snap.synergies];
    p.bossTomes = isSoul ? [] : [...snap.bossTomes];
    p.eclipseIntroTimer = 0;

    const stats = this.getCombatStats();
    p.maxHearts = stats.maxHearts;
    p.hearts = stats.maxHearts;
    p.maxAmmo = stats.magazineSize;
    p.ammo = stats.magazineSize;
    p.reloadDuration = stats.reloadTime;
    p.holyShieldReady = Boolean(p.upgrades.holy_shield);
    p.dashMaxCharges = stats.dashMaxCharges;
    p.dashCharges = stats.dashMaxCharges;

    this.state.spawnTimer = Number.POSITIVE_INFINITY;
    this.state.nextBossAtSeconds = Number.POSITIVE_INFINITY;
    const boss = createEnemyForWave(
      this.state.nextEntityId++,
      isSoul ? 0 : snap.spawnSeconds,
      p.x,
      p.y,
      p.level,
      this.rng,
      true,
      0,
      snap.boss.id
    );
    if (isSoul) {
      boss.maxHp = snap.boss.soulHp;
      boss.hp = snap.boss.soulHp;
      boss.speed = Math.round(boss.speed * BALANCE_LIMITS.SOUL_BULLET_TIME_SCALE);
    }
    boss.x = p.x + 260;
    boss.y = p.y;
    this.state.enemies.push(boss);
    this.state.lastSynergyBanner = isSoul
      ? `DUELO SOUL: ${snap.boss.name}`
      : `DUELO: ${snap.boss.name}`;
    this.state.synergyBannerTimer = 2.8;
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
    }
  }

  rerollUpgrades(): boolean {
    const p = this.state.player;
    if (this.state.phase !== 'level_up' || p.rerollsLeft <= 0) {
      return false;
    }

    const previousIds = this.state.pendingUpgrades.map((opt) => opt.id);
    const optionCount = this.getCombatStats().levelUpOptionCount;
    p.rerollsLeft -= 1;
    this.state.pendingUpgrades = generateUpgradeOptions(p, this.rng, optionCount, previousIds);
    return true;
  }

  chooseUpgrade(optionId: string): boolean {
    if (this.state.phase !== 'level_up') {
      return false;
    }

    const option = this.state.pendingUpgrades.find((opt) => opt.id === optionId);
    if (!option) {
      return false;
    }

    const unlockedSynergy = applyUpgradeOption(
      this.state.player,
      option,
      this.config.startingHearts
    );
    if (unlockedSynergy) {
      const def = SYNERGY_CATALOG.find((s) => s.id === unlockedSynergy);
      this.state.lastSynergyBanner = def ? `SINERGIA: ${def.name}` : null;
      this.state.synergyBannerTimer = 3.5;
    }

    this.state.pendingUpgrades = [];
    this.state.phase = 'playing';
    return true;
  }

  chooseChestOption(optionId: string): boolean {
    if (this.state.phase !== 'chest') {
      return false;
    }

    const option = this.state.pendingChestOptions.find((opt) => opt.id === optionId);
    if (!option) {
      return false;
    }

    const result = applyBossTomeOption(
      this.state.player,
      option,
      this.rng,
      this.config.startingHearts
    );

    if (result.magnetizeAllGems) {
      for (const gem of this.state.gems) {
        gem.magnetized = true;
      }
    }

    if (result.unlockedSynergy) {
      const def = SYNERGY_CATALOG.find((s) => s.id === result.unlockedSynergy);
      this.state.lastSynergyBanner = def ? `SINERGIA: ${def.name}` : null;
      this.state.synergyBannerTimer = 3.5;
    } else {
      this.state.lastSynergyBanner = `${result.tome.categoryLabel}: ${result.tome.name}`;
      this.state.synergyBannerTimer = 3.0;
    }

    this.state.pendingChestOptions = [];
    this.state.lastChestReward = null;
    this.state.phase = 'playing';
    return true;
  }

  closeChestModal(): void {
    if (this.state.phase === 'chest') {
      this.state.pendingChestOptions = [];
      this.state.lastChestReward = null;
      this.state.phase = 'playing';
    }
  }

  step(dt: number, input: InputState): GameSoundEvent[] {
    if (this.state.phase !== 'playing') {
      return [];
    }

    let safeDt = Math.min(0.05, Math.max(0, dt));
    // Congela el combate durante la moneda inicial 50/50 de Voto del Eclipse (cero daño y reloj quieto)
    if (this.state.player.heroId === 'eclipse' && this.state.player.eclipseIntroTimer > 0) {
      this.state.player.eclipseIntroTimer = Math.max(0, this.state.player.eclipseIntroTimer - safeDt);
      return [];
    }
    if (this.state.bossHitStopTimer > 0) {
      this.state.bossHitStopTimer = Math.max(0, this.state.bossHitStopTimer - safeDt);
      safeDt *= 0.25;
    }
    if (this.state.bossRespiteTimer > 0) {
      this.state.bossRespiteTimer = Math.max(0, this.state.bossRespiteTimer - safeDt);
    }
    const sounds: GameSoundEvent[] = [];

    this.tickPlayerTimers(safeDt);
    const stats = this.getCombatStats();
    this.tickDashRecharge(safeDt, stats);

    this.state.elapsedSeconds += safeDt;
    this.state.remainingSeconds = Math.max(
      0,
      this.config.stageDurationSeconds - this.state.elapsedSeconds
    );

    if (this.state.remainingSeconds <= 0) {
      this.state.phase = 'victory';
      sounds.push('victory');
      return sounds;
    }

    this.updatePlayerMovementAndAim(safeDt, input, stats);
    this.updateWeaponAndReload(safeDt, input, stats, sounds);
    this.updateMageElementalCycle(safeDt, stats, sounds);
    this.updatePassiveStorm(safeDt, stats, sounds);
    this.updateSummons(safeDt, stats, sounds);
    this.updateVortexAndFrostZones(safeDt, stats);
    this.updateFireTrailsAndRootZones(safeDt, stats);
    this.updateSpawning(safeDt);
    this.updateBullets(safeDt, stats, sounds);
    this.updateEnemies(safeDt, stats, sounds);
    this.updateHazardZones(safeDt, sounds);
    this.updateActiveFireHurricanes(safeDt);
    this.updateEnemyBullets(safeDt, sounds);
    this.updateGems(safeDt, stats, sounds);
    this.updateChests(sounds);
    this.updateCameraAndEffects(safeDt, Boolean(input.disableCameraLookAhead));

    return sounds;
  }

  private hasUpgrade(id: UpgradeId): boolean {
    return (this.state.player.upgrades[id] ?? 0) > 0;
  }

  private createInitialState(weaponId: PrimaryWeaponId, heroId: HeroId): GameState {
    const weapon = WEAPON_CATALOG[weaponId];
    const starter: EclipseForm =
      heroId === 'eclipse' && this.rng.next() < 0.5 ? 'angel' : 'demon';
    return {
      phase: 'playing',
      elapsedSeconds: 0,
      remainingSeconds: this.config.stageDurationSeconds,
      cameraX: 0,
      cameraY: 0,
      shakeIntensity: 0,
      player: {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        aimAngle: 0,
        recoil: 0,
        muzzleFlashTimer: 0,
        walkPhase: 0,
        hearts: this.config.startingHearts,
        maxHearts: this.config.startingHearts,
        invulnerableTimer: 0,
        dashCharges: heroId === 'eclipse' ? 2 : 1,
        dashMaxCharges: heroId === 'eclipse' ? 2 : 1,
        dashCooldown: 0,
        dashTimer: 0,
        dashIframesTimer: 0,
        dashDirX: 1,
        dashDirY: 0,
        dashPerfectBuffTimer: 0,
        weaponId,
        heroId,
        mageElementTimer: BALANCE_LIMITS.MAGE_ELEMENT_INTERVAL,
        lastMageElement: null,
        pendingMageElement: null,
        eclipseForm: starter,
        eclipseCoinStarter: starter,
        eclipseIntroTimer: heroId === 'eclipse' ? BALANCE_LIMITS.ECLIPSE_INTRO_SECONDS : 0,
        eclipseStanceTime: 0,
        eclipseSwapWindowTimer: 0,
        eclipseSwapRewardClaimed: false,
        eclipseVow: 0,
        eclipseVowArmed: false,
        eclipseUnionTimer: 0,
        eclipseUnionCooldown: 0,
        eclipseAngelTime: 0,
        eclipseDemonTime: 0,
        eclipseCrossProcCooldown: 0,
        ammo: weapon.magazineSize,
        maxAmmo: weapon.magazineSize,
        isReloading: false,
        reloadTimer: 0,
        reloadDuration: weapon.reloadTime,
        fireCooldown: 0,
        shotsFired: 0,
        reloadsCompleted: 0,
        empoweredMagShots: 0,
        aceIgnitionTimer: 0,
        rerollsLeft: this.config.baseRerolls + weapon.startingRerollsBonus,
        freshClipTimer: 0,
        generatorTimer: 0,
        holyShieldReady: false,
        holyShieldCooldown: 0,
        fireKillsForHeal: 0,
        fireHealCooldown: 0,
        lightningHitCounter: 0,
        chainLightningCooldown: 0,
        sparkCooldown: 0,
        energizedCooldown: 0,
        fireballCooldown: 0,
        lastStandCooldown: 0,
        passiveStormTimer: BALANCE_LIMITS.PASSIVE_STORM_INTERVAL,
        glacialStepTimer: 0.7,
        glassAegisBoostTimer: 0,
        xp: 0,
        xpToNext: calculateXpToNextLevel(1),
        level: 1,
        kills: 0,
        gold: 0,
        upgrades: {},
        synergies: [],
        bossTomes: [],
        bossChestsOpened: 0,
        bossPactsOfferedCount: 0,
        ghostAngle: 0,
        ghostCooldown: 0.5,
        scytheAngle: 0,
        lensAngle: 0.8,
        babyDragonAngle: 2.2,
        babyDragonCooldown: 0.5,
        daggerAngle: 1.4,
        daggerCooldown: 0.5,
        thornSeedCooldown: 0,
        nightJungleCooldown: 0,
        reboundEchoCooldown: 0,
        spectralHarvestCooldown: 0
      },
      enemies: [],
      bullets: [],
      enemyBullets: [],
      vortices: [],
      frostZones: [],
      fireTrails: [],
      rootZones: [],
      hazardZones: [],
      lightningArcs: [],
      shockwaves: [],
      gems: [],
      chests: [],
      particles: [],
      floatingTexts: [],
      pendingUpgrades: [],
      pendingChestOptions: [],
      lastChestReward: null,
      lastSynergyBanner: null,
      synergyBannerTimer: 0,
      spawnTimer: 0.35,
      enemyFireDirectorCooldown: 0,
      nextBossAtSeconds:
        this.config.bossIntervalSeconds === DEFAULT_GAME_CONFIG.bossIntervalSeconds
          ? BOSS_SCHEDULE[0].spawnSeconds
          : this.config.bossIntervalSeconds,
      bossScheduleIndex: 0,
      bossRespiteTimer: 0,
      bossHitStopTimer: 0,
      nextEntityId: 1
    };
  }

  private tickPlayerTimers(dt: number): void {
    const p = this.state.player;
    if (p.invulnerableTimer > 0) p.invulnerableTimer = Math.max(0, p.invulnerableTimer - dt);
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);
    if (p.dashIframesTimer > 0) p.dashIframesTimer = Math.max(0, p.dashIframesTimer - dt);
    if (p.dashPerfectBuffTimer > 0) {
      p.dashPerfectBuffTimer = Math.max(0, p.dashPerfectBuffTimer - dt);
    }
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 28);
    if (p.muzzleFlashTimer > 0) p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    if (p.aceIgnitionTimer > 0) p.aceIgnitionTimer = Math.max(0, p.aceIgnitionTimer - dt);
    if (p.freshClipTimer > 0) p.freshClipTimer = Math.max(0, p.freshClipTimer - dt);
    if (p.generatorTimer > 0) p.generatorTimer = Math.max(0, p.generatorTimer - dt);
    if (p.fireHealCooldown > 0) p.fireHealCooldown = Math.max(0, p.fireHealCooldown - dt);
    if (p.chainLightningCooldown > 0) {
      p.chainLightningCooldown = Math.max(0, p.chainLightningCooldown - dt);
    }
    if (p.sparkCooldown > 0) p.sparkCooldown = Math.max(0, p.sparkCooldown - dt);
    if (p.energizedCooldown > 0) p.energizedCooldown = Math.max(0, p.energizedCooldown - dt);
    if (p.fireballCooldown > 0) p.fireballCooldown = Math.max(0, p.fireballCooldown - dt);
    if (p.lastStandCooldown > 0) p.lastStandCooldown = Math.max(0, p.lastStandCooldown - dt);
    if (p.glassAegisBoostTimer > 0) {
      p.glassAegisBoostTimer = Math.max(0, p.glassAegisBoostTimer - dt);
    }
    if (p.thornSeedCooldown > 0) p.thornSeedCooldown = Math.max(0, p.thornSeedCooldown - dt);
    if (p.nightJungleCooldown > 0) {
      p.nightJungleCooldown = Math.max(0, p.nightJungleCooldown - dt);
    }
    if (p.reboundEchoCooldown > 0) {
      p.reboundEchoCooldown = Math.max(0, p.reboundEchoCooldown - dt);
    }
    if (p.spectralHarvestCooldown > 0) {
      p.spectralHarvestCooldown = Math.max(0, p.spectralHarvestCooldown - dt);
    }
    this.tickEclipseTimers(dt);
    if (this.state.enemyFireDirectorCooldown > 0) {
      this.state.enemyFireDirectorCooldown = Math.max(0, this.state.enemyFireDirectorCooldown - dt);
    }

    if (this.hasUpgrade('holy_shield') && !p.holyShieldReady) {
      p.holyShieldCooldown = Math.max(0, p.holyShieldCooldown - dt);
      if (p.holyShieldCooldown <= 0) {
        p.holyShieldReady = true;
      }
    }
  }

  private tickDashRecharge(dt: number, stats: EffectiveCombatStats): void {
    const p = this.state.player;
    p.dashMaxCharges = stats.dashMaxCharges;
    if (p.dashCharges >= p.dashMaxCharges) {
      p.dashCooldown = 0;
      return;
    }
    if (p.dashCooldown <= 0) {
      p.dashCooldown = stats.dashCooldown;
    }
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashCooldown <= 0) {
      p.dashCharges += 1;
      if (p.dashCharges < p.dashMaxCharges) {
        p.dashCooldown = stats.dashCooldown;
      }
    }
  }

  private tryTriggerDash(ix: number, iy: number, stats: EffectiveCombatStats): void {
    const p = this.state.player;
    if (p.dashCharges <= 0 || p.dashTimer > 0) {
      return;
    }
    const dirLen = Math.hypot(ix, iy);
    p.dashDirX = dirLen > 0.05 ? ix / dirLen : Math.cos(p.aimAngle);
    p.dashDirY = dirLen > 0.05 ? iy / dirLen : Math.sin(p.aimAngle);
    p.dashCharges -= 1;
    if (p.dashCooldown <= 0) {
      p.dashCooldown = stats.dashCooldown;
    }
    p.dashTimer = BALANCE_LIMITS.DASH_DURATION;
    p.dashIframesTimer = BALANCE_LIMITS.DASH_IFRAMES;

    const endX = p.x + p.dashDirX * (BALANCE_LIMITS.DASH_SPEED * BALANCE_LIMITS.DASH_DURATION);
    const endY = p.y + p.dashDirY * (BALANCE_LIMITS.DASH_SPEED * BALANCE_LIMITS.DASH_DURATION);
    this.spawnParticles(p.x, p.y, DAWN_PALETTE.cream, 6, 120);
    this.state.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 8,
      maxRadius: 34,
      color: DAWN_PALETTE.cream,
      life: 0.18,
      maxLife: 0.18
    });

    // Ecos elementales automáticos del Dash (0 cartas extra, premia tu build actual)
    if (stats.hasFire) {
      if (this.state.fireTrails.length >= BALANCE_LIMITS.MAX_FIRE_TRAIL_SEGMENTS) {
        this.state.fireTrails.shift();
      }
      this.state.fireTrails.push({
        id: this.state.nextEntityId++,
        bulletId: -1,
        x1: p.x,
        y1: p.y,
        x2: endX,
        y2: endY,
        halfWidth: BALANCE_LIMITS.FIRE_TRAIL_HALF_WIDTH,
        life: BALANCE_LIMITS.FIRE_TRAIL_DURATION,
        maxLife: BALANCE_LIMITS.FIRE_TRAIL_DURATION
      });
    }
    if (stats.hasFrost) {
      if (this.state.frostZones.length >= BALANCE_LIMITS.MAX_FROST_ZONES) {
        this.state.frostZones.shift();
      }
      this.state.frostZones.push({
        x: p.x,
        y: p.y,
        radius: 48,
        life: 2.0,
        maxLife: 2.0
      });
    }
    if (stats.hasLightning) {
      const boltDmg = this.computeLightningDamage(stats, 0.75);
      this.triggerLightningBurst(p.x, p.y, 1, boltDmg, stats, []);
    }

    if (p.heroId === 'eclipse') {
      this.handleEclipseDash();
    }
  }

  private tickEclipseTimers(dt: number): void {
    tickEclipseTimersState(this.state, dt);
  }

  private handleEclipseDash(): void {
    handleEclipseDashState(this.state);
  }

  private addEclipseVow(amount: number): void {
    addEclipseVowState(this.state, amount);
  }

  private clearEnemyBulletsInRadius(x: number, y: number, radius: number): void {
    clearEnemyBulletsInRadiusState(this.state, x, y, radius);
  }

  private registerPerfectDashDodge(): void {
    const p = this.state.player;
    if (p.bossTomes.includes('swift_shadow_pact')) {
      p.dashPerfectBuffTimer = BALANCE_LIMITS.DASH_PERFECT_BUFF_SECONDS;
    }
    if (p.heroId === 'eclipse') {
      this.addEclipseVow(BALANCE_LIMITS.ECLIPSE_VOW_PERFECT_DODGE);
      this.spawnFloatingText(p.x, p.y - 26, '¡TE CUBRO!', DAWN_PALETTE.cream);
      return;
    }
    this.spawnFloatingText(p.x, p.y - 26, 'ESQUIVA', DAWN_PALETTE.cream);
  }

  private updatePlayerMovementAndAim(
    dt: number,
    input: InputState,
    stats: EffectiveCombatStats
  ): void {
    const p = this.state.player;

    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (ix === 0 && iy === 0 && (input.analogX || input.analogY)) {
      ix = input.analogX ?? 0;
      iy = input.analogY ?? 0;
      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }
    } else if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    }

    if (input.autoAim) {
      const nearest = this.findNearestEnemy(p.x, p.y, 440);
      if (nearest) {
        p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      } else if (ix !== 0 || iy !== 0) {
        p.aimAngle = Math.atan2(iy, ix);
      }
    } else {
      p.aimAngle = input.aimAngle;
    }

    if (input.dashRequested) {
      this.tryTriggerDash(ix, iy, stats);
    }

    if (p.dashTimer > 0) {
      p.vx = p.dashDirX * BALANCE_LIMITS.DASH_SPEED;
      p.vy = p.dashDirY * BALANCE_LIMITS.DASH_SPEED;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.walkPhase += dt * 22;
      return;
    }

    const activeFiring = input.firing && !p.isReloading && p.ammo > 0;
    const speedCap = stats.moveSpeed * (activeFiring ? stats.firingMoveFactor : 1);
    const targetVx = ix * speedCap;
    const targetVy = iy * speedCap;

    const blend = Math.min(1, dt * (ix !== 0 || iy !== 0 ? 18 : 15));
    p.vx += (targetVx - p.vx) * blend;
    p.vy += (targetVy - p.vy) * blend;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const currentSpeed = Math.hypot(p.vx, p.vy);
    if (currentSpeed > 18) {
      p.walkPhase += dt * (currentSpeed * 0.055);
      this.updateGlacialStrideTrail(dt);
    }
  }

  private updateGlacialStrideTrail(dt: number): void {
    const p = this.state.player;
    if (!p.synergies.includes('glacial_stride')) {
      return;
    }
    p.glacialStepTimer -= dt;
    if (p.glacialStepTimer > 0) {
      return;
    }
    p.glacialStepTimer = 0.72;
    if (this.state.frostZones.length >= BALANCE_LIMITS.MAX_FROST_ZONES) {
      this.state.frostZones.shift();
    }
    this.state.frostZones.push({
      x: p.x,
      y: p.y,
      radius: 42,
      life: 2.6,
      maxLife: 2.6
    });
  }

  private updateWeaponAndReload(
    dt: number,
    input: InputState,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    updateWeaponAndReloadState(
      this.state,
      this.rng,
      dt,
      input,
      stats,
      sounds,
      (origin, radius, damage, color, applyFrost, s, snd) =>
        this.triggerDeathExplosion(origin, radius, damage, color, applyFrost, s, snd)
    );
  }

  private updatePassiveStorm(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    updatePassiveStormState(
      this.state,
      this.rng,
      dt,
      stats,
      sounds,
      (origin, radius, damage, color, applyFrost, s, snd) =>
        this.triggerDeathExplosion(origin, radius, damage, color, applyFrost, s, snd)
    );
  }

  private updateSummons(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    updateSummonsState(this.state, this.rng, dt, stats, sounds, {
      applyBurn: (enemy) => this.applyBurn(enemy),
      applyChill: (enemy, s) => this.applyChill(enemy, s)
    });
  }

  private applyVenom(enemy: EnemyState): void {
    enemy.venomTimer = 3.0;
    enemy.venomStacks = Math.min(3, Math.max(1, enemy.venomStacks + 1));
  }

  private spawnRootZoneAt(x: number, y: number): void {
    if (this.state.rootZones.length >= BALANCE_LIMITS.MAX_ROOT_ZONES) {
      this.state.rootZones.shift();
    }
    this.state.rootZones.push({
      x,
      y,
      radius: BALANCE_LIMITS.ROOT_ZONE_RADIUS,
      life: BALANCE_LIMITS.ROOT_ZONE_DURATION,
      maxLife: BALANCE_LIMITS.ROOT_ZONE_DURATION
    });
  }

  private updateVortexAndFrostZones(dt: number, stats: EffectiveCombatStats): void {
    updateVortexAndFrostZonesState(this.state, this.rng, dt, stats, (enemy, s) =>
      this.applyChill(enemy, s)
    );
  }

  private updateActiveFireHurricanes(dt: number): void {
    updateActiveFireHurricanesState(this.state, dt, (enemy) => this.applyBurn(enemy));
  }

  private updateMageElementalCycle(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    updateMageElementalCycleState(this.state, this.rng, dt, stats, sounds, {
      applyChill: (enemy, s) => this.applyChill(enemy, s),
      triggerExplosion: (origin, radius, damage, color, applyFrost, s, snd) =>
        this.triggerDeathExplosion(origin, radius, damage, color, applyFrost, s, snd)
    });
  }

  private updateFireTrailsAndRootZones(dt: number, stats: EffectiveCombatStats): void {
    updateFireTrailsAndRootZonesState(this.state, this.rng, dt, stats, {
      applyBurn: (enemy) => this.applyBurn(enemy),
      applyChill: (enemy, s) => this.applyChill(enemy, s),
      applyVenom: (enemy) => this.applyVenom(enemy)
    });
  }

  private updateSpawning(dt: number): void {
    if (this.activeDuel !== null) {
      return;
    }
    const p = this.state.player;

    if (this.state.elapsedSeconds >= this.state.nextBossAtSeconds) {
      const useDefaultSchedule =
        this.config.bossIntervalSeconds === DEFAULT_GAME_CONFIG.bossIntervalSeconds;
      if (useDefaultSchedule) {
        const idx = this.state.bossScheduleIndex;
        if (idx < BOSS_SCHEDULE.length) {
          const def = BOSS_SCHEDULE[idx];
          this.state.bossScheduleIndex += 1;
          this.state.nextBossAtSeconds =
            this.state.bossScheduleIndex < BOSS_SCHEDULE.length
              ? BOSS_SCHEDULE[this.state.bossScheduleIndex].spawnSeconds
              : Number.POSITIVE_INFINITY;
          this.state.enemies.push(
            createEnemyForWave(
              this.state.nextEntityId++,
              this.state.elapsedSeconds,
              p.x,
              p.y,
              p.level,
              this.rng,
              true,
              0,
              def.id
            )
          );
          this.state.lastSynergyBanner = `JEFE: ${def.name}`;
          this.state.synergyBannerTimer = 3.2;
        }
      } else {
        this.state.nextBossAtSeconds += this.config.bossIntervalSeconds;
        this.state.enemies.push(
          createEnemyForWave(
            this.state.nextEntityId++,
            this.state.elapsedSeconds,
            p.x,
            p.y,
            p.level,
            this.rng,
            true
          )
        );
      }
    }

    this.state.spawnTimer -= dt;
    if (this.state.spawnTimer > 0 || this.state.enemies.length >= BALANCE_LIMITS.MAX_ENEMIES) {
      return;
    }

    let activeRanged = 0;
    let activeHounds = 0;
    let activeLeeches = 0;
    let activeBastions = 0;
    for (const e of this.state.enemies) {
      if (e.hp <= 0) continue;
      if (isRangedEnemyKind(e.kind)) activeRanged += 1;
      if (e.kind === 'hound') activeHounds += 1;
      else if (e.kind === 'abyssal_leech') activeLeeches += 1;
      else if (e.kind === 'bastion') activeBastions += 1;
    }

    // Manada flanqueadora de Sabuesos: máx. 1 manada por tick de oleada desde el mismo flanco
    const packSize = getHoundPackSize(this.state.elapsedSeconds, this.rng, activeHounds);
    if (packSize > 0) {
      const flankAngle = this.rng.next() * Math.PI * 2;
      const flankDist = 470 + this.rng.next() * 110;
      const perpX = -Math.sin(flankAngle);
      const perpY = Math.cos(flankAngle);
      for (let h = 0; h < packSize; h++) {
        if (this.state.enemies.length >= BALANCE_LIMITS.MAX_ENEMIES) break;
        const offset = (h - (packSize - 1) * 0.5) * 26;
        this.state.enemies.push(
          createEnemyWithKind(
            this.state.nextEntityId++,
            'hound',
            this.state.elapsedSeconds,
            p.x + Math.cos(flankAngle) * flankDist + perpX * offset,
            p.y + Math.sin(flankAngle) * flankDist + perpY * offset,
            p.level,
            this.rng
          )
        );
      }
    }

    const batchSize =
      this.state.elapsedSeconds > 720
        ? 4
        : this.state.elapsedSeconds > 150
          ? 3
          : this.state.elapsedSeconds > 50
            ? 2
            : 1;
    for (let i = 0; i < batchSize; i++) {
      if (this.state.enemies.length >= BALANCE_LIMITS.MAX_ENEMIES) break;
      const spawned = createEnemyForWave(
        this.state.nextEntityId++,
        this.state.elapsedSeconds,
        p.x,
        p.y,
        p.level,
        this.rng,
        false,
        activeRanged,
        undefined,
        activeLeeches,
        activeBastions
      );
      if (isRangedEnemyKind(spawned.kind)) {
        activeRanged += 1;
      } else if (spawned.kind === 'abyssal_leech') {
        activeLeeches += 1;
      } else if (spawned.kind === 'bastion') {
        activeBastions += 1;
      }
      this.state.enemies.push(spawned);
    }

    const hasBossActive = this.state.enemies.some((e) => e.hp > 0 && e.isBoss);
    const baseInterval = getSpawnIntervalSeconds(this.state.elapsedSeconds);
    const intervalMult = hasBossActive
      ? 1.54 // -35% spawn de comunes durante duelo contra Jefe
      : this.state.bossRespiteTimer > 0
        ? 1.33 // -25% valle de respiro de 10s tras derrotar al Jefe
        : 1;
    this.state.spawnTimer = baseInterval * intervalMult;
  }

  private updateBullets(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    updateBulletsState(this.state, this.rng, dt, stats, sounds, {
      spawnRootZoneAt: (x, y) => this.spawnRootZoneAt(x, y),
      triggerExplosion: (origin, radius, damage, color, applyFrost, s, snd) =>
        this.triggerDeathExplosion(origin, radius, damage, color, applyFrost, s, snd)
    });
  }

  private applyBurn(enemy: EnemyState): void {
    applyBurnState(enemy);
  }

  private applyChill(enemy: EnemyState, stats: EffectiveCombatStats): void {
    applyChillState(this.state, enemy, stats);
  }

  private updateEnemies(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const enemies = this.state.enemies;
    const hasGlacialShatter = this.hasUpgrade('glacial_shatter');
    const hasBossActive = enemies.some((e) => e.hp > 0 && e.isBoss);

    // 1. Separación suave entre enemigos
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.hp <= 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.radius + b.radius) * 0.85;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.01 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const push = ((minDist - d) / minDist) * 75 * dt;
          const nx = dx / d;
          const ny = dy / d;
          if (a.rootTimer <= 0) {
            a.x -= nx * push;
            a.y -= ny * push;
          }
          if (b.rootTimer <= 0) {
            b.x += nx * push;
            b.y += ny * push;
          }
        }
      }
    }

    // 2. Estados (quemadura/escarcha), movimiento, disparos justos y bajas
    let writeIdx = 0;
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      this.tickEnemyStatuses(enemy, dt, stats);

      if (enemy.hp <= 0) {
        this.handleEnemyKilled(enemy, stats, sounds);
        continue;
      }

      const chillFactor = resolveChillSpeedFactor(enemy.chillTimer, enemy.isBoss, hasGlacialShatter);
      const demonSlow =
        enemy.demonMarkTimer > 0
          ? enemy.isBoss
            ? BALANCE_LIMITS.ECLIPSE_DEMON_BOSS_SLOW_FACTOR
            : BALANCE_LIMITS.ECLIPSE_DEMON_SLOW_FACTOR
          : 0;
      const minSpeedFactor = enemy.isBoss
        ? 1 - BALANCE_LIMITS.MAX_BOSS_CHILL_SLOW
        : 1 - BALANCE_LIMITS.MAX_COMMON_CHILL_SLOW;
      const moveChillFactor = Math.max(minSpeedFactor, chillFactor * (1 - demonSlow));
      const animSpeed =
        enemy.kind === 'hound'
          ? 13.5
          : enemy.kind === 'shadow'
            ? 9.2
            : enemy.kind === 'eyebat'
              ? 8.4
              : enemy.kind === 'abyssal_leech'
                ? 6.8
                : enemy.kind === 'cultist'
                  ? 6.4
                  : enemy.kind === 'brute'
                    ? 4.8
                    : 4.2;
      enemy.animPhase += dt * animSpeed * chillFactor;
      const toPx = p.x - enemy.x;
      const toPy = p.y - enemy.y;
      const dist = Math.hypot(toPx, toPy) || 1;

      // Reubicar enemigos que quedaron demasiado lejos detrás al caminar continuo en una dirección
      if (dist > BALANCE_LIMITS.ENEMY_RELOCATE_DISTANCE) {
        this.relocateFarEnemy(enemy);
        enemies[writeIdx++] = enemy;
        continue;
      }

      if (enemy.isBoss) {
        this.updateBossBehavior(enemy, dt, toPx / dist, toPy / dist, chillFactor, sounds);
      } else {
        const moveFactor = enemy.rootTimer > 0 ? 0 : moveChillFactor;
        enemy.x += (toPx / dist) * enemy.speed * moveFactor * dt;
        enemy.y += (toPy / dist) * enemy.speed * moveFactor * dt;

        if (isRangedEnemyKind(enemy.kind)) {
          this.updateFairRangedEnemyAttack(enemy, dt, dist, toPx / dist, toPy / dist, stats, hasBossActive);
        } else if (dist <= enemy.radius + 54 && enemy.meleeAnimCooldown <= 0) {
          enemy.attackAnimTimer =
            enemy.kind === 'hound'
              ? 0.24
              : enemy.kind === 'bastion'
                ? 0.4
                : enemy.kind === 'brute'
                  ? 0.36
                  : 0.28;
          enemy.meleeAnimCooldown =
            enemy.kind === 'hound'
              ? 0.55
              : enemy.kind === 'bastion'
                ? 1.05
                : enemy.kind === 'brute'
                  ? 0.95
                  : 0.72;
        }
      }

      const touchDist = enemy.radius + BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS;
      if (enemy.bossLeapPhase !== 'air' && !enemy.herald?.hidden && toPx * toPx + toPy * toPy <= touchDist * touchDist) {
        if (!enemy.isBoss && !isRangedEnemyKind(enemy.kind)) {
          enemy.attackAnimTimer = Math.max(
            enemy.attackAnimTimer,
            enemy.kind === 'hound' ? 0.24 : enemy.kind === 'brute' ? 0.36 : 0.28
          );
        }
        this.damagePlayer(sounds);
      }

      enemies[writeIdx++] = enemy;
    }

    enemies.length = writeIdx;
  }

  private relocateFarEnemy(enemy: EnemyState): void {
    relocateFarEnemyState(this.state, this.rng, enemy);
  }

  private tickEnemyStatuses(
    enemy: EnemyState,
    dt: number,
    stats: EffectiveCombatStats
  ): void {
    tickEnemyStatusesState(this.state, enemy, dt, stats);
  }

  private updateFairRangedEnemyAttack(
    enemy: EnemyState,
    dt: number,
    dist: number,
    nx: number,
    ny: number,
    stats: EffectiveCombatStats,
    hasBossActive: boolean
  ): void {
    updateFairRangedEnemyAttackState(this.state, enemy, dt, dist, nx, ny, stats, hasBossActive);
  }

  private updateBossBehavior(
    boss: EnemyState,
    dt: number,
    nx: number,
    ny: number,
    chillFactor: number,
    sounds: GameSoundEvent[]
  ): void {
    const bossDt = this.isSoulDuel() ? dt * BALANCE_LIMITS.SOUL_BOSS_TIME_SCALE : dt;
    updateBossBehaviorState(
      this.state,
      this.rng,
      boss,
      bossDt,
      nx,
      ny,
      chillFactor,
      sounds,
      () => this.registerPerfectDashDodge(),
      (snd) => this.damagePlayer(snd)
    );
  }

  private updateHazardZones(dt: number, sounds: GameSoundEvent[]): void {
    const zoneDt = this.isSoulDuel() ? dt * BALANCE_LIMITS.SOUL_BOSS_TIME_SCALE : dt;
    updateHazardZonesState(
      this.state,
      zoneDt,
      sounds,
      () => this.registerPerfectDashDodge(),
      (snd) => this.damagePlayer(snd)
    );
  }

  private resolvePredatorEchoMultiplier(enemy: EnemyState): number {
    return resolvePredatorEchoMultiplierState(this.state, enemy);
  }

  private updateEnemyBullets(dt: number, sounds: GameSoundEvent[]): void {
    const bulletDt = this.isSoulDuel() ? dt * BALANCE_LIMITS.SOUL_BULLET_TIME_SCALE : dt;
    const p = this.state.player;
    const list = this.state.enemyBullets;
    let writeIdx = 0;
    let hitPlayer = false;

    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      b.life -= bulletDt;
      if (b.life <= 0) continue;

      b.x += b.vx * bulletDt;
      b.y += b.vy * bulletDt;

      const dx = p.x - b.x;
      const dy = p.y - b.y;
      // Hitbox bullet-hell justa (GAME_BALANCE_GUIDE §2.2)
      const hitDist = BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS + b.radius * 0.75;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        if (p.dashIframesTimer > 0) {
          this.registerPerfectDashDodge();
          continue;
        }
        hitPlayer = true;
        continue;
      }

      list[writeIdx++] = b;
    }

    list.length = writeIdx;

    // Diferir damagePlayer tras compactar enemyBullets para evitar mutación concurrente del array
    if (hitPlayer) {
      this.damagePlayer(sounds);
    }
  }

  private damagePlayer(sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    if (
      p.invulnerableTimer > 0 ||
      p.dashIframesTimer > 0 ||
      this.state.phase !== 'playing'
    ) {
      return;
    }

    // Escudo Sagrado absorbe 1 golpe completo sin perder corazón
    const combatStats = this.getCombatStats();
    if (p.holyShieldReady) {
      p.holyShieldReady = false;
      p.holyShieldCooldown = combatStats.shieldMaxCooldown;
      this.shieldKillsCounter = 0;
      this.shieldReductionUsed = 0;
      const hasGlassAegis = p.synergies.includes('glass_aegis');
      p.invulnerableTimer = hasGlassAegis ? 2.0 : 1.0;
      if (hasGlassAegis) {
        p.glassAegisBoostTimer = 2.0;
      }
      this.clearNearbyThreatsOnHit(DAWN_PALETTE.cream);
      this.spawnFloatingText(p.x, p.y - 24, 'ESCUDO', DAWN_PALETTE.cream);
      sounds.push('blast');
      return;
    }

    p.hearts = Math.max(0, p.hearts - 1);
    p.invulnerableTimer = combatStats.invulnerableDuration;
    this.addShake(8);
    this.clearNearbyThreatsOnHit(DAWN_PALETTE.crimson);

    sounds.push('hurt');
    if (p.hearts <= 0) {
      this.state.phase = 'game_over';
      sounds.push('game_over');
    }
  }

  private clearNearbyThreatsOnHit(waveColor: string): void {
    const p = this.state.player;
    this.state.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 16,
      maxRadius: 120,
      color: waveColor,
      life: 0.28,
      maxLife: 0.28
    });

    for (const enemy of this.state.enemies) {
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 130) {
        enemy.x += (dx / d) * 65;
        enemy.y += (dy / d) * 65;
      }
    }

    // Limpiar proyectiles enemigos en radio 140 px (GAME_BALANCE_GUIDE §2.2)
    const clearSq =
      BALANCE_LIMITS.PLAYER_HIT_BULLET_CLEAR_RADIUS *
      BALANCE_LIMITS.PLAYER_HIT_BULLET_CLEAR_RADIUS;
    const bullets = this.state.enemyBullets;
    let w = 0;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      if (dx * dx + dy * dy > clearSq) {
        bullets[w++] = b;
      }
    }
    bullets.length = w;
  }

  private handleEnemyKilled(
    enemy: EnemyState,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    p.kills += 1;
    p.gold += enemy.isBoss ? 30 : this.rng.next() < 0.3 ? 3 : 0;

    // Sinergia Fortaleza Espectral: cada 25 bajas resta 3s al Escudo (reducción máx. 28s -> recarga mín. 22s)
    if (p.synergies.includes('spectral_fortress') && !p.holyShieldReady) {
      this.shieldKillsCounter += 1;
      if (this.shieldKillsCounter >= 25) {
        this.shieldKillsCounter = 0;
        const maxReduction = Math.max(
          0,
          stats.shieldMaxCooldown - BALANCE_LIMITS.MIN_SHIELD_COOLDOWN
        );
        const remainingAllowance = Math.max(0, maxReduction - this.shieldReductionUsed);
        const reduction = Math.min(3, remainingAllowance);
        if (reduction > 0) {
          this.shieldReductionUsed += reduction;
          p.holyShieldCooldown = Math.max(0, p.holyShieldCooldown - reduction);
          if (p.holyShieldCooldown <= 0) {
            p.holyShieldReady = true;
          }
        }
      }
    }

    // Calor Vital (T3 Fuego): cada 40 bajas quemándose cura 1 corazón (CD 25s)
    if (enemy.burnTimer > 0 && this.hasUpgrade('soothing_heat')) {
      p.fireKillsForHeal += 1;
      if (p.fireKillsForHeal >= 40 && p.fireHealCooldown <= 0) {
        p.fireKillsForHeal = 0;
        p.fireHealCooldown = Math.max(15, BALANCE_LIMITS.FIRE_HEAL_COOLDOWN * stats.cooldownMultiplier);
        if (p.hearts < p.maxHearts) {
          p.hearts += 1;
          this.spawnFloatingText(p.x, p.y - 24, '+1 HP', DAWN_PALETTE.crimson);
        }
      }
    }

    this.spawnParticles(enemy.x, enemy.y, DAWN_PALETTE.crimson, enemy.isBoss ? 14 : 6, 130);

    // Lamprea Abisal: al morir telegrafía explosión justa (0.78s, radio 60px) reutilizando hazardZones
    if (enemy.kind === 'abyssal_leech') {
      this.state.hazardZones.push({
        x: enemy.x,
        y: enemy.y,
        radius: BALANCE_LIMITS.LEECH_BURST_RADIUS,
        telegraphTimer: BALANCE_LIMITS.LEECH_BURST_TELEGRAPH_SECONDS,
        maxTelegraph: BALANCE_LIMITS.LEECH_BURST_TELEGRAPH_SECONDS,
        kind: 'leech_burst'
      });
    }

    // Astillas (T2a Balística) + Lluvia de Astillas (Sinergia)
    if (this.hasUpgrade('splinter')) {
      this.spawnSplinters(enemy, stats);
    }

    // Combustión (T2a Fuego): enemigos quemados explotan al morir
    if (enemy.burnTimer > 0 && this.hasUpgrade('combustion')) {
      const blastDmg = Math.round(
        calculateElementalDamage(24, stats.totalShotDamage, 0.25, 28) *
        stats.elementalDamageMultiplier
      );
      this.triggerDeathExplosion(enemy, 78, blastDmg, DAWN_PALETTE.crimson, false, stats, sounds);
    }

    // Selva Nocturna (T3 Naturaleza): enemigo enraizado al morir brota otra raíz cerca
    if (enemy.rootTimer > 0 && this.hasUpgrade('night_jungle') && p.nightJungleCooldown <= 0) {
      p.nightJungleCooldown = BALANCE_LIMITS.NIGHT_JUNGLE_COOLDOWN;
      this.spawnRootZoneAt(enemy.x, enemy.y);
    }

    // Zarzas Ardientes (Sinergia Naturaleza + Fuego): propaga quemadura al morir enraizado
    if (enemy.rootTimer > 0 && p.synergies.includes('burning_brambles')) {
      for (const other of this.state.enemies) {
        if (other.hp <= 0 || other.id === enemy.id) continue;
        const dx = other.x - enemy.x;
        const dy = other.y - enemy.y;
        if (dx * dx + dy * dy <= 90 * 90) {
          this.applyBurn(other);
        }
      }
    }

    // Estallido Helado (T3 Escarcha): enemigos congelados explotan congelando vecinos
    if (enemy.chillTimer > 0 && this.hasUpgrade('glacial_shatter')) {
      const shatterDmg = Math.round(
        calculateElementalDamage(18, stats.totalShotDamage, 0.18, 22) *
        stats.elementalDamageMultiplier
      );
      this.triggerDeathExplosion(enemy, 86, shatterDmg, DAWN_PALETTE.cream, true, stats, sounds);
    }

    if (enemy.isBoss) {
      // Muerte memorable: hit-stop breve, onda limpia-orbes, lluvia de gemas, cofre y respiro de 10s
      const bossName = BOSS_DEFINITIONS_BY_ID[enemy.bossArchetype ?? 'abyssal_watcher'].name;
      this.state.bossHitStopTimer = 0.22;
      this.state.bossRespiteTimer = 10;
      this.state.enemyBullets.length = 0;
      this.state.hazardZones.length = 0;
      this.state.lastSynergyBanner = `JEFE DERROTADO: ${bossName}`;
      this.state.synergyBannerTimer = 3.5;
      this.state.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 18,
        maxRadius: 240,
        color: DAWN_PALETTE.cream,
        life: 0.45,
        maxLife: 0.45
      });
      for (let g = 0; g < 10; g++) {
        const a = (g / 10) * Math.PI * 2;
        const gx = enemy.x + Math.cos(a) * 96;
        const gy = enemy.y + Math.sin(a) * 96;
        if (this.state.gems.length < BALANCE_LIMITS.MAX_GEMS) {
          this.state.gems.push({
            id: this.state.nextEntityId++,
            x: gx,
            y: gy,
            value: 14,
            large: true,
            superGem: false,
            magnetized: false
          });
        } else {
          this.mergeOverflowGem(14, gx, gy);
        }
      }
      this.addShake(10);
      if (!sounds.includes('chest')) sounds.push('chest');
      if (this.activeDuel !== null) {
        this.state.enemies.length = 0;
        this.state.gems.length = 0;
        this.state.lastSynergyBanner = this.isSoulDuel()
          ? `JEFE ABATIDO: ${bossName}`
          : `DUELO SUPERADO: ${bossName}`;
        this.state.phase = 'victory';
        if (!sounds.includes('victory')) sounds.push('victory');
        return;
      }
      this.state.chests.push({ id: this.state.nextEntityId++, x: enemy.x, y: enemy.y });
      return;
    }

    if (this.state.gems.length < BALANCE_LIMITS.MAX_GEMS) {
      this.state.gems.push({
        id: this.state.nextEntityId++,
        x: enemy.x,
        y: enemy.y,
        value: enemy.xpValue,
        large: enemy.xpValue >= 13,
        superGem: false,
        magnetized: false
      });
    } else {
      // Estilo Vampire Survivors: fusionar exceso en una Super-Gema en el suelo (nunca regalar XP al bolsillo)
      this.mergeOverflowGem(enemy.xpValue, enemy.x, enemy.y);
    }
  }

  private mergeOverflowGem(xpValue: number, dropX: number, dropY: number): void {
    mergeOverflowGemState(this.state, xpValue, dropX, dropY);
  }

  private spawnSplinters(enemy: EnemyState, stats: EffectiveCombatStats): void {
    const bounces = this.state.player.synergies.includes('splinter_rain') ? 2 : 0;
    const dmg = Math.max(5, Math.round(stats.damage * 0.4));
    const baseAngle = this.rng.next() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      const angle = baseAngle + (i * Math.PI * 2) / 3;
      this.pushPlayerBullet(
        {
          id: this.state.nextEntityId++,
          x: enemy.x,
          y: enemy.y,
          prevX: enemy.x,
          prevY: enemy.y,
          vx: Math.cos(angle) * 440,
          vy: Math.sin(angle) * 440,
          radius: 3.5,
          damage: dmg,
          life: 0.55,
          pierce: 1,
          bouncesLeft: bounces,
          knockback: 6,
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: false,
          isSplinter: true,
          hitEnemyIds: [enemy.id]
        },
        false
      );
    }
  }

  private triggerDeathExplosion(
    origin: EnemyState,
    radius: number,
    damage: number,
    color: string,
    applyFrost: boolean,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    this.state.shockwaves.push({
      x: origin.x,
      y: origin.y,
      radius: 10,
      maxRadius: radius,
      color,
      life: 0.24,
      maxLife: 0.24
    });

    const rSq = radius * radius;
    for (const other of this.state.enemies) {
      if (other.id === origin.id || other.hp <= 0) continue;
      const dx = other.x - origin.x;
      const dy = other.y - origin.y;
      if (dx * dx + dy * dy <= rSq) {
        other.hp -= damage;
        other.hitFlashTimer = 0.1;
        if (applyFrost) {
          this.applyChill(other, stats);
        }
      }
    }

    this.addShake(2.8);
    if (!sounds.includes('blast')) sounds.push('blast');
  }

  private computeLightningDamage(stats: EffectiveCombatStats, multiplier: number): number {
    return computeLightningDamageState(this.state, stats, multiplier);
  }

  private triggerLightningBurst(
    originX: number,
    originY: number,
    bolts: number,
    damage: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[],
    preferredFirstTarget?: EnemyState,
    isMageStorm = false
  ): void {
    triggerLightningBurstState(
      this.state,
      this.rng,
      originX,
      originY,
      bolts,
      damage,
      stats,
      sounds,
      (origin, radius, dmg, color, applyFrost, s, snd) =>
        this.triggerDeathExplosion(origin, radius, dmg, color, applyFrost, s, snd),
      preferredFirstTarget,
      isMageStorm
    );
  }

  private updateGems(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    updateGemsState(this.state, this.rng, dt, stats, sounds);
  }

  private updateChests(sounds: GameSoundEvent[]): void {
    updateChestsState(this.state, this.rng, sounds);
  }

  private updateCameraAndEffects(dt: number, disableLookAhead = false): void {
    const p = this.state.player;
    const lookAhead = disableLookAhead ? 0 : 34;
    const targetCamX = p.x + Math.cos(p.aimAngle) * lookAhead;
    const targetCamY = p.y + Math.sin(p.aimAngle) * lookAhead;
    const camBlend = Math.min(1, dt * 8.5);
    this.state.cameraX += (targetCamX - this.state.cameraX) * camBlend;
    this.state.cameraY += (targetCamY - this.state.cameraY) * camBlend;

    if (this.state.shakeIntensity > 0) {
      this.state.shakeIntensity = Math.max(0, this.state.shakeIntensity - dt * 26);
    }

    if (this.state.synergyBannerTimer > 0) {
      this.state.synergyBannerTimer = Math.max(0, this.state.synergyBannerTimer - dt);
      if (this.state.synergyBannerTimer <= 0) {
        this.state.lastSynergyBanner = null;
      }
    }

    compactParticles(this.state, dt);
    compactFloatingTexts(this.state, dt);
    compactLightningArcs(this.state, dt);
    compactShockwaves(this.state, dt);
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    excludeIds: readonly number[] = []
  ): EnemyState | null {
    return findNearestEnemyState(this.state, x, y, maxRange, excludeIds);
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    spawnParticlesState(this.state, this.rng, x, y, color, count, maxSpeed);
  }

  private pushPlayerBullet(bullet: BulletState, isPrimary: boolean): void {
    pushPlayerBulletState(this.state, bullet, isPrimary);
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    spawnFloatingTextState(this.state, x, y, text, color);
  }

  private addShake(amount: number): void {
    addShakeState(this.state, amount);
  }
}

export function getUpgradeDefinition(id: UpgradeId) {
  return UPGRADE_CATALOG[id];
}
