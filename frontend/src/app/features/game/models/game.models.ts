export const DAWN_PALETTE = {
  void: '#252130',
  slate: '#2B3346',
  sage: '#57705D',
  cream: '#F3D7BF',
  crimson: '#F2506E'
} as const;

export type HeroId = 'mage' | 'ishamel' | 'eclipse';

export type EclipseForm = 'angel' | 'demon';

export type MageElement = 'fire' | 'frost' | 'lightning' | 'nature';

export type PrimaryWeaponId = 'revolver' | 'shotgun' | 'crossbow' | 'smg';

export type WeaponRoleProfile = 'balanced' | 'close_burst' | 'piercing_slow' | 'rapid_proc';

export type UpgradeBranchId =
  | 'ballistics'
  | 'multishot'
  | 'reload'
  | 'lightning'
  | 'fire'
  | 'frost'
  | 'nature'
  | 'summons'
  | 'draconic'
  | 'void_spears'
  | 'survival'
  | 'glass_pact'
  | 'overdrive';

export type UpgradePlaystyleTag = 'weapon' | 'elemental' | 'summon';

export type UpgradeTier = 1 | 2 | 3;

export type UpgradeId =
  // 1. Balística
  | 'heavy_caliber'
  | 'splinter'
  | 'lethal_pierce'
  | 'reaper_rounds'
  // 2. Multiplicación
  | 'double_shot'
  | 'fan_fire'
  | 'ricochet'
  | 'full_barrage'
  // 3. Recarga
  | 'quick_hands'
  | 'fresh_clip'
  | 'extended_mag'
  | 'last_stand'
  // 4. Rayo
  | 'chain_lightning'
  | 'energized'
  | 'passive_storm'
  | 'electro_mastery'
  // 5. Fuego
  | 'crimson_flame'
  | 'combustion'
  | 'fireball'
  | 'soothing_heat'
  // 6. Escarcha
  | 'night_frost'
  | 'frostbite'
  | 'ice_shards'
  | 'glacial_shatter'
  // 7. Invocaciones
  | 'ghost_summon'
  | 'orbital_scythes'
  | 'magic_lens'
  | 'spectral_bond'
  // 8. Supervivencia
  | 'swift_steps'
  | 'holy_shield'
  | 'dark_heart'
  | 'run_and_gun'
  // 9. Pacto de Cristal (Glass Cannon / Daño Pesado)
  | 'crystal_edge'
  | 'heavy_cannon'
  | 'cold_blood'
  | 'glass_heart'
  // 10. Sobremarcha (Cadencia / Rebotes / Ráfagas)
  | 'frenzy_trigger'
  | 'chaos_ricochet'
  | 'short_salvo'
  | 'relentless_hail'
  // 11. Naturaleza (Elemental / Raíces / Esporas)
  | 'thorn_seed'
  | 'dry_brambles'
  | 'venom_sprout'
  | 'night_jungle'
  // 12. Progenie Dracónica (Invocación / Cría / Fuego)
  | 'dragon_egg'
  | 'scorching_breath'
  | 'ember_scales'
  | 'elder_dragon'
  // 13. Lanzas del Vacío (Invocación / Enjambre / Cazador)
  | 'errant_daggers'
  | 'soul_choir'
  | 'predator_echo'
  | 'spectral_harvest';

export type SynergyId =
  | 'mini_clip'
  | 'reload_storm'
  | 'overload'
  | 'frost_fire'
  | 'glacial_stride'
  | 'spectral_fortress'
  | 'piercing_prism'
  | 'splinter_rain'
  | 'lethal_pinball'
  | 'glass_aegis'
  | 'lightning_drum'
  | 'piercing_cannon'
  | 'shared_breath'
  | 'draconic_pyre'
  | 'spectral_volley'
  | 'rebound_echo'
  | 'burning_brambles'
  | 'night_conductor';

export type BossTomeCategory = 'direct' | 'tactical' | 'pact';

export type BossTomeId =
  // Directos (5)
  | 'elemental_cataclysm'
  | 'spectral_legion'
  | 'piercing_munitions'
  | 'synergy_convergence'
  | 'double_crown_tome'
  // Indirectos / Tácticos (5)
  | 'strategist_tome'
  | 'clockmaker_tome'
  | 'abyssal_magnet'
  | 'living_bastion'
  | 'spectral_step'
  // Pactos Malditos de Alto Riesgo / Skill (9)
  | 'pact_of_glass'
  | 'pact_of_colossus'
  | 'pact_of_pinball'
  | 'pact_of_broken_chamber'
  | 'pact_of_blind_eclipse'
  | 'pact_of_iron_stance'
  | 'swift_shadow_pact'
  | 'hungry_legion_pact'
  | 'elemental_crucible_pact';

export type EnemyKind =
  | 'shadow'
  | 'eyebat'
  | 'cultist'
  | 'brute'
  | 'hound'
  | 'abyssal_leech'
  | 'bastion'
  | 'boss';

export type BossArchetypeId =
  | 'abyssal_watcher'
  | 'thorn_colossus'
  | 'eclipse_centaur'
  | 'night_herald';

export type CentaurActionState =
  | 'idle'
  | 'tele_throw'
  | 'wait_scythe'
  | 'tele_recover'
  | 'dash_recover'
  | 'tele_dash'
  | 'dash'
  | 'tele_xA'
  | 'tele_xB1'
  | 'dash_xB1'
  | 'tele_xB2'
  | 'dash_xB2'
  | 'tele_sweep'
  | 'sweep';

export interface CentaurScytheState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  flying: boolean;
  spin: number;
}

export interface CentaurXMarkState {
  x: number;
  y: number;
  half: number;
  t: number;
  max: number;
}

export interface CentaurXCutState {
  x: number;
  y: number;
  half: number;
  thick: number;
  isHeavy: boolean;
  t: number;
  max: number;
  hit1: boolean;
  hit2: boolean;
}

export interface CentaurFloorScarState {
  kind?: 'x' | 'arc';
  x: number;
  y: number;
  half: number;
  ang?: number;
  halfArc?: number;
  radius?: number;
  sweepDir?: 1 | -1;
  life: number;
  max: number;
}

export interface CentaurSweepState {
  x: number;
  y: number;
  ang: number;
  radius: number;
  innerRadius: number;
  outerRadius: number;
  halfArc: number;
  sweepDir: 1 | -1;
  t: number;
  activeDur: number;
  max: number;
  hit: boolean;
  peakImpactDone: boolean;
}

export interface CentaurAfterimageState {
  x: number;
  y: number;
  life: number;
  max: number;
  frame: 0 | 1 | 2 | 3 | 4;
  facingLeft: boolean;
}

export interface CentaurRuntimeState {
  phaseState: CentaurActionState;
  timer: number;
  punish: number;
  ang: number;
  targetX: number;
  targetY: number;
  facingLeft: boolean;
  scythe?: CentaurScytheState;
  xMarks: CentaurXMarkState[];
  xCuts: CentaurXCutState[];
  floorScars: CentaurFloorScarState[];
  sweeps: CentaurSweepState[];
  sweepDir?: 1 | -1;
  afterimages: CentaurAfterimageState[];
}

export type HeraldActionState =
  | 'idle'
  | 'tele_guillotine'
  | 'guillotine'
  | 'tele_divedash'
  | 'divedash_drop'
  | 'divedash_skid'
  | 'dive_rise'
  | 'dive_lock'
  | 'dive_slam'
  | 'dive_recover'
  | 'zblink_tele'
  | 'zblink_dash'
  | 'clones_cast'
  | 'clones_final_tele'
  | 'clones_final_dash'
  | 'blacksun_charge'
  | 'blacksun_emit';

export interface HeraldLineVfxState {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ang: number;
  halfLen: number;
  thick: number;
  t: number;
  max: number;
}

export interface HeraldScarState {
  kind: 'line' | 'x' | 'star8' | 'crater';
  x: number;
  y: number;
  ang: number;
  halfLen: number;
  life: number;
  max: number;
}

export interface HeraldRingState {
  x: number;
  y: number;
  r: number;
  maxR: number;
  t: number;
  max: number;
  crimson: boolean;
}

export interface HeraldCloneWaveState {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  teleDur: number;
  dashDur: number;
  hit: boolean;
  facingLeft: boolean;
}

export interface HeraldAfterimageState {
  x: number;
  y: number;
  z: number;
  life: number;
  max: number;
  frame: 0 | 1 | 2 | 3 | 4;
  facingLeft: boolean;
}

export interface HeraldZSegmentState {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface HeraldRuntimeState {
  phaseState: HeraldActionState;
  timer: number;
  punish: number;
  ang: number;
  z: number;
  scale: number;
  hidden: boolean;
  facingLeft: boolean;
  aura: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  diveCount: 0 | 1 | 2;
  diveDouble: boolean;
  zSegments: HeraldZSegmentState[];
  zIndex: number;
  clones: HeraldCloneWaveState[];
  cloneFinalHit: boolean;
  spiralTimer: number;
  spiralStep: number;
  skidTrailTimer: number;
  lines: HeraldLineVfxState[];
  scars: HeraldScarState[];
  rings: HeraldRingState[];
  afterimages: HeraldAfterimageState[];
}

export type BossPendingAction =
  | 'dash'
  | 'fan'
  | 'double_fan'
  | 'leap'
  | 'curse'
  | 'cross'
  | 'spiral'
  | 'teleport';

export interface HazardZoneState {
  x: number;
  y: number;
  radius: number;
  telegraphTimer: number;
  maxTelegraph: number;
  kind: 'curse' | 'leap' | 'leech_burst';
}

export type GamePhase = 'playing' | 'paused' | 'level_up' | 'chest' | 'victory' | 'game_over';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  aimAngle: number;
  firing: boolean;
  reloadRequested: boolean;
  dashRequested?: boolean;
  analogX?: number;
  analogY?: number;
  autoAim?: boolean;
  disableCameraLookAhead?: boolean;
}

export interface VirtualStickState {
  active: boolean;
  originX: number;
  originY: number;
  currentX: number;
  currentY: number;
  dx: number;
  dy: number;
  maxRadius: number;
}

export interface TouchOverlayState {
  moveStick: VirtualStickState;
  aimStick: VirtualStickState;
  alwaysVisible: boolean;
}

export interface Rng {
  next(): number;
}

export interface HeroConstellationStar {
  title: string;
  whisper: string;
  tone: 'cream' | 'sage' | 'crimson';
}

export interface HeroTarotBondNote {
  speaker?: string;
  label: string;
  text: string;
}

export interface HeroTarotProfile {
  arcanaNumeral: string;
  arcanaTitle: string;
  arcanaSymbol: string;
  constellationName: string;
  cardName: string;
  origin: string;
  doctrineQuote: string;
  gift: string;
  price: string;
  bonds: readonly HeroTarotBondNote[];
  stars: readonly HeroConstellationStar[];
}

export interface HeroDefinition {
  id: HeroId;
  name: string;
  tag: string;
  title: string;
  description: string;
  passiveName: string;
  passiveDescription: string;
  accent: 'cream' | 'sage' | 'crimson';
  tarot?: HeroTarotProfile;
}

export interface PrimaryWeaponDefinition {
  id: PrimaryWeaponId;
  name: string;
  tag: string;
  role: WeaponRoleProfile;
  description: string;
  passiveName: string;
  passiveDescription: string;
  startingRerollsBonus: number;
  damage: number;
  fireRate: number;
  magazineSize: number;
  reloadTime: number;
  projectilesPerShot: number;
  spreadRad: number;
  bulletSpeed: number;
  bulletRadius: number;
  pierce: number;
  knockback: number;
  shakeAmount: number;
}

export interface UpgradeDefinition {
  id: UpgradeId;
  branch: UpgradeBranchId;
  branchLabel: string;
  playstyle: UpgradePlaystyleTag;
  tier: UpgradeTier;
  requiresAny?: readonly UpgradeId[];
  name: string;
  tag: string;
  description: string;
  upside?: string;
  downside?: string;
  maxLevel: number;
  accent: 'cream' | 'sage' | 'crimson';
}

export interface BossTomeDefinition {
  id: BossTomeId;
  category: BossTomeCategory;
  categoryLabel: string;
  name: string;
  tag: string;
  upside: string;
  downside?: string;
  description: string;
  accent: 'cream' | 'sage' | 'crimson';
}

export interface BossChestOption {
  id: string;
  tomeId: BossTomeId;
  category: BossTomeCategory;
  categoryLabel: string;
  title: string;
  tag: string;
  upside: string;
  downside?: string;
  description: string;
  accent: 'cream' | 'sage' | 'crimson';
  synergyPreview?: string;
  goldBonus: number;
}

export interface SynergyDefinition {
  id: SynergyId;
  name: string;
  description: string;
  requires: readonly [UpgradeId, UpgradeId];
}

export interface EffectiveCombatStats {
  maxHearts: number;
  moveSpeed: number;
  firingMoveFactor: number;
  damage: number;
  totalShotDamage: number;
  fireInterval: number;
  magazineSize: number;
  reloadTime: number;
  projectilesPerShot: number;
  spreadRad: number;
  bulletSpeed: number;
  bulletRadius: number;
  pierce: number;
  bounces: number;
  knockback: number;
  magnetRadius: number;
  lightRadius: number;
  shieldMaxCooldown: number;
  cooldownMultiplier: number;
  dashMaxCharges: number;
  dashCooldown: number;
  elementalDamageMultiplier: number;
  elementalProcBonus: number;
  xpGainMultiplier: number;
  levelUpOptionCount: number;
  invulnerableDuration: number;
  magicLensDamageMultiplier: number;
  ricochetDamageFactor: number;
  pierceBonusPerHit: number;
  summonDamageMultiplier: number;
  summonFireRateMultiplier: number;
  hasLightning: boolean;
  hasFire: boolean;
  hasFrost: boolean;
  hasGhost: boolean;
  hasScythes: boolean;
  hasMagicLens: boolean;
  hasBabyDragon: boolean;
  hasDaggers: boolean;
  hasThornSeed: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  recoil: number;
  muzzleFlashTimer: number;
  walkPhase: number;
  hearts: number;
  maxHearts: number;
  invulnerableTimer: number;
  dashCharges: number;
  dashMaxCharges: number;
  dashCooldown: number;
  dashTimer: number;
  dashIframesTimer: number;
  dashDirX: number;
  dashDirY: number;
  dashPerfectBuffTimer: number;
  weaponId: PrimaryWeaponId;
  heroId: HeroId;
  mageElementTimer: number;
  lastMageElement: MageElement | null;
  pendingMageElement: MageElement | null;
  eclipseForm: EclipseForm;
  eclipseCoinStarter: EclipseForm;
  eclipseIntroTimer: number;
  eclipseStanceTime: number;
  eclipseSwapWindowTimer: number;
  eclipseSwapRewardClaimed: boolean;
  eclipseVow: number;
  eclipseVowArmed: boolean;
  eclipseUnionTimer: number;
  eclipseUnionCooldown: number;
  eclipseAngelTime: number;
  eclipseDemonTime: number;
  eclipseCrossProcCooldown: number;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadTimer: number;
  reloadDuration: number;
  fireCooldown: number;
  shotsFired: number;
  reloadsCompleted: number;
  empoweredMagShots: number;
  aceIgnitionTimer: number;
  rerollsLeft: number;
  freshClipTimer: number;
  generatorTimer: number;
  holyShieldReady: boolean;
  holyShieldCooldown: number;
  fireKillsForHeal: number;
  fireHealCooldown: number;
  lightningHitCounter: number;
  chainLightningCooldown: number;
  sparkCooldown: number;
  energizedCooldown: number;
  fireballCooldown: number;
  lastStandCooldown: number;
  passiveStormTimer: number;
  glacialStepTimer: number;
  glassAegisBoostTimer: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  gold: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  synergies: SynergyId[];
  bossTomes: BossTomeId[];
  bossChestsOpened: number;
  bossPactsOfferedCount: number;
  ghostAngle: number;
  ghostCooldown: number;
  scytheAngle: number;
  lensAngle: number;
  babyDragonAngle: number;
  babyDragonCooldown: number;
  daggerAngle: number;
  daggerCooldown: number;
  thornSeedCooldown: number;
  nightJungleCooldown: number;
  reboundEchoCooldown: number;
  spectralHarvestCooldown: number;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  xpValue: number;
  hitFlashTimer: number;
  chillTimer: number;
  burnTimer: number;
  burnStacks: number;
  burnTickTimer: number;
  frostbiteCooldown: number;
  scytheHitCooldown: number;
  vortexExposureTimer: number;
  vortexResistTimer: number;
  dragonTrailCooldown: number;
  rootTimer: number;
  rootResistTimer: number;
  rootTickCooldown: number;
  venomTimer: number;
  venomStacks: number;
  venomTickTimer: number;
  angelMarkTimer: number;
  demonMarkTimer: number;
  animPhase: number;
  attackAnimTimer: number;
  meleeAnimCooldown: number;
  shootTimer: number;
  shootTelegraphTimer: number;
  telegraphAimX: number;
  telegraphAimY: number;
  dashTimer: number;
  telegraphTimer: number;
  dashDirX: number;
  dashDirY: number;
  isBoss: boolean;
  bossArchetype?: BossArchetypeId;
  bossPhase?: 1 | 2 | 3;
  bossPatternIndex?: number;
  bossPunishTimer?: number;
  bossDashedOnce?: boolean;
  bossPendingAction?: BossPendingAction;
  bossMinionsSummoned?: boolean;
  bossTargetX?: number;
  bossTargetY?: number;
  bossLeapPhase?: 'coil' | 'air';
  bossLeapStartX?: number;
  bossLeapStartY?: number;
  bossLeapDuration?: number;
  bossLeapTimer?: number;
  bossLeapHeight?: number;
  bossLeapZ?: number;
  bossDashSideShotTimer?: number;
  centaur?: CentaurRuntimeState;
  herald?: HeraldRuntimeState;
}

export interface BulletState {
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
  amplifiedByLens: boolean;
  isFireball: boolean;
  isFrostShard: boolean;
  isSplinter: boolean;
  isEmpowered?: boolean;
  isDragon?: boolean;
  leavesFireTrail?: boolean;
  isDagger?: boolean;
  eclipseTag?: EclipseForm;
  fromEclipseTwin?: boolean;
  trailSegmentId?: number;
  hitEnemyIds: number[];
}

export interface EnemyBulletState {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  fromBoss: boolean;
}

export interface GravityVortexState {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface FrostZoneState {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface FireTrailSegmentState {
  id: number;
  bulletId: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
  life: number;
  maxLife: number;
}

export interface RootZoneState {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface LightningArcState {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  isDivineStrike?: boolean;
  isMageStorm?: boolean;
}

export type ShockwaveKind = 'ring' | 'fire_hurricane' | 'vortex_collapse' | 'ace_impact';

export interface ShockwaveState {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  kind?: ShockwaveKind;
}

export interface XpGemState {
  id: number;
  x: number;
  y: number;
  value: number;
  large: boolean;
  superGem?: boolean;
  magnetized: boolean;
}

export interface TomeChestState {
  id: number;
  x: number;
  y: number;
}

export interface ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface FloatingTextState {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface UpgradeOption {
  id: string;
  kind: 'upgrade' | 'heal' | 'gold';
  upgradeId?: UpgradeId;
  title: string;
  tag: string;
  branchLabel?: string;
  tierLabel?: string;
  levelLabel: string;
  description: string;
  upside?: string;
  downside?: string;
  accent: 'cream' | 'sage' | 'crimson';
  synergyHint?: string;
}

export interface ChestReward {
  title: string;
  subtitle: string;
  highlight: string;
  goldBonus: number;
}

export type GameSoundEvent =
  | 'shoot'
  | 'reload_done'
  | 'hit'
  | 'lightning'
  | 'blast'
  | 'gem'
  | 'level_up'
  | 'chest'
  | 'hurt'
  | 'victory'
  | 'game_over';

export interface GameConfig {
  stageDurationSeconds: number;
  bossIntervalSeconds: number;
  startingHearts: number;
  baseRerolls: number;
}

export interface GameState {
  phase: GamePhase;
  elapsedSeconds: number;
  remainingSeconds: number;
  cameraX: number;
  cameraY: number;
  shakeIntensity: number;
  player: PlayerState;
  enemies: EnemyState[];
  bullets: BulletState[];
  enemyBullets: EnemyBulletState[];
  vortices: GravityVortexState[];
  frostZones: FrostZoneState[];
  fireTrails: FireTrailSegmentState[];
  rootZones: RootZoneState[];
  hazardZones: HazardZoneState[];
  lightningArcs: LightningArcState[];
  shockwaves: ShockwaveState[];
  gems: XpGemState[];
  chests: TomeChestState[];
  particles: ParticleState[];
  floatingTexts: FloatingTextState[];
  pendingUpgrades: UpgradeOption[];
  pendingChestOptions: BossChestOption[];
  lastChestReward: ChestReward | null;
  lastSynergyBanner: string | null;
  synergyBannerTimer: number;
  spawnTimer: number;
  enemyFireDirectorCooldown: number;
  nextBossAtSeconds: number;
  bossScheduleIndex: number;
  bossRespiteTimer: number;
  bossHitStopTimer: number;
  nextEntityId: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  stageDurationSeconds: 20 * 60,
  bossIntervalSeconds: 240,
  startingHearts: 4,
  baseRerolls: 2
};
