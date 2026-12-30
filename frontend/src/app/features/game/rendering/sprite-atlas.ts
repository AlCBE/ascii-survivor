import { EnemyKind, PrimaryWeaponId } from '../models/game.models';

export type DawnSpriteId =
  | 'hero_0'
  | 'hero_1'
  | 'hero_2'
  | 'shadow'
  | 'shadow_1'
  | 'shadow_atk'
  | 'eyebat'
  | 'eyebat_1'
  | 'eyebat_atk'
  | 'cultist'
  | 'cultist_1'
  | 'cultist_atk'
  | 'brute'
  | 'brute_1'
  | 'brute_atk'
  | 'boss'
  | 'boss_1'
  | 'boss_atk'
  | 'chest'
  | 'ghost_summon'
  | 'ghost_summon_1'
  | 'weapon_revolver'
  | 'weapon_shotgun'
  | 'weapon_crossbow'
  | 'weapon_smg'
  | 'icon_weapon_revolver'
  | 'icon_weapon_shotgun'
  | 'icon_weapon_crossbow'
  | 'icon_weapon_smg';

export interface DawnSpriteFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly scale: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly muzzleX?: number;
  readonly muzzleY?: number;
}

export const DAWN_SPRITE_SHEET_URL = '/assets/sprites/dawn-entities.png';
export const DAWN_SPRITE_SHEET_WIDTH = 381;
export const DAWN_SPRITE_SHEET_HEIGHT = 118;

export const DAWN_SPRITE_ATLAS: Readonly<Record<DawnSpriteId, DawnSpriteFrame>> = {
  hero_0: { x: 2, y: 2, w: 25, h: 30, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  hero_1: { x: 29, y: 2, w: 26, h: 29, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  hero_2: { x: 57, y: 2, w: 25, h: 30, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  shadow: { x: 84, y: 2, w: 28, h: 26, scale: 2, anchorX: 0.5, anchorY: 0.55 },
  shadow_1: { x: 114, y: 2, w: 26, h: 26, scale: 2, anchorX: 0.5, anchorY: 0.55 },
  shadow_atk: { x: 142, y: 2, w: 31, h: 25, scale: 2, anchorX: 0.45, anchorY: 0.55 },
  eyebat: { x: 175, y: 2, w: 31, h: 22, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  eyebat_1: { x: 208, y: 2, w: 31, h: 12, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  eyebat_atk: { x: 241, y: 2, w: 31, h: 22, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  cultist: { x: 274, y: 2, w: 23, h: 26, scale: 2, anchorX: 0.44, anchorY: 0.56 },
  cultist_1: { x: 299, y: 2, w: 23, h: 25, scale: 2, anchorX: 0.44, anchorY: 0.56 },
  cultist_atk: { x: 324, y: 2, w: 23, h: 25, scale: 2, anchorX: 0.44, anchorY: 0.58 },
  brute: { x: 349, y: 2, w: 30, h: 29, scale: 2, anchorX: 0.48, anchorY: 0.56 },
  brute_1: { x: 2, y: 34, w: 30, h: 29, scale: 2, anchorX: 0.48, anchorY: 0.56 },
  brute_atk: { x: 34, y: 34, w: 30, h: 28, scale: 2, anchorX: 0.48, anchorY: 0.58 },
  boss: { x: 66, y: 34, w: 45, h: 48, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  boss_1: { x: 113, y: 34, w: 45, h: 48, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  boss_atk: { x: 160, y: 34, w: 47, h: 48, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  chest: { x: 209, y: 34, w: 22, h: 18, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  ghost_summon: { x: 233, y: 34, w: 17, h: 17, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  ghost_summon_1: { x: 252, y: 34, w: 17, h: 17, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  weapon_revolver: { x: 271, y: 34, w: 18, h: 11, scale: 2, anchorX: 0.28, anchorY: 0.55, muzzleX: 0.96, muzzleY: 0.25 },
  weapon_shotgun: { x: 291, y: 34, w: 22, h: 10, scale: 2, anchorX: 0.26, anchorY: 0.55, muzzleX: 0.97, muzzleY: 0.32 },
  weapon_crossbow: { x: 315, y: 34, w: 22, h: 14, scale: 2, anchorX: 0.34, anchorY: 0.54, muzzleX: 0.97, muzzleY: 0.48 },
  weapon_smg: { x: 339, y: 34, w: 21, h: 13, scale: 2, anchorX: 0.28, anchorY: 0.52, muzzleX: 0.97, muzzleY: 0.36 },
  icon_weapon_revolver: { x: 2, y: 84, w: 47, h: 27, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  icon_weapon_shotgun: { x: 51, y: 84, w: 52, h: 21, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  icon_weapon_crossbow: { x: 105, y: 84, w: 52, h: 32, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  icon_weapon_smg: { x: 159, y: 84, w: 52, h: 30, scale: 2, anchorX: 0.5, anchorY: 0.5 }
};

export interface EnemyAnimationSet {
  readonly locMode: 'walk' | 'float';
  readonly frame0: DawnSpriteId;
  readonly frame1: DawnSpriteId;
  readonly attack: DawnSpriteId;
}

export type AtlasEnemyKind = Extract<EnemyKind, 'shadow' | 'eyebat' | 'cultist' | 'brute' | 'boss'>;

export const ENEMY_SPRITE_MAP: Readonly<Record<AtlasEnemyKind, DawnSpriteId>> = {
  shadow: 'shadow',
  eyebat: 'eyebat',
  cultist: 'cultist',
  brute: 'brute',
  boss: 'boss'
};

export const ENEMY_ANIMATION_MAP: Readonly<Record<AtlasEnemyKind, EnemyAnimationSet>> = {
  shadow: { locMode: 'walk', frame0: 'shadow', frame1: 'shadow_1', attack: 'shadow_atk' },
  eyebat: { locMode: 'float', frame0: 'eyebat', frame1: 'eyebat_1', attack: 'eyebat_atk' },
  cultist: { locMode: 'walk', frame0: 'cultist', frame1: 'cultist_1', attack: 'cultist_atk' },
  brute: { locMode: 'walk', frame0: 'brute', frame1: 'brute_1', attack: 'brute_atk' },
  boss: { locMode: 'float', frame0: 'boss', frame1: 'boss_1', attack: 'boss_atk' }
};

export const WEAPON_SPRITE_MAP: Readonly<Record<PrimaryWeaponId, DawnSpriteId>> = {
  revolver: 'weapon_revolver',
  shotgun: 'weapon_shotgun',
  crossbow: 'weapon_crossbow',
  smg: 'weapon_smg'
};

export const WEAPON_ICON_SPRITE_MAP: Readonly<Record<PrimaryWeaponId, DawnSpriteId>> = {
  revolver: 'icon_weapon_revolver',
  shotgun: 'icon_weapon_shotgun',
  crossbow: 'icon_weapon_crossbow',
  smg: 'icon_weapon_smg'
};
