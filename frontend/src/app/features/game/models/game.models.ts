export const DAWN_PALETTE = {
  void: '#252130',
  slate: '#2B3346',
  sage: '#57705D',
  cream: '#F3D7BF',
  crimson: '#F2506E'
} as const;

export type PrimaryWeaponId = 'revolver' | 'shotgun' | 'crossbow' | 'smg';

export type UpgradeId =
  | 'double_shot'
  | 'ricochet'
  | 'lightning'
  | 'blast'
  | 'frost'
  | 'quick_reload'
  | 'pierce'
  | 'ghost_summon'
  | 'vitality'
  | 'swiftness';

export type SynergyId = 'reload_storm' | 'frost_shatter' | 'phantom_barrage';

export type EnemyKind = 'shadow' | 'eyebat' | 'cultist' | 'brute' | 'boss';

export type GamePhase = 'playing' | 'paused' | 'level_up' | 'chest' | 'victory' | 'game_over';

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  aimAngle: number;
  firing: boolean;
  reloadRequested: boolean;
  analogX?: number;
  analogY?: number;
  autoAim?: boolean;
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

export interface PrimaryWeaponDefinition {
  id: PrimaryWeaponId;
  name: string;
  tag: string;
  description: string;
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
  name: string;
  tag: string;
  description: string;
  maxLevel: number;
  accent: 'cream' | 'sage' | 'crimson';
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
  lightningLevel: number;
  blastLevel: number;
  frostLevel: number;
  ghostLevel: number;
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
  weaponId: PrimaryWeaponId;
  ammo: number;
  maxAmmo: number;
  isReloading: boolean;
  reloadTimer: number;
  reloadDuration: number;
  fireCooldown: number;
  shotsFired: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  gold: number;
  upgrades: Partial<Record<UpgradeId, number>>;
  synergies: SynergyId[];
  ghostAngle: number;
  ghostCooldown: number;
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
  animPhase: number;
  shootTimer: number;
  dashTimer: number;
  telegraphTimer: number;
  dashDirX: number;
  dashDirY: number;
  isBoss: boolean;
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
}

export interface LightningArcState {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

export interface ShockwaveState {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface XpGemState {
  id: number;
  x: number;
  y: number;
  value: number;
  large: boolean;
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
  levelLabel: string;
  description: string;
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
  lightningArcs: LightningArcState[];
  shockwaves: ShockwaveState[];
  gems: XpGemState[];
  chests: TomeChestState[];
  particles: ParticleState[];
  floatingTexts: FloatingTextState[];
  pendingUpgrades: UpgradeOption[];
  lastChestReward: ChestReward | null;
  lastSynergyBanner: string | null;
  synergyBannerTimer: number;
  spawnTimer: number;
  nextBossAtSeconds: number;
  nextEntityId: number;
}

export const DEFAULT_GAME_CONFIG: GameConfig = {
  stageDurationSeconds: 20 * 60,
  bossIntervalSeconds: 90,
  startingHearts: 4
};
