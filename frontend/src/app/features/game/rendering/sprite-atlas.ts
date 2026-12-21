import { EnemyKind, PrimaryWeaponId } from '../models/game.models';

export type DawnSpriteId =
  | 'hero_0'
  | 'hero_1'
  | 'shadow'
  | 'eyebat'
  | 'cultist'
  | 'brute'
  | 'boss'
  | 'chest'
  | 'ghost_summon'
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
export const DAWN_SPRITE_SHEET_WIDTH = 248;
export const DAWN_SPRITE_SHEET_HEIGHT = 115;

export const DAWN_SPRITE_ATLAS: Readonly<Record<DawnSpriteId, DawnSpriteFrame>> = {
  hero_0: { x: 2, y: 2, w: 25, h: 30, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  hero_1: { x: 29, y: 2, w: 26, h: 30, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  shadow: { x: 57, y: 2, w: 28, h: 26, scale: 2, anchorX: 0.5, anchorY: 0.55 },
  eyebat: { x: 87, y: 2, w: 31, h: 22, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  cultist: { x: 120, y: 2, w: 23, h: 27, scale: 2, anchorX: 0.44, anchorY: 0.56 },
  brute: { x: 145, y: 2, w: 30, h: 29, scale: 2, anchorX: 0.48, anchorY: 0.56 },
  boss: { x: 177, y: 2, w: 45, h: 48, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  chest: { x: 224, y: 2, w: 22, h: 18, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  ghost_summon: { x: 2, y: 52, w: 17, h: 17, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  weapon_revolver: { x: 21, y: 52, w: 18, h: 11, scale: 2, anchorX: 0.28, anchorY: 0.55, muzzleX: 0.96, muzzleY: 0.25 },
  weapon_shotgun: { x: 41, y: 52, w: 22, h: 10, scale: 2, anchorX: 0.26, anchorY: 0.55, muzzleX: 0.97, muzzleY: 0.32 },
  weapon_crossbow: { x: 65, y: 52, w: 22, h: 14, scale: 2, anchorX: 0.34, anchorY: 0.54, muzzleX: 0.97, muzzleY: 0.48 },
  weapon_smg: { x: 89, y: 52, w: 21, h: 13, scale: 2, anchorX: 0.28, anchorY: 0.52, muzzleX: 0.97, muzzleY: 0.36 },
  icon_weapon_revolver: { x: 112, y: 52, w: 47, h: 27, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  icon_weapon_shotgun: { x: 161, y: 52, w: 52, h: 21, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  icon_weapon_crossbow: { x: 2, y: 81, w: 52, h: 32, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  icon_weapon_smg: { x: 56, y: 81, w: 52, h: 30, scale: 2, anchorX: 0.5, anchorY: 0.5 }
};

export const ENEMY_SPRITE_MAP: Readonly<Record<EnemyKind, DawnSpriteId>> = {
  shadow: 'shadow',
  eyebat: 'eyebat',
  cultist: 'cultist',
  brute: 'brute',
  boss: 'boss'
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
