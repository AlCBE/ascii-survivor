import {
  DEFAULT_GAME_CONFIG,
  EnemyState,
  GameConfig,
  InputState,
  PlayerState,
  Rng,
  XpGemState
} from './models/game.models';
import { TouchControlSettings, createDefaultTouchSettings } from './models/touch-config.models';

export class GameMother {
  static crearConfig(overrides: Partial<GameConfig> = {}): GameConfig {
    return { ...DEFAULT_GAME_CONFIG, ...overrides };
  }

  static crearInput(overrides: Partial<InputState> = {}): InputState {
    return {
      up: false,
      down: false,
      left: false,
      right: false,
      aimAngle: 0,
      firing: false,
      reloadRequested: false,
      ...overrides
    };
  }

  static crearRng(valores: number[] = [0.1, 0.4, 0.7, 0.25]): Rng {
    let idx = 0;
    return {
      next: () => {
        const val = valores[idx % valores.length];
        idx += 1;
        return val;
      }
    };
  }

  static crearPlayer(overrides: Partial<PlayerState> = {}): PlayerState {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      recoil: 0,
      muzzleFlashTimer: 0,
      walkPhase: 0,
      hearts: 4,
      maxHearts: 4,
      invulnerableTimer: 0,
      dashCharges: 1,
      dashMaxCharges: 1,
      dashCooldown: 0,
      dashTimer: 0,
      dashIframesTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      dashPerfectBuffTimer: 0,
      weaponId: 'revolver',
      heroId: 'mage',
      mageElementTimer: 4.5,
      lastMageElement: null,
      pendingMageElement: null,
      eclipseForm: 'demon',
      eclipseCoinStarter: 'demon',
      eclipseIntroTimer: 0,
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
      ammo: 6,
      maxAmmo: 6,
      isReloading: false,
      reloadTimer: 0,
      reloadDuration: 1.05,
      fireCooldown: 0,
      shotsFired: 0,
      reloadsCompleted: 0,
      empoweredMagShots: 0,
      aceIgnitionTimer: 0,
      rerollsLeft: 4,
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
      passiveStormTimer: 1.4,
      glacialStepTimer: 0.7,
      glassAegisBoostTimer: 0,
      xp: 0,
      xpToNext: 14,
      level: 1,
      kills: 0,
      gold: 0,
      upgrades: {},
      synergies: [],
      bossTomes: [],
      bossChestsOpened: 0,
      bossPactsOfferedCount: 0,
      ghostAngle: 0,
      ghostCooldown: 0.2,
      scytheAngle: 0,
      lensAngle: 0.8,
      babyDragonAngle: 2.2,
      babyDragonCooldown: 0.5,
      daggerAngle: 1.4,
      daggerCooldown: 0.5,
      thornSeedCooldown: 0,
      nightJungleCooldown: 0,
      reboundEchoCooldown: 0,
      spectralHarvestCooldown: 0,
      ...overrides
    };
  }

  static crearEnemy(overrides: Partial<EnemyState> = {}): EnemyState {
    return {
      id: 999,
      kind: 'shadow',
      x: 70,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 20,
      maxHp: 20,
      speed: 80,
      radius: 14,
      xpValue: 15,
      hitFlashTimer: 0,
      chillTimer: 0,
      burnTimer: 0,
      burnStacks: 0,
      burnTickTimer: 0,
      frostbiteCooldown: 0,
      scytheHitCooldown: 0,
      vortexExposureTimer: 0,
      vortexResistTimer: 0,
      dragonTrailCooldown: 0,
      rootTimer: 0,
      rootResistTimer: 0,
      rootTickCooldown: 0,
      venomTimer: 0,
      venomStacks: 0,
      venomTickTimer: 0,
      angelMarkTimer: 0,
      demonMarkTimer: 0,
      animPhase: 0,
      attackAnimTimer: 0,
      meleeAnimCooldown: 0,
      shootTimer: 0,
      shootTelegraphTimer: 0,
      telegraphAimX: 0,
      telegraphAimY: 0,
      dashTimer: 0,
      telegraphTimer: 0,
      dashDirX: 0,
      dashDirY: 0,
      isBoss: false,
      ...overrides
    };
  }

  static crearTouchSettings(overrides: Partial<TouchControlSettings> = {}): TouchControlSettings {
    const base = createDefaultTouchSettings();
    return {
      ...base,
      ...overrides,
      layouts: overrides.layouts ?? base.layouts
    };
  }

  static crearXpGem(overrides: Partial<XpGemState> = {}): XpGemState {
    return {
      id: 1,
      x: 40,
      y: 20,
      value: 10,
      large: false,
      superGem: false,
      magnetized: false,
      ...overrides
    };
  }
}
