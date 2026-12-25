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
  GravityVortexState,
  HeroId,
  InputState,
  MageElement,
  PrimaryWeaponId,
  Rng,
  UpgradeId
} from '../models/game.models';
import {
  BOSS_DEFINITIONS_BY_ID,
  BOSS_SCHEDULE,
  updateUniqueBossAI
} from './boss-patterns';
import { applyBossTomeOption, generateBossChestOptions } from './boss-tome-system';
import { SYNERGY_CATALOG, UPGRADE_CATALOG, WEAPON_CATALOG } from './catalog';
import {
  BALANCE_LIMITS,
  calculateElementalDamage,
  calculateXpToNextLevel,
  resolveChillSpeedFactor
} from './combat-balance';
import { calculateCombatStats } from './stats-calculator';
import { applyUpgradeOption, generateUpgradeOptions } from './upgrade-system';
import { createEnemyForWave, getSpawnIntervalSeconds, isRangedEnemyKind } from './wave-spawner';

export class GameEngine {
  private readonly config: GameConfig;
  private readonly rng: Rng;
  private state: GameState;
  private shieldKillsCounter = 0;
  private shieldReductionUsed = 0;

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
      bossTomes: p.bossTomes
    });
  }

  reset(startingWeapon: PrimaryWeaponId = 'revolver', startingHero: HeroId = 'mage'): void {
    this.shieldKillsCounter = 0;
    this.shieldReductionUsed = 0;
    this.state = this.createInitialState(startingWeapon, startingHero);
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
        dashCharges: 1,
        dashMaxCharges: 1,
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
    const p = this.state.player;
    if (p.heroId !== 'eclipse') return;

    if (p.eclipseIntroTimer > 0) {
      p.eclipseIntroTimer = Math.max(0, p.eclipseIntroTimer - dt);
    }
    if (p.eclipseSwapWindowTimer > 0) {
      p.eclipseSwapWindowTimer = Math.max(0, p.eclipseSwapWindowTimer - dt);
    }
    if (p.eclipseCrossProcCooldown > 0) {
      p.eclipseCrossProcCooldown = Math.max(0, p.eclipseCrossProcCooldown - dt);
    }
    if (p.eclipseUnionCooldown > 0) {
      p.eclipseUnionCooldown = Math.max(0, p.eclipseUnionCooldown - dt);
    }

    if (p.eclipseUnionTimer > 0) {
      p.eclipseUnionTimer = Math.max(0, p.eclipseUnionTimer - dt);
      if (p.eclipseUnionTimer === 0) {
        p.eclipseUnionCooldown = BALANCE_LIMITS.ECLIPSE_UNION_COOLDOWN;
        // Queda al frente quien descansó más tiempo para sostener el ritmo de relevo
        p.eclipseForm = p.eclipseAngelTime > p.eclipseDemonTime ? 'demon' : 'angel';
        p.eclipseStanceTime = 0;
        p.eclipseSwapWindowTimer = BALANCE_LIMITS.ECLIPSE_SWAP_WINDOW_SECONDS;
        p.eclipseSwapRewardClaimed = true;
        this.state.shockwaves.push({
          x: p.x,
          y: p.y,
          radius: 10,
          maxRadius: 48,
          color: DAWN_PALETTE.cream,
          life: 0.24,
          maxLife: 0.24
        });
      }
      return;
    }

    p.eclipseStanceTime += dt;
    if (p.eclipseForm === 'angel') {
      p.eclipseAngelTime += dt;
    } else {
      p.eclipseDemonTime += dt;
    }
  }

  private handleEclipseDash(): void {
    const p = this.state.player;
    if (p.eclipseUnionTimer > 0) {
      return;
    }

    if (p.eclipseVowArmed) {
      p.eclipseVowArmed = false;
      p.eclipseVow = 0;
      p.eclipseUnionTimer = BALANCE_LIMITS.ECLIPSE_UNION_DURATION;
      p.eclipseStanceTime = 0;
      this.clearEnemyBulletsInRadius(p.x, p.y, BALANCE_LIMITS.ECLIPSE_UNION_CLEAR_RADIUS);
      this.state.shockwaves.push(
        {
          x: p.x,
          y: p.y,
          radius: 10,
          maxRadius: BALANCE_LIMITS.ECLIPSE_UNION_CLEAR_RADIUS,
          color: DAWN_PALETTE.cream,
          life: 0.34,
          maxLife: 0.34
        },
        {
          x: p.x,
          y: p.y,
          radius: 10,
          maxRadius: 68,
          color: DAWN_PALETTE.crimson,
          life: 0.28,
          maxLife: 0.28
        }
      );
      this.state.lastSynergyBanner = 'VOTO: ESPALDA CON ESPALDA';
      this.state.synergyBannerTimer = 2.4;
      this.spawnFloatingText(p.x, p.y - 30, 'UNIÓN', DAWN_PALETTE.cream);
      return;
    }

    p.eclipseForm = p.eclipseForm === 'angel' ? 'demon' : 'angel';
    p.eclipseStanceTime = 0;
    p.eclipseSwapWindowTimer = BALANCE_LIMITS.ECLIPSE_SWAP_WINDOW_SECONDS;
    p.eclipseSwapRewardClaimed = false;
    this.spawnFloatingText(
      p.x,
      p.y - 28,
      p.eclipseForm === 'angel' ? 'AUREL' : 'VÉSPERA',
      p.eclipseForm === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream
    );
  }

  private addEclipseVow(amount: number): void {
    const p = this.state.player;
    if (
      p.heroId !== 'eclipse' ||
      p.eclipseUnionTimer > 0 ||
      p.eclipseUnionCooldown > 0 ||
      p.eclipseVowArmed
    ) {
      return;
    }
    p.eclipseVow = Math.min(100, p.eclipseVow + amount);
    if (p.eclipseVow >= 100) {
      p.eclipseVowArmed = true;
      this.spawnFloatingText(p.x, p.y - 36, 'VOTO LISTO', DAWN_PALETTE.crimson);
    }
  }

  private resolveEclipseStaminaFactor(): number {
    const p = this.state.player;
    if (p.heroId !== 'eclipse' || p.eclipseUnionTimer > 0) {
      return 1;
    }
    const over = p.eclipseStanceTime - BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS;
    if (over <= 0) {
      return 1;
    }
    const drop = Math.min(1 - BALANCE_LIMITS.ECLIPSE_FATIGUE_MIN_FACTOR, over * 0.0875);
    return Math.max(BALANCE_LIMITS.ECLIPSE_FATIGUE_MIN_FACTOR, 1 - drop);
  }

  private clearEnemyBulletsInRadius(x: number, y: number, radius: number): void {
    const rSq = radius * radius;
    const bullets = this.state.enemyBullets;
    let writeIdx = 0;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy > rSq) {
        bullets[writeIdx++] = b;
      }
    }
    bullets.length = writeIdx;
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
    const p = this.state.player;
    p.maxAmmo = stats.magazineSize;
    p.reloadDuration = stats.reloadTime;

    if (p.fireCooldown > 0) {
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    }

    if (input.reloadRequested && !p.isReloading && p.ammo < p.maxAmmo) {
      this.beginReload(stats);
    }

    if (p.isReloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        this.completeReload(stats, sounds);
      }
      return;
    }

    if (!input.firing || p.fireCooldown > 0) {
      return;
    }

    if (p.ammo <= 0) {
      this.beginReload(stats);
      return;
    }

    const isLastBullet = p.ammo === 1;
    this.firePlayerWeapon(stats, isLastBullet, sounds);
    p.ammo -= 1;
    p.shotsFired += 1;
    p.fireCooldown = stats.fireInterval;

    if (p.empoweredMagShots > 0) {
      p.empoweredMagShots -= 1;
    }

    if (this.hasUpgrade('fireball') && p.shotsFired % 5 === 0 && p.fireballCooldown <= 0) {
      this.fireFireball(stats, sounds);
    }

    if (p.ammo <= 0) {
      if (p.weaponId === 'crossbow') {
        this.spawnCrossbowVortex();
      }
      if (this.hasUpgrade('ice_shards')) {
        this.fireIceShards(stats);
      }
      if (p.synergies.includes('lightning_drum')) {
        this.fireLightningDrumBurst(stats, sounds);
      }
      this.beginReload(stats);
    }
  }

  private beginReload(stats: EffectiveCombatStats): void {
    const p = this.state.player;
    p.isReloading = true;
    p.reloadDuration = stats.reloadTime;
    p.reloadTimer = stats.reloadTime;
  }

  private completeReload(stats: EffectiveCombatStats, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    p.isReloading = false;
    p.reloadTimer = 0;
    p.ammo = p.maxAmmo;
    p.reloadsCompleted += 1;
    sounds.push('reload_done');

    if (this.hasUpgrade('fresh_clip')) {
      p.freshClipTimer = 1.5;
    }

    // Pasivas únicas de arma activas desde el segundo 0
    if (p.weaponId === 'revolver' && p.reloadsCompleted % 4 === 0) {
      p.empoweredMagShots = p.maxAmmo;
      p.aceIgnitionTimer = 1.25;
      this.addShake(3.2);
      this.spawnParticles(p.x, p.y, DAWN_PALETTE.crimson, 8, 130);
      this.spawnFloatingText(p.x, p.y - 24, '* AS CARGADO', DAWN_PALETTE.cream);
    } else if (p.weaponId === 'shotgun') {
      this.triggerShotgunFireWave(stats, sounds);
    }

    if (p.synergies.includes('reload_storm')) {
      p.generatorTimer = 2.0;
      const dmg = this.computeLightningDamage(stats, 1.05);
      this.triggerLightningBurst(p.x, p.y, 4, dmg, stats, sounds);
    }
  }

  private triggerShotgunFireWave(stats: EffectiveCombatStats, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    const radius = BALANCE_LIMITS.SHOTGUN_WAVE_RADIUS;
    const waveDmg = Math.round(
      calculateElementalDamage(18, stats.totalShotDamage, 0.12, 14) * stats.elementalDamageMultiplier
    );
    // Cap de 2 huracanes simultáneos para mantener 60-120 FPS en builds de recarga ultrarrápida
    const hurricaneIndices: number[] = [];
    for (let i = 0; i < this.state.shockwaves.length; i++) {
      if (this.state.shockwaves[i].kind === 'fire_hurricane') {
        hurricaneIndices.push(i);
      }
    }
    if (hurricaneIndices.length >= 2) {
      this.state.shockwaves.splice(hurricaneIndices[0], 1);
    }
    this.state.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 16,
      maxRadius: radius,
      color: DAWN_PALETTE.crimson,
      life: BALANCE_LIMITS.SHOTGUN_WAVE_DURATION,
      maxLife: BALANCE_LIMITS.SHOTGUN_WAVE_DURATION,
      kind: 'fire_hurricane'
    });
    this.addShake(4.2);

    for (const enemy of this.state.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const hitRadius = radius + enemy.radius;
      const dSq = dx * dx + dy * dy;
      if (dSq <= hitRadius * hitRadius) {
        enemy.hp -= waveDmg;
        enemy.hitFlashTimer = 0.1;
        this.applyBurn(enemy);
        const d = Math.sqrt(dSq) || 1;
        const push = enemy.isBoss
          ? BALANCE_LIMITS.SHOTGUN_WAVE_BOSS_INITIAL_PUSH
          : BALANCE_LIMITS.SHOTGUN_WAVE_INITIAL_PUSH;
        enemy.x += (dx / d) * push;
        enemy.y += (dy / d) * push;
      }
    }
    sounds.push('blast');
  }

  private spawnCrossbowVortex(): void {
    const p = this.state.player;
    const vortices = this.state.vortices;

    // Priorizar enemigos cercanos que aún no estén atrapados en el núcleo de otro agujero negro activo
    const trappedRadiusSq = Math.round(BALANCE_LIMITS.VORTEX_RADIUS * 0.6) ** 2;
    let target: EnemyState | null = null;
    let bestDistSq = 380 * 380;
    for (let i = 0; i < this.state.enemies.length; i++) {
      const e = this.state.enemies[i];
      if (e.hp <= 0) continue;
      let alreadyTrapped = false;
      for (let v = 0; v < vortices.length; v++) {
        const dvx = e.x - vortices[v].x;
        const dvy = e.y - vortices[v].y;
        if (dvx * dvx + dvy * dvy <= trappedRadiusSq) {
          alreadyTrapped = true;
          break;
        }
      }
      if (alreadyTrapped) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        target = e;
      }
    }

    let vx: number;
    let vy: number;
    if (target) {
      vx = target.x;
      vy = target.y;
    } else {
      // Si no hay enemigos libres, abrir la nueva singularidad hacia aimAngle (desfasando si ya existe una ahí)
      let spawnAngle = p.aimAngle;
      let spawnDist = 165;
      for (let attempt = 0; attempt < vortices.length; attempt++) {
        const candX = p.x + Math.cos(spawnAngle) * spawnDist;
        const candY = p.y + Math.sin(spawnAngle) * spawnDist;
        const clash = vortices.some(
          (vor) => (vor.x - candX) * (vor.x - candX) + (vor.y - candY) * (vor.y - candY) < 56 * 56
        );
        if (!clash) break;
        const stepIdx = attempt + 1;
        const sign = stepIdx % 2 === 1 ? 1 : -1;
        spawnAngle = p.aimAngle + sign * Math.ceil(stepIdx / 2) * 0.46;
        spawnDist = 155 + (stepIdx % 3) * 28;
      }
      vx = p.x + Math.cos(spawnAngle) * spawnDist;
      vy = p.y + Math.sin(spawnAngle) * spawnDist;
    }

    if (vortices.length >= BALANCE_LIMITS.MAX_ACTIVE_VORTICES) {
      vortices.shift();
    }

    vortices.push({
      x: vx,
      y: vy,
      radius: BALANCE_LIMITS.VORTEX_RADIUS,
      life: BALANCE_LIMITS.VORTEX_DURATION,
      maxLife: BALANCE_LIMITS.VORTEX_DURATION
    });
  }

  private firePlayerWeapon(
    stats: EffectiveCombatStats,
    isLastBullet: boolean,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const def = WEAPON_CATALOG[p.weaponId];
    const hasFanBonus = this.hasUpgrade('fan_fire') && p.shotsFired % 2 === 1;
    const count = stats.projectilesPerShot + (hasFanBonus ? 2 : 0);
    const spread = stats.spreadRad + (hasFanBonus ? 0.12 : 0);

    const hasLastStandBonus = isLastBullet && this.hasUpgrade('last_stand');
    const shotDamage = hasLastStandBonus ? Math.round(stats.damage * 1.65) : stats.damage;
    const isEmpoweredShot = p.weaponId === 'revolver' && p.empoweredMagShots > 0;
    const isDragonShot = p.heroId === 'ishamel';
    const shotLeavesFireTrail =
      isDragonShot && this.rng.next() < BALANCE_LIMITS.DRAGON_FIRE_TRAIL_CHANCE;
    const isEclipse = p.heroId === 'eclipse';
    const activeForm: EclipseForm | undefined = isEclipse ? p.eclipseForm : undefined;
    const activePierce = activeForm === 'angel' ? stats.pierce + 1 : stats.pierce;
    const activeKnockback = activeForm === 'demon' ? stats.knockback + 4 : stats.knockback;

    const muzzleDist = 20;
    const startX = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const startY = p.y + Math.sin(p.aimAngle) * muzzleDist;

    for (let i = 0; i < count; i++) {
      const fan = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
      const jitter = (this.rng.next() - 0.5) * (spread * 0.22);
      const angle = p.aimAngle + fan + jitter;

      this.pushPlayerBullet(
        {
          id: this.state.nextEntityId++,
          x: startX,
          y: startY,
          prevX: p.x,
          prevY: p.y,
          vx: Math.cos(angle) * stats.bulletSpeed,
          vy: Math.sin(angle) * stats.bulletSpeed,
          radius: stats.bulletRadius,
          damage: shotDamage,
          life: 1.15,
          pierce: activePierce,
          bouncesLeft: stats.bounces,
          knockback: activeKnockback,
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: false,
          isSplinter: false,
          isEmpowered: isEmpoweredShot,
          isDragon: isDragonShot,
          leavesFireTrail: shotLeavesFireTrail,
          eclipseTag: activeForm,
          hitEnemyIds: []
        },
        true
      );
    }

    if (isEclipse && p.eclipseUnionTimer > 0) {
      this.fireEclipseMirrorVolley(stats, count, spread, shotDamage, isEmpoweredShot, sounds);
    }

    if (hasLastStandBonus && p.lastStandCooldown <= 0) {
      p.lastStandCooldown = BALANCE_LIMITS.LAST_STAND_COOLDOWN;
      const fragDmg = Math.max(6, Math.round(stats.damage * 0.65));
      for (const offset of [-0.18, 0.18]) {
        const angle = p.aimAngle + offset;
        this.pushPlayerBullet(
          {
            id: this.state.nextEntityId++,
            x: startX,
            y: startY,
            prevX: p.x,
            prevY: p.y,
            vx: Math.cos(angle) * (stats.bulletSpeed * 0.95),
            vy: Math.sin(angle) * (stats.bulletSpeed * 0.95),
            radius: 4.5,
            damage: fragDmg,
            life: 0.9,
            pierce: 2,
            bouncesLeft: 0,
            knockback: 12,
            fromGhost: false,
            amplifiedByLens: false,
            isFireball: false,
            isFrostShard: false,
            isSplinter: true,
            hitEnemyIds: []
          },
          false
        );
      }
    }

    p.recoil = Math.min(7, 3 + def.shakeAmount * 0.7);
    p.muzzleFlashTimer = 0.055;
    this.addShake(def.shakeAmount);
    sounds.push('shoot');
  }

  private fireEclipseMirrorVolley(
    stats: EffectiveCombatStats,
    count: number,
    spread: number,
    shotDamage: number,
    isEmpoweredShot: boolean,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const partnerForm: EclipseForm = p.eclipseForm === 'angel' ? 'demon' : 'angel';
    const backAngle = p.aimAngle + Math.PI;
    const startX = p.x + Math.cos(backAngle) * 24;
    const startY = p.y + Math.sin(backAngle) * 24;
    const pierce = partnerForm === 'angel' ? stats.pierce + 1 : stats.pierce;
    const knockback = partnerForm === 'demon' ? stats.knockback + 4 : stats.knockback;

    const bulletMargin = BALANCE_LIMITS.MAX_PLAYER_BULLETS - this.state.bullets.length;
    if (bulletMargin <= 0) {
      // Guardia de 60-120 FPS: aplica impacto elemental/directo en el cono opuesto si no hay margen
      const coneCos = Math.cos(Math.max(0.32, spread * 0.5));
      const bx = Math.cos(backAngle);
      const by = Math.sin(backAngle);
      for (const e of this.state.enemies) {
        if (e.hp <= 0) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 260 || d <= 0.01) continue;
        if ((dx * bx + dy * by) / d >= coneCos) {
          const fakeDmg = Math.max(1, Math.round(shotDamage * 0.85));
          e.hp -= fakeDmg;
          e.hitFlashTimer = 0.08;
          this.applyEclipseBulletEffects(e, partnerForm, fakeDmg, stats, sounds);
        }
      }
      return;
    }

    const spawnCount = Math.min(count, bulletMargin);
    for (let i = 0; i < spawnCount; i++) {
      const fan = spawnCount === 1 ? 0 : (i / (spawnCount - 1) - 0.5) * spread;
      const jitter = (this.rng.next() - 0.5) * (spread * 0.22);
      const angle = backAngle + fan + jitter;

      this.pushPlayerBullet(
        {
          id: this.state.nextEntityId++,
          x: startX,
          y: startY,
          prevX: p.x,
          prevY: p.y,
          vx: Math.cos(angle) * stats.bulletSpeed,
          vy: Math.sin(angle) * stats.bulletSpeed,
          radius: stats.bulletRadius,
          damage: shotDamage,
          life: 1.15,
          pierce,
          bouncesLeft: stats.bounces,
          knockback,
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: false,
          isSplinter: false,
          isEmpowered: isEmpoweredShot,
          eclipseTag: partnerForm,
          fromEclipseTwin: true,
          hitEnemyIds: []
        },
        false
      );
    }
  }

  private applyEclipseBulletEffects(
    enemy: EnemyState,
    tag: EclipseForm,
    appliedDamage: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const stamina = this.resolveEclipseStaminaFactor();

    if (p.eclipseSwapWindowTimer > 0 && !p.eclipseSwapRewardClaimed) {
      p.eclipseSwapRewardClaimed = true;
      this.addEclipseVow(BALANCE_LIMITS.ECLIPSE_VOW_SWAP_HIT);
    }

    if (tag === 'angel') {
      enemy.angelMarkTimer = BALANCE_LIMITS.ECLIPSE_ANGEL_MARK_DURATION;
      if (enemy.demonMarkTimer > 0 && p.eclipseCrossProcCooldown <= 0) {
        p.eclipseCrossProcCooldown = BALANCE_LIMITS.ECLIPSE_CROSS_PROC_COOLDOWN;
        enemy.demonMarkTimer = 0;
        const burst = Math.round(22 * stats.elementalDamageMultiplier * stamina);
        enemy.hp -= burst;
        this.addEclipseVow(BALANCE_LIMITS.ECLIPSE_VOW_CROSS_MARK);
        this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 10, `+${burst}`, DAWN_PALETTE.cream);
        this.triggerDeathExplosion(enemy, 56, Math.round(burst * 0.75), DAWN_PALETTE.cream, false, stats, sounds);
      }
      return;
    }

    // Demonio sereno (Véspera): micro-estallido cercano + marca Ceniza + burn suave
    enemy.demonMarkTimer = BALANCE_LIMITS.ECLIPSE_DEMON_MARK_DURATION;
    enemy.burnTimer = Math.max(enemy.burnTimer, 1.8);
    enemy.burnStacks = Math.max(1, enemy.burnStacks);

    const splashDmg = Math.max(2, Math.round(appliedDamage * BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_FACTOR * stamina));
    const splashRSq = BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_RADIUS * BALANCE_LIMITS.ECLIPSE_DEMON_SPLASH_RADIUS;
    for (let k = 0; k < this.state.enemies.length; k++) {
      const other = this.state.enemies[k];
      if (other.id === enemy.id || other.hp <= 0) continue;
      const dx = other.x - enemy.x;
      const dy = other.y - enemy.y;
      if (dx * dx + dy * dy <= splashRSq) {
        other.hp -= splashDmg;
        other.hitFlashTimer = 0.06;
      }
    }

    if (enemy.angelMarkTimer > 0 && p.eclipseCrossProcCooldown <= 0) {
      p.eclipseCrossProcCooldown = BALANCE_LIMITS.ECLIPSE_CROSS_PROC_COOLDOWN;
      enemy.angelMarkTimer = 0;
      const burst = Math.round(24 * stats.elementalDamageMultiplier * stamina);
      enemy.hp -= burst;
      this.addEclipseVow(BALANCE_LIMITS.ECLIPSE_VOW_CROSS_MARK);
      this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 10, `*${burst}`, DAWN_PALETTE.crimson);
      this.triggerDeathExplosion(enemy, 62, Math.round(burst * 0.75), DAWN_PALETTE.crimson, false, stats, sounds);
    }
  }

  private fireFireball(stats: EffectiveCombatStats, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    p.fireballCooldown = Math.max(0.35, BALANCE_LIMITS.FIREBALL_COOLDOWN * stats.cooldownMultiplier);
    const dmg = Math.round(
      calculateElementalDamage(34, stats.totalShotDamage, 0.22, 26) * stats.elementalDamageMultiplier
    );

    this.pushPlayerBullet(
      {
        id: this.state.nextEntityId++,
        x: p.x + Math.cos(p.aimAngle) * 20,
        y: p.y + Math.sin(p.aimAngle) * 20,
        prevX: p.x,
        prevY: p.y,
        vx: Math.cos(p.aimAngle) * 430,
        vy: Math.sin(p.aimAngle) * 430,
        radius: 9,
        damage: dmg,
        life: 1.35,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 22,
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: true,
        isFrostShard: false,
        isSplinter: false,
        hitEnemyIds: []
      },
      true
    );
    sounds.push('blast');
  }

  private fireIceShards(stats: EffectiveCombatStats): void {
    const p = this.state.player;
    const shardDmg = Math.round(
      calculateElementalDamage(16, stats.totalShotDamage, 0.16, 18) * stats.elementalDamageMultiplier
    );
    for (let i = 0; i < 4; i++) {
      const angle = p.aimAngle + (i * Math.PI) / 2;
      this.pushPlayerBullet(
        {
          id: this.state.nextEntityId++,
          x: p.x,
          y: p.y,
          prevX: p.x,
          prevY: p.y,
          vx: Math.cos(angle) * 480,
          vy: Math.sin(angle) * 480,
          radius: 5,
          damage: shardDmg,
          life: 0.75,
          pierce: 2,
          bouncesLeft: 0,
          knockback: 10,
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: true,
          isSplinter: true,
          hitEnemyIds: []
        },
        false
      );
    }
  }

  private fireLightningDrumBurst(stats: EffectiveCombatStats, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    const burstDmg = Math.max(4, Math.round(stats.damage * 0.65));
    const startX = p.x + Math.cos(p.aimAngle) * 20;
    const startY = p.y + Math.sin(p.aimAngle) * 20;
    for (const offset of [-0.14, 0, 0.14]) {
      const angle = p.aimAngle + offset;
      this.pushPlayerBullet(
        {
          id: this.state.nextEntityId++,
          x: startX,
          y: startY,
          prevX: p.x,
          prevY: p.y,
          vx: Math.cos(angle) * stats.bulletSpeed,
          vy: Math.sin(angle) * stats.bulletSpeed,
          radius: Math.max(3.5, stats.bulletRadius * 0.85),
          damage: burstDmg,
          life: 0.95,
          pierce: Math.max(1, stats.pierce),
          bouncesLeft: stats.bounces,
          knockback: Math.round(stats.knockback * 0.7),
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: false,
          isSplinter: true,
          isDragon: p.heroId === 'ishamel',
          leavesFireTrail:
            p.heroId === 'ishamel' && this.rng.next() < BALANCE_LIMITS.DRAGON_FIRE_TRAIL_CHANCE,
          hitEnemyIds: []
        },
        false
      );
    }
    sounds.push('shoot');
  }

  private updatePassiveStorm(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    if (!this.hasUpgrade('passive_storm') || this.state.enemies.length === 0) {
      return;
    }
    const p = this.state.player;
    p.passiveStormTimer -= dt;
    if (p.passiveStormTimer > 0) {
      return;
    }
    p.passiveStormTimer = Math.max(
      0.85,
      BALANCE_LIMITS.PASSIVE_STORM_INTERVAL * stats.cooldownMultiplier
    );
    this.triggerChainLightning(p.x, p.y, stats, 0.7, sounds);
  }

  private updateSummons(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;

    if (stats.hasMagicLens) {
      p.lensAngle += dt * 1.15;
    }

    if (stats.hasScythes) {
      p.scytheAngle += dt * 3.1 * stats.summonFireRateMultiplier;
      this.applyOrbitalScytheHits(stats, sounds);
    }

    if (stats.hasBabyDragon) {
      this.updateBabyDragonSummon(dt, stats, sounds);
    }

    if (stats.hasDaggers) {
      this.updateErrantDaggersSummon(dt, stats, sounds);
    }

    if (!stats.hasGhost) {
      return;
    }

    p.ghostAngle += dt * 2.4;
    p.ghostCooldown -= dt;
    if (p.ghostCooldown > 0 || this.state.enemies.length === 0) {
      return;
    }

    const gx = p.x + Math.cos(p.ghostAngle) * 52;
    const gy = p.y + Math.sin(p.ghostAngle) * 52;
    const target = this.findSummonTarget(gx, gy, 380);
    if (!target) {
      return;
    }

    const angle = Math.atan2(target.y - gy, target.x - gx);
    const ghostDmg = Math.round(16 * stats.summonDamageMultiplier);

    this.pushPlayerBullet(
      {
        id: this.state.nextEntityId++,
        x: gx,
        y: gy,
        prevX: gx,
        prevY: gy,
        vx: Math.cos(angle) * 520,
        vy: Math.sin(angle) * 520,
        radius: 4.5,
        damage: ghostDmg,
        life: 0.9,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 8,
        fromGhost: true,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: false,
        hitEnemyIds: []
      },
      false
    );

    p.ghostCooldown = Math.max(0.24, 0.65 / stats.summonFireRateMultiplier);
    sounds.push('shoot');
  }

  private updateBabyDragonSummon(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    p.babyDragonAngle += dt * 1.9;
    p.babyDragonCooldown -= dt;
    if (p.babyDragonCooldown > 0 || this.state.enemies.length === 0) {
      return;
    }

    const dx = p.x + Math.cos(p.babyDragonAngle) * 44;
    const dy = p.y + Math.sin(p.babyDragonAngle) * 44;
    const target = this.findSummonTarget(dx, dy, 410);
    if (!target) {
      return;
    }

    const isElder = this.hasUpgrade('elder_dragon');
    const baseAngle = Math.atan2(target.y - dy, target.x - dx);
    const breathDmg = Math.round(BALANCE_LIMITS.BABY_DRAGON_BASE_DAMAGE * stats.summonDamageMultiplier);
    const offsets = isElder ? [-0.12, 0.12] : [0];
    for (const off of offsets) {
      const a = baseAngle + off;
      this.pushPlayerBullet(
        {
          id: this.state.nextEntityId++,
          x: dx,
          y: dy,
          prevX: dx,
          prevY: dy,
          vx: Math.cos(a) * 510,
          vy: Math.sin(a) * 510,
          radius: isElder ? 7 : 5.5,
          damage: breathDmg,
          life: 1.0,
          pierce: isElder ? 2 : 1,
          bouncesLeft: 0,
          knockback: 10,
          fromGhost: true,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: false,
          isSplinter: false,
          isDragon: true,
          leavesFireTrail: this.rng.next() < BALANCE_LIMITS.DRAGON_FIRE_TRAIL_CHANCE,
          hitEnemyIds: []
        },
        false
      );
    }
    p.babyDragonCooldown = Math.max(0.32, BALANCE_LIMITS.BABY_DRAGON_COOLDOWN / stats.summonFireRateMultiplier);
    if (!sounds.includes('shoot')) sounds.push('shoot');
  }

  private updateErrantDaggersSummon(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    p.daggerAngle += dt * 2.8;
    p.daggerCooldown -= dt;
    if (p.daggerCooldown > 0 || this.state.enemies.length === 0) {
      return;
    }

    const daggerCount = this.hasUpgrade('soul_choir') ? 4 : 2;
    const hitIds: number[] = [];
    for (let i = 0; i < daggerCount; i++) {
      const target =
        this.findSummonTarget(p.x, p.y, 440, hitIds) ?? this.findSummonTarget(p.x, p.y, 440);
      if (!target) break;
      hitIds.push(target.id);
      const ox = p.x + Math.cos(p.daggerAngle + (i * Math.PI * 2) / daggerCount) * 34;
      const oy = p.y + Math.sin(p.daggerAngle + (i * Math.PI * 2) / daggerCount) * 34;
      this.spawnHomingDagger(ox, oy, target, stats);
    }
    p.daggerCooldown = Math.max(0.28, BALANCE_LIMITS.DAGGER_COOLDOWN / stats.summonFireRateMultiplier);
    if (!sounds.includes('shoot')) sounds.push('shoot');
  }

  private spawnHomingDagger(
    ox: number,
    oy: number,
    target: EnemyState,
    stats: EffectiveCombatStats
  ): void {
    const angle = Math.atan2(target.y - oy, target.x - ox);
    const dmg = Math.round(BALANCE_LIMITS.DAGGER_BASE_DAMAGE * stats.summonDamageMultiplier);
    this.pushPlayerBullet(
      {
        id: this.state.nextEntityId++,
        x: ox,
        y: oy,
        prevX: ox,
        prevY: oy,
        vx: Math.cos(angle) * 610,
        vy: Math.sin(angle) * 610,
        radius: 4.5,
        damage: dmg,
        life: 0.9,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 9,
        fromGhost: true,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: false,
        isDagger: true,
        hitEnemyIds: []
      },
      false
    );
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

  private applyOrbitalScytheHits(stats: EffectiveCombatStats, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    const orbitRadius = 68;
    const scytheDmg = Math.round(18 * stats.summonDamageMultiplier);
    const inheritsElements = this.hasUpgrade('spectral_bond');

    for (let s = 0; s < 2; s++) {
      const angle = p.scytheAngle + s * Math.PI;
      const sx = p.x + Math.cos(angle) * orbitRadius;
      const sy = p.y + Math.sin(angle) * orbitRadius;

      for (const enemy of this.state.enemies) {
        if (enemy.hp <= 0 || enemy.scytheHitCooldown > 0) continue;
        const dx = enemy.x - sx;
        const dy = enemy.y - sy;
        const hitDist = enemy.radius + 15;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          enemy.hp -= scytheDmg;
          enemy.hitFlashTimer = 0.08;
          enemy.scytheHitCooldown = BALANCE_LIMITS.SCYTHE_HIT_COOLDOWN;

          const pushDx = enemy.x - p.x;
          const pushDy = enemy.y - p.y;
          const pushDist = Math.hypot(pushDx, pushDy) || 1;
          const push = enemy.isBoss ? 6 : 24;
          enemy.x += (pushDx / pushDist) * push;
          enemy.y += (pushDy / pushDist) * push;

          if (inheritsElements) {
            if (stats.hasFire) this.applyBurn(enemy);
            if (stats.hasFrost) this.applyChill(enemy, stats);
          }

          if (!sounds.includes('hit')) sounds.push('hit');
        }
      }
    }
  }

  private updateVortexAndFrostZones(dt: number, stats: EffectiveCombatStats): void {
    const vortices = this.state.vortices;
    if (vortices.length > 0) {
      let vWrite = 0;
      for (let i = 0; i < vortices.length; i++) {
        const vortex = vortices[i];
        vortex.life -= dt;
        if (vortex.life <= 0) {
          this.state.shockwaves.push({
            x: vortex.x,
            y: vortex.y,
            radius: 4,
            maxRadius: 32,
            color: DAWN_PALETTE.cream,
            life: 0.24,
            maxLife: 0.24,
            kind: 'vortex_collapse'
          });
          continue;
        }
        vortices[vWrite++] = vortex;
      }
      vortices.length = vWrite;

      if (vortices.length > 0) {
        this.applyVorticesToEnemies(dt, vortices);
      }
    }

    const zones = this.state.frostZones;
    let writeIdx = 0;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      z.life -= dt;
      if (z.life <= 0) continue;

      const rSq = z.radius * z.radius;
      for (const enemy of this.state.enemies) {
        if (enemy.hp <= 0) continue;
        const dx = enemy.x - z.x;
        const dy = enemy.y - z.y;
        if (dx * dx + dy * dy <= rSq) {
          this.applyChill(enemy, stats);
        }
      }
      zones[writeIdx++] = z;
    }
    zones.length = writeIdx;
  }

  private applyVorticesToEnemies(dt: number, vortices: GravityVortexState[]): void {
    for (const enemy of this.state.enemies) {
      if (enemy.hp <= 0) continue;

      let pullVx = 0;
      let pullVy = 0;
      let insideAnyVortex = false;

      for (let v = 0; v < vortices.length; v++) {
        const vortex = vortices[v];
        const dx = vortex.x - enemy.x;
        const dy = vortex.y - enemy.y;
        const dSq = dx * dx + dy * dy;
        const rSq = vortex.radius * vortex.radius;
        if (dSq > rSq) continue;

        insideAnyVortex = true;
        if (dSq <= 16) continue;

        const d = Math.sqrt(dSq);
        const prox = Math.max(0, 1 - d / vortex.radius);
        const singlePull = enemy.isBoss
          ? BALANCE_LIMITS.VORTEX_BOSS_PULL_SPEED
          : BALANCE_LIMITS.VORTEX_PULL_MIN_SPEED +
            (BALANCE_LIMITS.VORTEX_PULL_SPEED - BALANCE_LIMITS.VORTEX_PULL_MIN_SPEED) * prox;
        pullVx += (dx / d) * singlePull;
        pullVy += (dy / d) * singlePull;
      }

      if (!insideAnyVortex) {
        if (enemy.vortexExposureTimer > 0) {
          enemy.vortexExposureTimer = Math.max(
            0,
            enemy.vortexExposureTimer - dt * BALANCE_LIMITS.VORTEX_FATIGUE_DECAY_FACTOR
          );
        }
        continue;
      }

      // Fatiga Gravitatoria (anti-bucle): tras 1.5s atrapado rompe la órbita con 70% menos tracción
      if (enemy.vortexResistTimer <= 0) {
        enemy.vortexExposureTimer += dt;
        if (enemy.vortexExposureTimer >= BALANCE_LIMITS.VORTEX_FATIGUE_EXPOSURE_SECONDS) {
          enemy.vortexExposureTimer = 0;
          enemy.vortexResistTimer = BALANCE_LIMITS.VORTEX_RESIST_DURATION_SECONDS;
          this.spawnParticles(enemy.x, enemy.y, DAWN_PALETTE.cream, 2, 70);
        }
      }

      if (pullVx === 0 && pullVy === 0) continue;

      const maxPull = enemy.isBoss
        ? BALANCE_LIMITS.VORTEX_BOSS_MAX_TOTAL_PULL_SPEED
        : BALANCE_LIMITS.VORTEX_MAX_TOTAL_PULL_SPEED;
      const mag = Math.hypot(pullVx, pullVy);
      if (mag > maxPull) {
        pullVx = (pullVx / mag) * maxPull;
        pullVy = (pullVy / mag) * maxPull;
      }

      const resistFactor =
        enemy.vortexResistTimer > 0 ? BALANCE_LIMITS.VORTEX_RESIST_PULL_FACTOR : 1;
      enemy.x += pullVx * resistFactor * dt;
      enemy.y += pullVy * resistFactor * dt;
    }
  }

  private updateActiveFireHurricanes(dt: number): void {
    const waves = this.state.shockwaves;
    for (let i = 0; i < waves.length; i++) {
      const sw = waves[i];
      if (
        sw.kind !== 'fire_hurricane' ||
        sw.life <= BALANCE_LIMITS.SHOTGUN_HURRICANE_ACTIVE_MIN_LIFE
      ) {
        continue;
      }

      for (const enemy of this.state.enemies) {
        if (enemy.hp <= 0) continue;
        const dx = enemy.x - sw.x;
        const dy = enemy.y - sw.y;
        const hitRadius = sw.maxRadius + enemy.radius;
        const dSq = dx * dx + dy * dy;
        if (dSq > hitRadius * hitRadius) continue;

        const d = Math.sqrt(dSq) || 1;
        const pushSpeed = enemy.isBoss
          ? BALANCE_LIMITS.SHOTGUN_HURRICANE_BOSS_PUSH_SPEED
          : BALANCE_LIMITS.SHOTGUN_HURRICANE_PUSH_SPEED;
        enemy.x += (dx / d) * pushSpeed * dt;
        enemy.y += (dy / d) * pushSpeed * dt;

        if (enemy.burnTimer <= 0) {
          this.applyBurn(enemy);
        }
      }
    }
  }

  private updateMageElementalCycle(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    if (p.heroId !== 'mage') {
      return;
    }

    p.mageElementTimer -= dt;
    if (
      p.pendingMageElement === null &&
      p.mageElementTimer <= BALANCE_LIMITS.MAGE_ELEMENT_TELEGRAPH_SECONDS
    ) {
      const pool: MageElement[] = (['fire', 'frost', 'lightning', 'nature'] as MageElement[]).filter(
        (el) => el !== p.lastMageElement
      );
      const idx = Math.min(pool.length - 1, Math.floor(this.rng.next() * pool.length));
      p.pendingMageElement = pool[idx];
    }

    if (p.mageElementTimer > 0) {
      return;
    }

    const element = p.pendingMageElement ?? 'fire';
    p.lastMageElement = element;
    p.pendingMageElement = null;
    p.mageElementTimer = Math.max(2.0, BALANCE_LIMITS.MAGE_ELEMENT_INTERVAL * stats.cooldownMultiplier);
    this.castMageElement(element, stats, sounds);
  }

  private castMageElement(
    element: MageElement,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const nearest = this.findNearestEnemy(p.x, p.y, 440);
    const baseAngle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : p.aimAngle;

    if (element === 'fire') {
      const flareDmg = Math.round(
        calculateElementalDamage(26, stats.totalShotDamage, 0.18, 22) *
          stats.elementalDamageMultiplier
      );
      for (const offset of [-0.22, 0, 0.22]) {
        const angle = baseAngle + offset;
        this.pushPlayerBullet(
          {
            id: this.state.nextEntityId++,
            x: p.x + Math.cos(angle) * 20,
            y: p.y + Math.sin(angle) * 20,
            prevX: p.x,
            prevY: p.y,
            vx: Math.cos(angle) * 420,
            vy: Math.sin(angle) * 420,
            radius: 8,
            damage: flareDmg,
            life: 1.05,
            pierce: 2,
            bouncesLeft: 0,
            knockback: 18,
            fromGhost: false,
            amplifiedByLens: false,
            isFireball: true,
            isFrostShard: false,
            isSplinter: false,
            hitEnemyIds: []
          },
          false
        );
      }
      this.spawnFloatingText(p.x, p.y - 30, 'LLAMARADA', DAWN_PALETTE.crimson);
      this.pushMageCastBurst(DAWN_PALETTE.crimson);
      sounds.push('blast');
      return;
    }

    if (element === 'frost') {
      const chipDmg = Math.round(
        calculateElementalDamage(12, stats.totalShotDamage, 0.12, 14) *
          stats.elementalDamageMultiplier
      );
      const targets = this.pickScatteredEnemyPositions(3, 155, baseAngle);
      for (let i = 0; i < targets.length; i++) {
        const pt = targets[i];
        if (this.state.frostZones.length >= BALANCE_LIMITS.MAX_FROST_ZONES) {
          this.state.frostZones.shift();
        }
        this.state.frostZones.push({
          x: pt.x,
          y: pt.y,
          radius: 62,
          life: 2.2,
          maxLife: 2.2
        });
        this.state.shockwaves.push({
          x: pt.x,
          y: pt.y,
          radius: 10,
          maxRadius: 62,
          color: DAWN_PALETTE.cream,
          life: 0.24,
          maxLife: 0.24
        });
        for (const enemy of this.state.enemies) {
          if (enemy.hp <= 0) continue;
          const dx = enemy.x - pt.x;
          const dy = enemy.y - pt.y;
          if (dx * dx + dy * dy <= 62 * 62) {
            enemy.hp -= chipDmg;
            enemy.hitFlashTimer = 0.08;
            this.applyChill(enemy, stats);
          }
        }
      }
      this.spawnFloatingText(p.x, p.y - 30, 'ESCARCHA', DAWN_PALETTE.cream);
      this.pushMageCastBurst(DAWN_PALETTE.cream);
      if (!sounds.includes('blast')) sounds.push('blast');
      return;
    }

    if (element === 'lightning') {
      const dmg = this.computeLightningDamage(stats, 0.9);
      this.triggerLightningBurst(p.x, p.y, 3, dmg, stats, sounds, nearest ?? undefined, true);
      this.spawnFloatingText(p.x, p.y - 30, 'TORMENTA', DAWN_PALETTE.cream);
      this.pushMageCastBurst(DAWN_PALETTE.cream);
      return;
    }

    // Naturaleza: Raíces del Pantano que inmovilizan comunes y ralentizan Jefes
    const roots = this.pickScatteredEnemyPositions(2, 145, baseAngle);
    for (let i = 0; i < roots.length; i++) {
      const pt = roots[i];
      if (this.state.rootZones.length >= BALANCE_LIMITS.MAX_ROOT_ZONES) {
        this.state.rootZones.shift();
      }
      this.state.rootZones.push({
        x: pt.x,
        y: pt.y,
        radius: BALANCE_LIMITS.ROOT_ZONE_RADIUS,
        life: BALANCE_LIMITS.ROOT_ZONE_DURATION,
        maxLife: BALANCE_LIMITS.ROOT_ZONE_DURATION
      });
    }
    this.spawnFloatingText(p.x, p.y - 30, 'RAÍCES', DAWN_PALETTE.sage);
    this.pushMageCastBurst(DAWN_PALETTE.sage);
    if (!sounds.includes('blast')) sounds.push('blast');
  }

  private pushMageCastBurst(color: string): void {
    const p = this.state.player;
    const facingLeft = Math.cos(p.aimAngle) < 0;
    this.state.shockwaves.push({
      x: p.x + (facingLeft ? 28 : -28),
      y: p.y - 26,
      radius: 10,
      maxRadius: 46,
      color,
      life: 0.24,
      maxLife: 0.24
    });
  }

  private pickScatteredEnemyPositions(
    count: number,
    fallbackDist: number,
    fallbackAngle: number
  ): { x: number; y: number }[] {
    const p = this.state.player;
    const chosen: { x: number; y: number }[] = [];
    const alive = this.state.enemies
      .filter((e) => e.hp > 0)
      .sort(
        (a, b) =>
          (a.x - p.x) * (a.x - p.x) +
          (a.y - p.y) * (a.y - p.y) -
          ((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y))
      );

    for (let i = 0; i < alive.length && chosen.length < count; i++) {
      const e = alive[i];
      const tooClose = chosen.some(
        (c) => (c.x - e.x) * (c.x - e.x) + (c.y - e.y) * (c.y - e.y) < 76 * 76
      );
      if (!tooClose) {
        chosen.push({ x: e.x, y: e.y });
      }
    }

    while (chosen.length < count) {
      const step = chosen.length;
      const spreadAngle = fallbackAngle + (step === 0 ? 0 : step % 2 === 1 ? 0.55 : -0.55);
      chosen.push({
        x: p.x + Math.cos(spreadAngle) * (fallbackDist + step * 24),
        y: p.y + Math.sin(spreadAngle) * (fallbackDist + step * 24)
      });
    }
    return chosen;
  }

  private extendFireTrailSegment(bullet: BulletState): void {
    const trails = this.state.fireTrails;
    if (bullet.trailSegmentId !== undefined) {
      for (let i = trails.length - 1; i >= 0; i--) {
        const seg = trails[i];
        if (seg.id === bullet.trailSegmentId) {
          seg.x2 = bullet.x;
          seg.y2 = bullet.y;
          return;
        }
      }
    }

    if (trails.length >= BALANCE_LIMITS.MAX_FIRE_TRAIL_SEGMENTS) {
      trails.shift();
    }
    const id = this.state.nextEntityId++;
    bullet.trailSegmentId = id;
    trails.push({
      id,
      bulletId: bullet.id,
      x1: bullet.prevX,
      y1: bullet.prevY,
      x2: bullet.x,
      y2: bullet.y,
      halfWidth: BALANCE_LIMITS.FIRE_TRAIL_HALF_WIDTH,
      life: BALANCE_LIMITS.FIRE_TRAIL_DURATION,
      maxLife: BALANCE_LIMITS.FIRE_TRAIL_DURATION
    });
  }

  private updateFireTrailsAndRootZones(dt: number, stats: EffectiveCombatStats): void {
    // 1. Estelas de fuego de Ishamel — escalan 100% con Daño de Invocación (cero double-dip de bala)
    const trails = this.state.fireTrails;
    if (trails.length > 0) {
      let tWrite = 0;
      for (let i = 0; i < trails.length; i++) {
        const seg = trails[i];
        seg.life -= dt;
        if (seg.life > 0) {
          trails[tWrite++] = seg;
        }
      }
      trails.length = tWrite;

      if (trails.length > 0) {
        const elderBonus = this.hasUpgrade('elder_dragon') ? 1.2 : 1;
        const trailDmg = Math.max(
          1,
          Math.round(BALANCE_LIMITS.FIRE_TRAIL_BASE_DAMAGE * stats.summonDamageMultiplier * elderBonus)
        );
        const trailBurns = this.hasUpgrade('scorching_breath');
        const hasPyre = this.state.player.synergies.includes('draconic_pyre');
        for (let eIdx = 0; eIdx < this.state.enemies.length; eIdx++) {
          const enemy = this.state.enemies[eIdx];
          if (enemy.hp <= 0 || enemy.dragonTrailCooldown > 0) continue;

          for (let sIdx = 0; sIdx < trails.length; sIdx++) {
            const seg = trails[sIdx];
            const hitR = enemy.radius + seg.halfWidth;
            if (distSqPointToSegment(enemy.x, enemy.y, seg.x1, seg.y1, seg.x2, seg.y2) <= hitR * hitR) {
              const predatorMult = this.resolvePredatorEchoMultiplier(enemy);
              const finalTrailDmg = Math.round(trailDmg * predatorMult);
              enemy.hp -= finalTrailDmg;
              enemy.hitFlashTimer = 0.08;
              enemy.dragonTrailCooldown = BALANCE_LIMITS.FIRE_TRAIL_HIT_COOLDOWN;
              if (trailBurns) this.applyBurn(enemy);
              if (hasPyre && enemy.burnTimer > 0) {
                enemy.hp -= Math.round(14 * stats.elementalDamageMultiplier);
              }
              this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 4, `${finalTrailDmg}`, DAWN_PALETTE.crimson);
              this.spawnParticles(enemy.x, enemy.y, DAWN_PALETTE.crimson, 1, 55);
              break;
            }
          }
        }
      }
    }

    // 2. Zonas de Raíces de Naturaleza (Mago Errante) — escalan con Daño Elemental
    const roots = this.state.rootZones;
    if (roots.length > 0) {
      let rWrite = 0;
      for (let i = 0; i < roots.length; i++) {
        const z = roots[i];
        z.life -= dt;
        if (z.life > 0) {
          roots[rWrite++] = z;
        }
      }
      roots.length = rWrite;

      if (roots.length > 0) {
        const rootDmg = Math.max(
          1,
          Math.round(
            calculateElementalDamage(10, stats.totalShotDamage, 0.1, 12) *
              stats.elementalDamageMultiplier
          )
        );
        for (let eIdx = 0; eIdx < this.state.enemies.length; eIdx++) {
          const enemy = this.state.enemies[eIdx];
          if (enemy.hp <= 0) continue;

          for (let zIdx = 0; zIdx < roots.length; zIdx++) {
            const z = roots[zIdx];
            const dx = enemy.x - z.x;
            const dy = enemy.y - z.y;
            const hitR = z.radius + enemy.radius * 0.5;
            if (dx * dx + dy * dy > hitR * hitR) continue;

            if (enemy.rootResistTimer <= 0) {
              if (enemy.isBoss) {
                enemy.chillTimer = Math.max(enemy.chillTimer, BALANCE_LIMITS.ROOT_BOSS_SLOW_DURATION);
                enemy.rootResistTimer = BALANCE_LIMITS.ROOT_BOSS_COOLDOWN;
              } else {
                enemy.rootTimer = BALANCE_LIMITS.ROOT_COMMON_DURATION;
                enemy.rootResistTimer = BALANCE_LIMITS.ROOT_RESIST_DURATION;
              }
            }
            if (this.hasUpgrade('venom_sprout')) {
              this.applyVenom(enemy);
            }
            if (enemy.rootTickCooldown <= 0) {
              enemy.hp -= rootDmg;
              enemy.hitFlashTimer = 0.08;
              enemy.rootTickCooldown = BALANCE_LIMITS.ROOT_TICK_COOLDOWN;
              this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 6, `${rootDmg}`, DAWN_PALETTE.sage);
            }
            break;
          }
        }
      }
    }
  }

  private updateSpawning(dt: number): void {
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
    for (const e of this.state.enemies) {
      if (e.hp > 0 && isRangedEnemyKind(e.kind)) {
        activeRanged += 1;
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
        activeRanged
      );
      if (isRangedEnemyKind(spawned.kind)) {
        activeRanged += 1;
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
    const p = this.state.player;
    const bullets = this.state.bullets;
    const hasLens = stats.hasMagicLens;
    const lensX = hasLens ? p.x + Math.cos(p.lensAngle) * 82 : 0;
    const lensY = hasLens ? p.y + Math.sin(p.lensAngle) * 82 : 0;
    const hasPiercingPrism = p.synergies.includes('piercing_prism');

    let writeIdx = 0;

    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        continue;
      }

      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.isDragon && b.leavesFireTrail) {
        this.extendFireTrailSegment(b);
      }

      if (hasLens && !b.fromGhost && !b.amplifiedByLens) {
        const ldx = b.x - lensX;
        const ldy = b.y - lensY;
        if (ldx * ldx + ldy * ldy <= 26 * 26) {
          b.amplifiedByLens = true;
          b.damage = Math.round(b.damage * stats.magicLensDamageMultiplier);
          b.radius = Math.min(
            BALANCE_LIMITS.MAX_PLAYER_BULLET_RADIUS,
            b.radius * (hasPiercingPrism ? 1.55 : 1.35)
          );
          if (hasPiercingPrism) {
            b.pierce += 2;
          }
        }
      }

      let alive = true;
      for (let j = 0; j < this.state.enemies.length; j++) {
        const enemy = this.state.enemies[j];
        if (enemy.hp <= 0 || b.hitEnemyIds.includes(enemy.id)) {
          continue;
        }

        const dx = enemy.x - b.x;
        const dy = enemy.y - b.y;
        const hitDist = enemy.radius + b.radius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          this.applyBulletHit(enemy, b, stats, sounds);
          b.hitEnemyIds.push(enemy.id);

          if (b.bouncesLeft > 0) {
            const nextTarget = this.findNearestEnemy(enemy.x, enemy.y, 260, b.hitEnemyIds);
            if (nextTarget) {
              b.bouncesLeft -= 1;
              const maxBounceDmg = Math.max(12, Math.round(stats.damage * 2.5));
              b.damage = Math.min(
                maxBounceDmg,
                Math.max(1, Math.round(b.damage * stats.ricochetDamageFactor))
              );
              const speed = Math.hypot(b.vx, b.vy);
              const angle = Math.atan2(nextTarget.y - b.y, nextTarget.x - b.x);
              b.vx = Math.cos(angle) * speed;
              b.vy = Math.sin(angle) * speed;
              if (b.isDragon && b.leavesFireTrail) {
                // Abrir una nueva línea de fuego independiente para la trayectoria del rebote
                b.trailSegmentId = undefined;
              }
              if (p.synergies.includes('rebound_echo') && p.reboundEchoCooldown <= 0) {
                p.reboundEchoCooldown = BALANCE_LIMITS.REBOUND_ECHO_COOLDOWN;
                this.spawnHomingDagger(b.x, b.y, nextTarget, stats);
              }
              continue;
            }
          }

          b.pierce -= 1;
          if (b.pierce <= 0) {
            alive = false;
            break;
          }
        }
      }

      if (alive) {
        bullets[writeIdx++] = b;
      }
    }

    bullets.length = writeIdx;
  }

  private applyBulletHit(
    enemy: EnemyState,
    bullet: BulletState,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const pierceBonusMult =
      stats.pierceBonusPerHit > 0 && bullet.hitEnemyIds.length > 0
        ? 1 + Math.min(0.8, bullet.hitEnemyIds.length * stats.pierceBonusPerHit)
        : 1;
    const predatorMult = bullet.fromGhost ? this.resolvePredatorEchoMultiplier(enemy) : 1;
    const angelVulnMult =
      enemy.angelMarkTimer > 0 ? 1 + BALANCE_LIMITS.ECLIPSE_ANGEL_VULN_BONUS : 1;
    const appliedDamage = Math.max(
      1,
      Math.round(bullet.damage * pierceBonusMult * predatorMult * angelVulnMult)
    );
    enemy.hp -= appliedDamage;
    enemy.hitFlashTimer = 0.085;

    if (bullet.eclipseTag) {
      this.applyEclipseBulletEffects(enemy, bullet.eclipseTag, appliedDamage, stats, sounds);
    }

    if (bullet.fromGhost && this.hasUpgrade('scorching_breath')) {
      this.applyBurn(enemy);
    }
    if (
      bullet.fromGhost &&
      this.hasUpgrade('ember_scales') &&
      p.fireballCooldown <= 0 &&
      enemy.burnTimer > 0
    ) {
      p.fireballCooldown = BALANCE_LIMITS.EMBER_SCALE_BLAST_COOLDOWN;
      this.triggerDeathExplosion(
        enemy,
        48,
        Math.round(14 * stats.summonDamageMultiplier),
        DAWN_PALETTE.crimson,
        false,
        stats,
        sounds
      );
    }
    if (
      bullet.fromGhost &&
      p.synergies.includes('draconic_pyre') &&
      enemy.burnTimer > 0
    ) {
      enemy.hp -= Math.round(14 * stats.elementalDamageMultiplier);
    }

    if (bullet.isFireball) {
      this.detonateFireball(bullet.x, bullet.y, appliedDamage, sounds);
    }

    const canTriggerElements = !bullet.fromGhost || this.hasUpgrade('spectral_bond');

    if (
      canTriggerElements &&
      stats.hasThornSeed &&
      p.thornSeedCooldown <= 0 &&
      this.rng.next() < 0.22 + stats.elementalProcBonus * 0.5
    ) {
      p.thornSeedCooldown = BALANCE_LIMITS.THORN_SEED_COOLDOWN;
      this.spawnRootZoneAt(enemy.x, enemy.y);
    }

    if (bullet.isFrostShard) {
      this.applyChill(enemy, stats);
    } else if (
      canTriggerElements &&
      stats.hasFrost &&
      this.rng.next() < 0.35 + stats.elementalProcBonus
    ) {
      this.applyChill(enemy, stats);
    }

    if (
      canTriggerElements &&
      stats.hasFire &&
      this.rng.next() < 0.5 + stats.elementalProcBonus
    ) {
      this.applyBurn(enemy);
    }

    // Rayo en Cadena (T1 Rayo): se activa cada 3 impactos de bala principal (CD interno 0.22s)
    if (
      stats.hasLightning &&
      !bullet.fromGhost &&
      !bullet.isSplinter &&
      !bullet.isFireball &&
      !bullet.isFrostShard
    ) {
      p.lightningHitCounter += 1;
      if (
        p.lightningHitCounter >= BALANCE_LIMITS.CHAIN_LIGHTNING_HITS_REQUIRED &&
        p.chainLightningCooldown <= 0
      ) {
        p.lightningHitCounter = 0;
        p.chainLightningCooldown = BALANCE_LIMITS.CHAIN_LIGHTNING_COOLDOWN;
        this.triggerChainLightning(enemy.x, enemy.y, stats, 1, sounds, enemy);
      }
    }

    // Pasiva de Subfusiles Tormenta: Chispa Viva (10% al impactar, CD 0.22s)
    if (
      p.weaponId === 'smg' &&
      !bullet.fromGhost &&
      !bullet.isSplinter &&
      p.sparkCooldown <= 0 &&
      this.rng.next() < 0.1
    ) {
      p.sparkCooldown = BALANCE_LIMITS.SMG_SPARK_COOLDOWN;
      const sparkDmg = Math.round(
        (14 + this.countLightningNodes() * 5) * stats.elementalDamageMultiplier
      );
      this.triggerLightningBurst(enemy.x, enemy.y, 1, sparkDmg, stats, sounds);
    }

    if (enemy.hp <= 0 && bullet.fromGhost && this.hasUpgrade('spectral_harvest') && p.spectralHarvestCooldown <= 0) {
      const next = this.findNearestEnemy(enemy.x, enemy.y, 340, [enemy.id]);
      if (next) {
        p.spectralHarvestCooldown = BALANCE_LIMITS.SPECTRAL_HARVEST_COOLDOWN;
        this.spawnHomingDagger(enemy.x, enemy.y, next, stats);
      }
    }

    // Balas Segadoras (T3 Balística): ejecuta comunes <15% HP
    if (
      !enemy.isBoss &&
      enemy.hp > 0 &&
      this.hasUpgrade('reaper_rounds') &&
      enemy.hp / enemy.maxHp < 0.15
    ) {
      enemy.hp = 0;
    }

    const kbFactor = enemy.isBoss ? 0.18 : enemy.kind === 'brute' ? 0.45 : 1;
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
    enemy.x += (bullet.vx / speed) * bullet.knockback * kbFactor;
    enemy.y += (bullet.vy / speed) * bullet.knockback * kbFactor;

    this.spawnFloatingText(
      enemy.x,
      enemy.y - enemy.radius - 4,
      `${appliedDamage}`,
      bullet.isEmpowered ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream
    );
    if (bullet.isEmpowered) {
      this.spawnParticles(bullet.x, bullet.y, DAWN_PALETTE.crimson, 5, 135);
      this.spawnParticles(bullet.x, bullet.y, DAWN_PALETTE.cream, 3, 110);
      let aceImpacts = 0;
      for (let k = 0; k < this.state.shockwaves.length; k++) {
        if (this.state.shockwaves[k].kind === 'ace_impact') aceImpacts++;
      }
      if (aceImpacts < 6) {
        this.state.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          radius: 8,
          maxRadius: 30,
          color: DAWN_PALETTE.crimson,
          life: 0.24,
          maxLife: 0.24,
          kind: 'ace_impact'
        });
      }
    } else {
      this.spawnParticles(bullet.x, bullet.y, DAWN_PALETTE.cream, 3, 95);
    }

    if (!sounds.includes('hit')) {
      sounds.push('hit');
    }
  }

  private detonateFireball(x: number, y: number, damage: number, sounds: GameSoundEvent[]): void {
    const radius = 68;
    const rSq = radius * radius;
    this.state.shockwaves.push({
      x,
      y,
      radius: 12,
      maxRadius: radius,
      color: DAWN_PALETTE.crimson,
      life: 0.24,
      maxLife: 0.24
    });

    for (const enemy of this.state.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - x;
      const dy = enemy.y - y;
      if (dx * dx + dy * dy <= rSq) {
        enemy.hp -= Math.round(damage * 0.75);
        enemy.hitFlashTimer = 0.1;
        this.applyBurn(enemy);
      }
    }
    sounds.push('blast');
  }

  private applyBurn(enemy: EnemyState): void {
    enemy.burnTimer = 3.0;
    enemy.burnStacks = Math.min(3, Math.max(1, enemy.burnStacks + 1));
  }

  private applyChill(enemy: EnemyState, stats: EffectiveCombatStats): void {
    const duration = enemy.isBoss ? BALANCE_LIMITS.BOSS_CHILL_MAX_DURATION : 2.0;
    enemy.chillTimer = Math.max(enemy.chillTimer, duration);

    if (this.state.player.synergies.includes('frost_fire')) {
      this.applyBurn(enemy);
    }

    if (this.hasUpgrade('frostbite') && enemy.frostbiteCooldown <= 0) {
      const pct = enemy.isBoss
        ? BALANCE_LIMITS.BOSS_FROSTBITE_HP_PCT
        : BALANCE_LIMITS.COMMON_FROSTBITE_HP_PCT;
      const dmg = Math.max(4, Math.round(enemy.maxHp * pct));
      enemy.hp -= dmg;
      enemy.frostbiteCooldown = enemy.isBoss
        ? BALANCE_LIMITS.BOSS_FROSTBITE_COOLDOWN
        : BALANCE_LIMITS.COMMON_FROSTBITE_COOLDOWN;
      this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 8, `*${dmg}`, DAWN_PALETTE.cream);
    }

    // Evitar parámetro sin uso si el compilador estricto avisa
    void stats;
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
        enemy.kind === 'shadow'
          ? 9.2
          : enemy.kind === 'eyebat'
            ? 8.4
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
        this.updateBossBehavior(enemy, dt, toPx / dist, toPy / dist, chillFactor);
      } else {
        const moveFactor = enemy.rootTimer > 0 ? 0 : moveChillFactor;
        enemy.x += (toPx / dist) * enemy.speed * moveFactor * dt;
        enemy.y += (toPy / dist) * enemy.speed * moveFactor * dt;

        if (isRangedEnemyKind(enemy.kind)) {
          this.updateFairRangedEnemyAttack(enemy, dt, dist, toPx / dist, toPy / dist, stats, hasBossActive);
        } else if (dist <= enemy.radius + 54 && enemy.meleeAnimCooldown <= 0) {
          enemy.attackAnimTimer = enemy.kind === 'brute' ? 0.36 : 0.28;
          enemy.meleeAnimCooldown = enemy.kind === 'brute' ? 0.95 : 0.72;
        }
      }

      const touchDist = enemy.radius + BALANCE_LIMITS.PLAYER_HURT_HITBOX_RADIUS;
      if (toPx * toPx + toPy * toPy <= touchDist * touchDist) {
        if (!enemy.isBoss && !isRangedEnemyKind(enemy.kind)) {
          enemy.attackAnimTimer = Math.max(enemy.attackAnimTimer, enemy.kind === 'brute' ? 0.36 : 0.28);
        }
        this.damagePlayer(sounds);
      }

      enemies[writeIdx++] = enemy;
    }

    enemies.length = writeIdx;
  }

  private relocateFarEnemy(enemy: EnemyState): void {
    const p = this.state.player;
    const moving = Math.hypot(p.vx, p.vy) > 25;
    const baseAngle = moving ? Math.atan2(p.vy, p.vx) : this.rng.next() * Math.PI * 2;
    const spread = moving ? (this.rng.next() - 0.5) * Math.PI * 1.15 : 0;
    const angle = baseAngle + spread;
    const spawnDist = 460 + this.rng.next() * 200;

    enemy.x = p.x + Math.cos(angle) * spawnDist;
    enemy.y = p.y + Math.sin(angle) * spawnDist;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.telegraphTimer = 0;
    enemy.shootTelegraphTimer = 0;
  }

  private tickEnemyStatuses(
    enemy: EnemyState,
    dt: number,
    stats: EffectiveCombatStats
  ): void {
    if (enemy.hitFlashTimer > 0) enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
    if (enemy.attackAnimTimer > 0) enemy.attackAnimTimer = Math.max(0, enemy.attackAnimTimer - dt);
    if (enemy.meleeAnimCooldown > 0) {
      enemy.meleeAnimCooldown = Math.max(0, enemy.meleeAnimCooldown - dt);
    }
    if (enemy.chillTimer > 0) enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);
    if (enemy.frostbiteCooldown > 0) {
      enemy.frostbiteCooldown = Math.max(0, enemy.frostbiteCooldown - dt);
    }
    if (enemy.scytheHitCooldown > 0) {
      enemy.scytheHitCooldown = Math.max(0, enemy.scytheHitCooldown - dt);
    }
    if (enemy.dragonTrailCooldown > 0) {
      enemy.dragonTrailCooldown = Math.max(0, enemy.dragonTrailCooldown - dt);
    }
    if (enemy.rootTimer > 0) {
      enemy.rootTimer = Math.max(0, enemy.rootTimer - dt);
    }
    if (enemy.rootResistTimer > 0) {
      enemy.rootResistTimer = Math.max(0, enemy.rootResistTimer - dt);
    }
    if (enemy.rootTickCooldown > 0) {
      enemy.rootTickCooldown = Math.max(0, enemy.rootTickCooldown - dt);
    }
    if (enemy.angelMarkTimer > 0) {
      enemy.angelMarkTimer = Math.max(0, enemy.angelMarkTimer - dt);
    }
    if (enemy.demonMarkTimer > 0) {
      enemy.demonMarkTimer = Math.max(0, enemy.demonMarkTimer - dt);
    }
    if (enemy.vortexResistTimer > 0) {
      enemy.vortexResistTimer = Math.max(0, enemy.vortexResistTimer - dt);
    } else if (this.state.vortices.length === 0 && enemy.vortexExposureTimer > 0) {
      enemy.vortexExposureTimer = Math.max(
        0,
        enemy.vortexExposureTimer - dt * BALANCE_LIMITS.VORTEX_FATIGUE_DECAY_FACTOR
      );
    }

    if (enemy.burnTimer > 0 && enemy.burnStacks > 0) {
      enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
      enemy.burnTickTimer += dt;
      if (enemy.burnTickTimer >= 0.5) {
        enemy.burnTickTimer -= 0.5;
        let burnMult =
          (this.hasUpgrade('soothing_heat') ? 1.3 : 1) * stats.elementalDamageMultiplier;
        if (enemy.chillTimer > 0 && this.state.player.synergies.includes('frost_fire')) {
          burnMult *= 1.5;
        }
        if (enemy.rootTimer > 0) {
          burnMult *= this.state.player.synergies.includes('burning_brambles')
            ? 1.3
            : this.hasUpgrade('dry_brambles')
              ? 1.25
              : 1.25;
        }
        const tickDmg = Math.max(1, Math.round(3.5 * enemy.burnStacks * burnMult));
        enemy.hp -= tickDmg;
      }
      if (enemy.burnTimer <= 0) {
        enemy.burnStacks = 0;
        enemy.burnTickTimer = 0;
      }
    }

    if (enemy.venomTimer > 0 && enemy.venomStacks > 0) {
      enemy.venomTimer = Math.max(0, enemy.venomTimer - dt);
      enemy.venomTickTimer += dt;
      if (enemy.venomTickTimer >= 0.5) {
        enemy.venomTickTimer -= 0.5;
        const venomDmg = Math.max(
          1,
          Math.round(
            BALANCE_LIMITS.VENOM_BASE_TICK_DAMAGE *
              enemy.venomStacks *
              stats.elementalDamageMultiplier
          )
        );
        enemy.hp -= venomDmg;
      }
      if (enemy.venomTimer <= 0) {
        enemy.venomStacks = 0;
        enemy.venomTickTimer = 0;
      }
    }
  }

  /**
   * Disparo enemigo justo (GAME_BALANCE_GUIDE §2.2.1):
   * - Tope de proyectiles comunes <= 16
   * - Director de fuego escalonado (1 cada 0.22s)
   * - Sin disparos a quemarropa (>= 115 px) ni desde oscuridad profunda
   * - Telegrafiado obligatorio con mira fija antes de disparar
   * - Reducción -70% durante duelos con Jefe
   */
  private updateFairRangedEnemyAttack(
    enemy: EnemyState,
    dt: number,
    dist: number,
    nx: number,
    ny: number,
    stats: EffectiveCombatStats,
    hasBossActive: boolean
  ): void {
    if (enemy.shootTelegraphTimer > 0) {
      enemy.shootTelegraphTimer = Math.max(0, enemy.shootTelegraphTimer - dt);
      if (enemy.shootTelegraphTimer <= 0) {
        this.emitRangedEnemyProjectiles(enemy);
      }
      return;
    }

    const rateFactor = hasBossActive ? BALANCE_LIMITS.BOSS_ACTIVE_COMMON_SHOOT_RATE_FACTOR : 1;
    enemy.shootTimer -= dt * rateFactor;
    if (enemy.shootTimer > 0) {
      return;
    }

    const maxShootDist = stats.lightRadius + BALANCE_LIMITS.ENEMY_SHOOT_LIGHT_MARGIN;
    if (dist < BALANCE_LIMITS.ENEMY_MIN_SHOOT_DISTANCE || dist > maxShootDist) {
      return;
    }

    const commonBullets = this.countCommonEnemyBullets();
    const neededSlots = enemy.kind === 'cultist' ? 3 : 1;
    if (
      this.state.enemyFireDirectorCooldown > 0 ||
      commonBullets + neededSlots > BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS
    ) {
      enemy.shootTimer = 0.35;
      return;
    }

    // Fijar dirección antes del telegrafiado para que el jugador siempre pueda esquivar lateralmente
    enemy.telegraphAimX = nx;
    enemy.telegraphAimY = ny;
    enemy.shootTelegraphTimer =
      enemy.kind === 'cultist'
        ? BALANCE_LIMITS.CULTIST_TELEGRAPH_SECONDS
        : BALANCE_LIMITS.EYEBAT_TELEGRAPH_SECONDS;
    this.state.enemyFireDirectorCooldown = BALANCE_LIMITS.ENEMY_FIRE_DIRECTOR_INTERVAL;
  }

  private emitRangedEnemyProjectiles(enemy: EnemyState): void {
    enemy.attackAnimTimer = 0.28;
    const baseAngle = Math.atan2(enemy.telegraphAimY, enemy.telegraphAimX);
    if (enemy.kind === 'cultist') {
      const spread = BALANCE_LIMITS.CULTIST_FAN_HALF_SPREAD_RAD;
      for (const offset of [-spread, 0, spread]) {
        if (this.countCommonEnemyBullets() >= BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS) break;
        const a = baseAngle + offset;
        this.state.enemyBullets.push({
          id: this.state.nextEntityId++,
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(a) * BALANCE_LIMITS.CULTIST_ORB_SPEED,
          vy: Math.sin(a) * BALANCE_LIMITS.CULTIST_ORB_SPEED,
          radius: 6,
          life: 3.1,
          fromBoss: false
        });
      }
      enemy.shootTimer = 3.6;
      return;
    }

    if (this.countCommonEnemyBullets() < BALANCE_LIMITS.MAX_COMMON_ENEMY_BULLETS) {
      this.state.enemyBullets.push({
        id: this.state.nextEntityId++,
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(baseAngle) * BALANCE_LIMITS.EYEBAT_ORB_SPEED,
        vy: Math.sin(baseAngle) * BALANCE_LIMITS.EYEBAT_ORB_SPEED,
        radius: 6,
        life: 3.1,
        fromBoss: false
      });
    }
    enemy.shootTimer = 4.0;
  }

  private countCommonEnemyBullets(): number {
    let count = 0;
    for (const b of this.state.enemyBullets) {
      if (!b.fromBoss) count += 1;
    }
    return count;
  }

  private updateBossBehavior(
    boss: EnemyState,
    dt: number,
    nx: number,
    ny: number,
    chillFactor: number
  ): void {
    updateUniqueBossAI(boss, dt, nx, ny, chillFactor, {
      player: this.state.player,
      enemyBullets: this.state.enemyBullets,
      hazardZones: this.state.hazardZones,
      rng: this.rng,
      nextEntityId: () => this.state.nextEntityId++,
      spawnMinion: (kind, x, y) => {
        if (this.state.enemies.length >= BALANCE_LIMITS.MAX_ENEMIES) return;
        const spawned = createEnemyForWave(
          this.state.nextEntityId++,
          this.state.elapsedSeconds,
          this.state.player.x,
          this.state.player.y,
          this.state.player.level,
          this.rng,
          false
        );
        spawned.kind = kind;
        spawned.x = x;
        spawned.y = y;
        spawned.shootTimer = kind === 'eyebat' ? 2.4 : 0;
        spawned.shootTelegraphTimer = 0;
        this.state.enemies.push(spawned);
      },
      onPhaseTwo: (bossName) => {
        this.state.lastSynergyBanner = `FASE 2: ${bossName}`;
        this.state.synergyBannerTimer = 2.6;
        this.addShake(6);
      }
    });
  }

  private updateHazardZones(dt: number, sounds: GameSoundEvent[]): void {
    const zones = this.state.hazardZones;
    if (zones.length === 0) return;

    const p = this.state.player;
    let writeIdx = 0;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      z.telegraphTimer -= dt;
      if (z.telegraphTimer > 0) {
        zones[writeIdx++] = z;
        continue;
      }
      this.state.shockwaves.push({
        x: z.x,
        y: z.y,
        radius: 10,
        maxRadius: z.radius,
        color: DAWN_PALETTE.crimson,
        life: 0.28,
        maxLife: 0.28
      });
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      if (dx * dx + dy * dy <= z.radius * z.radius) {
        if (p.dashIframesTimer > 0) {
          this.registerPerfectDashDodge();
        } else {
          this.damagePlayer(sounds);
        }
      }
    }
    zones.length = writeIdx;
  }

  private resolvePredatorEchoMultiplier(enemy: EnemyState): number {
    if (!this.hasUpgrade('predator_echo')) {
      return 1;
    }
    if (enemy.isBoss || enemy.kind === 'brute') {
      return 1.55;
    }
    if (enemy.burnTimer > 0 || enemy.chillTimer > 0 || enemy.rootTimer > 0) {
      return 1.35;
    }
    return 1;
  }

  private updateEnemyBullets(dt: number, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    const list = this.state.enemyBullets;
    let writeIdx = 0;
    let hitPlayer = false;

    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      b.life -= dt;
      if (b.life <= 0) continue;

      b.x += b.vx * dt;
      b.y += b.vy * dt;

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
    const p = this.state.player;
    const gems = this.state.gems;
    let target = gems.find((g) => g.superGem && !g.magnetized);

    if (!target) {
      let bestDistSq = Infinity;
      for (let i = 0; i < gems.length; i++) {
        const g = gems[i];
        if (g.magnetized) continue;
        const dx = g.x - p.x;
        const dy = g.y - p.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          target = g;
        }
      }
    }

    if (!target) {
      target = gems[0];
    }

    if (target) {
      target.value += xpValue;
      target.large = true;
      target.superGem = true;
      // Si la Super-Gema quedó fuera del área visible (> 380 px), traerla cerca de la baja (tope 300 px)
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      if (dx * dx + dy * dy > 380 * 380) {
        const kx = dropX - p.x;
        const ky = dropY - p.y;
        const kDist = Math.hypot(kx, ky);
        if (kDist > 300) {
          target.x = p.x + (kx / kDist) * 300;
          target.y = p.y + (ky / kDist) * 300;
        } else {
          target.x = dropX;
          target.y = dropY;
        }
      }
    }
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

  private countLightningNodes(): number {
    let count = 0;
    const ids: UpgradeId[] = ['chain_lightning', 'energized', 'passive_storm', 'electro_mastery'];
    for (const id of ids) {
      if (this.hasUpgrade(id)) count += 1;
    }
    return count;
  }

  private computeLightningDamage(stats: EffectiveCombatStats, multiplier: number): number {
    const base = 20 + (this.hasUpgrade('electro_mastery') ? 18 : 0);
    const raw = calculateElementalDamage(base, stats.totalShotDamage, 0.2, 28);
    return Math.round(raw * multiplier * stats.elementalDamageMultiplier);
  }

  private triggerChainLightning(
    originX: number,
    originY: number,
    stats: EffectiveCombatStats,
    damageMultiplier: number,
    sounds: GameSoundEvent[],
    preferredFirstTarget?: EnemyState
  ): void {
    const jumps = 2 + (this.hasUpgrade('electro_mastery') ? 1 : 0);
    const dmg = this.computeLightningDamage(stats, damageMultiplier);
    this.triggerLightningBurst(originX, originY, jumps, dmg, stats, sounds, preferredFirstTarget);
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
    const p = this.state.player;
    const hitIds: number[] = [];
    let fromX = originX;
    let fromY = originY;
    const hasMastery = this.hasUpgrade('electro_mastery');
    const hasOverload = p.synergies.includes('overload');

    for (let i = 0; i < bolts; i++) {
      const target =
        i === 0 && preferredFirstTarget && preferredFirstTarget.hp > 0
          ? preferredFirstTarget
          : this.findNearestEnemy(fromX, fromY, 340, hitIds);
      if (!target) break;

      hitIds.push(target.id);
      const rootBoost =
        target.rootTimer > 0 &&
        (this.hasUpgrade('dry_brambles') || p.synergies.includes('night_conductor'))
          ? 1.25
          : 1;
      const hitDmg = Math.round(damage * rootBoost);
      target.hp -= hitDmg;
      target.hitFlashTimer = 0.1;
      this.spawnFloatingText(target.x, target.y - target.radius - 6, `!${hitDmg}`, DAWN_PALETTE.cream);
      if (
        target.rootTimer > 0 &&
        p.synergies.includes('night_conductor') &&
        i === bolts - 1 &&
        bolts < 6
      ) {
        bolts += 1;
      }
      if (this.state.lightningArcs.length >= 24) {
        this.state.lightningArcs.shift();
      }
      const isDivineStrike = i === 0 && !isMageStorm;
      const isStormStrike = i === 0 && isMageStorm;
      const arcLife = isDivineStrike || isStormStrike ? 0.28 : 0.22;
      this.state.lightningArcs.push({
        x1: fromX,
        y1: fromY,
        x2: target.x,
        y2: target.y,
        life: arcLife,
        maxLife: arcLife,
        isDivineStrike,
        isMageStorm: isStormStrike
      });

      // Energizado (T2a Rayo): 22% chance de recargar 2 balas (CD 0.45s)
      if (this.hasUpgrade('energized') && p.energizedCooldown <= 0 && this.rng.next() < 0.22) {
        p.energizedCooldown = BALANCE_LIMITS.ENERGIZED_COOLDOWN;
        p.ammo = Math.min(p.maxAmmo, p.ammo + 2);
        if (p.synergies.includes('reload_storm')) {
          p.generatorTimer = 2.0;
        }
      }

      // Maestría Eléctrica (T3): onda eléctrica en área
      if (hasMastery) {
        this.triggerDeathExplosion(
          target,
          56,
          Math.round(damage * 0.45),
          DAWN_PALETTE.cream,
          false,
          stats,
          sounds
        );
      }

      // Sinergia Sobrecarga: Rayo sobre enemigo quemándose detona daño en área
      if (hasOverload && target.burnTimer > 0) {
        const overloadDmg = Math.round(36 * stats.elementalDamageMultiplier);
        this.triggerDeathExplosion(
          target,
          78,
          overloadDmg,
          DAWN_PALETTE.crimson,
          false,
          stats,
          sounds
        );
      }

      fromX = target.x;
      fromY = target.y;
    }

    if (hitIds.length > 0) {
      this.addShake(2.2);
      if (!sounds.includes('lightning')) sounds.push('lightning');
    }
  }

  private updateGems(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const gems = this.state.gems;
    const magnetSq = stats.magnetRadius * stats.magnetRadius;
    const pickupSq =
      (BALANCE_LIMITS.PLAYER_VISUAL_RADIUS + 10) * (BALANCE_LIMITS.PLAYER_VISUAL_RADIUS + 10);
    let writeIdx = 0;

    for (let i = 0; i < gems.length; i++) {
      const gem = gems[i];
      const dx = p.x - gem.x;
      const dy = p.y - gem.y;
      const dSq = dx * dx + dy * dy;

      if (dSq <= magnetSq) {
        gem.magnetized = true;
      }

      // Nunca dejar abandonada una Super-Gema (> 520 px) fuera de pantalla al correr/hacer dash
      if (gem.superGem && !gem.magnetized && dSq > 520 * 520) {
        const d = Math.sqrt(dSq) || 1;
        gem.x = p.x - (dx / d) * 300;
        gem.y = p.y - (dy / d) * 300;
      }

      if (gem.magnetized) {
        const d = Math.sqrt(dSq) || 1;
        gem.x += (dx / d) * 420 * dt;
        gem.y += (dy / d) * 420 * dt;
      }

      if (dSq <= pickupSq) {
        p.xp += Math.max(1, Math.round(gem.value * stats.xpGainMultiplier));
        if (!sounds.includes('gem')) sounds.push('gem');
        continue;
      }

      gems[writeIdx++] = gem;
    }

    gems.length = writeIdx;

    if (p.xp >= p.xpToNext && this.state.phase === 'playing') {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = calculateXpToNextLevel(p.level);
      this.state.pendingUpgrades = generateUpgradeOptions(p, this.rng, stats.levelUpOptionCount);
      this.state.phase = 'level_up';
      sounds.push('level_up');
    }
  }

  private updateChests(sounds: GameSoundEvent[]): void {
    if (this.state.phase !== 'playing') return;

    const p = this.state.player;
    const chests = this.state.chests;
    let writeIdx = 0;

    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      if (dx * dx + dy * dy <= 34 * 34 && this.state.phase === 'playing') {
        this.state.pendingChestOptions = generateBossChestOptions(p, this.rng);
        this.state.lastChestReward = null;
        this.state.phase = 'chest';
        sounds.push('chest');
        continue;
      }
      chests[writeIdx++] = c;
    }

    chests.length = writeIdx;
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

    this.compactParticles(dt);
    this.compactFloatingTexts(dt);
    this.compactLightningArcs(dt);
    this.compactShockwaves(dt);
  }

  private compactParticles(dt: number): void {
    const arr = this.state.particles;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const pt = arr[i];
      pt.life -= dt;
      if (pt.life <= 0) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      arr[w++] = pt;
    }
    arr.length = w;
  }

  private compactFloatingTexts(dt: number): void {
    const arr = this.state.floatingTexts;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const t = arr[i];
      t.life -= dt;
      if (t.life <= 0) continue;
      t.y -= 32 * dt;
      arr[w++] = t;
    }
    arr.length = w;
  }

  private compactLightningArcs(dt: number): void {
    const arr = this.state.lightningArcs;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const arc = arr[i];
      arc.life -= dt;
      if (arc.life > 0) arr[w++] = arc;
    }
    arr.length = w;
  }

  private compactShockwaves(dt: number): void {
    const arr = this.state.shockwaves;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const sw = arr[i];
      sw.life -= dt;
      if (sw.life <= 0) continue;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * progress;
      arr[w++] = sw;
    }
    arr.length = w;
  }

  private findSummonTarget(
    x: number,
    y: number,
    maxRange: number,
    excludeIds: readonly number[] = []
  ): EnemyState | null {
    const rangeSq = maxRange * maxRange;
    for (let i = 0; i < this.state.enemies.length; i++) {
      const e = this.state.enemies[i];
      if (!e.isBoss || e.hp <= 0 || excludeIds.includes(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= rangeSq) {
        return e;
      }
    }
    return this.findNearestEnemy(x, y, maxRange, excludeIds);
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    excludeIds: readonly number[] = []
  ): EnemyState | null {
    let best: EnemyState | null = null;
    let bestDistSq = maxRange * maxRange;

    for (let i = 0; i < this.state.enemies.length; i++) {
      const e = this.state.enemies[i];
      if (e.hp <= 0 || excludeIds.includes(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }

    return best;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      if (this.state.particles.length >= BALANCE_LIMITS.MAX_PARTICLES) break;
      const angle = this.rng.next() * Math.PI * 2;
      const speed = 35 + this.rng.next() * maxSpeed;
      const life = 0.2 + this.rng.next() * 0.22;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 2.5 + this.rng.next() * 2.5,
        life,
        maxLife: life
      });
    }
  }

  private pushPlayerBullet(bullet: BulletState, isPrimary: boolean): void {
    const bullets = this.state.bullets;
    if (bullets.length < BALANCE_LIMITS.MAX_PLAYER_BULLETS) {
      bullets.push(bullet);
      return;
    }
    if (!isPrimary) {
      return;
    }
    // El disparo principal siempre entra: reemplaza la esquirla más vieja si el pool está lleno
    const splinterIdx = bullets.findIndex((b) => b.isSplinter);
    bullets[splinterIdx >= 0 ? splinterIdx : 0] = bullet;
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    if (this.state.floatingTexts.length >= BALANCE_LIMITS.MAX_FLOATING_TEXTS) {
      this.state.floatingTexts.shift();
    }
    this.state.floatingTexts.push({ x, y, text, color, life: 0.42, maxLife: 0.42 });
  }

  private addShake(amount: number): void {
    this.state.shakeIntensity = Math.min(10, Math.max(this.state.shakeIntensity, amount));
  }
}

function distSqPointToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) {
    const dx = px - x1;
    const dy = py - y1;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const projX = x1 + t * vx;
  const projY = y1 + t * vy;
  const dx = px - projX;
  const dy = py - projY;
  return dx * dx + dy * dy;
}

export function getUpgradeDefinition(id: UpgradeId) {
  return UPGRADE_CATALOG[id];
}
