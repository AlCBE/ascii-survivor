import { HeroId } from '../../../game/models/game.models';

export interface TarotStarPoint {
  readonly x: number;
  readonly y: number;
  readonly twinkleClass: string;
}

export interface TarotConstellationEdge {
  readonly from: number;
  readonly to: number;
  readonly color: string;
  readonly dashed?: boolean;
}

export interface TarotGuidePath {
  readonly d: string;
  readonly stroke: string;
  readonly width: number;
  readonly opacity: number;
  readonly dashed?: boolean;
  readonly fill?: string;
}

export interface TarotSubStar {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly fill: string;
  readonly alt?: boolean;
}

export interface TarotConstellationMap {
  readonly stars: readonly TarotStarPoint[];
  readonly edges: readonly TarotConstellationEdge[];
  readonly guides: readonly TarotGuidePath[];
  readonly subStars: readonly TarotSubStar[];
}

const CREAM = '#F3D7BF';
const SAGE = '#57705D';
const CRIMSON = '#F2506E';

export const TAROT_CONSTELLATION_MAPS: Record<HeroId, TarotConstellationMap> = {
  mage: {
    stars: [
      { x: 69, y: 90, twinkleClass: 'tw-1' },
      { x: 40, y: 80, twinkleClass: 'tw-2' },
      { x: 16, y: 56, twinkleClass: 'tw-3' },
      { x: 40, y: 55, twinkleClass: 'tw-4' },
      { x: 40, y: 30, twinkleClass: 'tw-5' },
      { x: 60, y: 12, twinkleClass: 'tw-6' }
    ],
    edges: [
      { from: 0, to: 1, color: CREAM },
      { from: 1, to: 2, color: CREAM },
      { from: 2, to: 3, color: CREAM },
      { from: 3, to: 4, color: CREAM },
      { from: 4, to: 5, color: CREAM }
    ],
    guides: [
      { d: 'M50,4 A46,46 0 1,0 50,96 A46,46 0 1,0 50,4', stroke: SAGE, width: 0.3, opacity: 0.45, dashed: true },
      { d: 'M69,90 L69,24 L60,12 L46,12 L40,20 L40,30', stroke: CREAM, width: 0.42, opacity: 0.48 },
      { d: 'M40,30 L30,42 L30,68 L40,80 L50,68 L50,42 Z', stroke: CREAM, width: 0.42, opacity: 0.5, fill: 'rgba(243,215,191,0.03)' },
      { d: 'M30,42 L50,42 M30,68 L50,68', stroke: CREAM, width: 0.3, opacity: 0.34 },
      { d: 'M35,28 A26,26 0 0,0 32,80', stroke: SAGE, width: 0.45, opacity: 0.58 }
    ],
    subStars: [
      { cx: 69, cy: 24, r: 0.85, fill: CREAM },
      { cx: 46, cy: 12, r: 0.8, fill: CREAM, alt: true },
      { cx: 30, cy: 42, r: 0.8, fill: CREAM },
      { cx: 50, cy: 42, r: 0.8, fill: CREAM, alt: true },
      { cx: 30, cy: 68, r: 0.75, fill: SAGE },
      { cx: 50, cy: 68, r: 0.75, fill: SAGE, alt: true }
    ]
  },
  ishamel: {
    stars: [
      { x: 89, y: 58, twinkleClass: 'tw-1' },
      { x: 40, y: 87, twinkleClass: 'tw-2' },
      { x: 36, y: 59, twinkleClass: 'tw-3' },
      { x: 21, y: 14, twinkleClass: 'tw-4' },
      { x: 53, y: 41, twinkleClass: 'tw-5' },
      { x: 74, y: 18, twinkleClass: 'tw-6' }
    ],
    edges: [
      { from: 0, to: 1, color: CREAM },
      { from: 1, to: 2, color: CREAM },
      { from: 2, to: 4, color: CREAM },
      { from: 4, to: 3, color: CREAM },
      { from: 4, to: 5, color: CREAM }
    ],
    guides: [
      { d: 'M53,41 L36,27 L21,14 L9,20 L17,27 L15,37 L26,35 L28,45 L36,41', stroke: CRIMSON, width: 0.45, opacity: 0.54, fill: 'rgba(242,80,110,0.04)' },
      { d: 'M21,14 L15,37 M21,14 L28,45', stroke: CRIMSON, width: 0.32, opacity: 0.4 },
      { d: 'M74,18 L85,22 L76,27 L64,29 M74,18 L68,8 M71,19 L64,12', stroke: CRIMSON, width: 0.4, opacity: 0.54 },
      { d: 'M36,59 Q14,74 40,87 Q69,92 86,65', stroke: CRIMSON, width: 0.48, opacity: 0.58 },
      { d: 'M86,65 L82,58 L89,53 L93,60 Z', stroke: CRIMSON, width: 0.42, opacity: 0.64, fill: 'rgba(242,80,110,0.06)' }
    ],
    subStars: [
      { cx: 9, cy: 20, r: 0.85, fill: CRIMSON },
      { cx: 15, cy: 37, r: 0.8, fill: CRIMSON, alt: true },
      { cx: 28, cy: 45, r: 0.75, fill: CRIMSON },
      { cx: 68, cy: 8, r: 0.85, fill: CREAM, alt: true },
      { cx: 85, cy: 22, r: 0.8, fill: CREAM },
      { cx: 22, cy: 74, r: 0.75, fill: CRIMSON, alt: true }
    ]
  },
  eclipse: {
    stars: [
      { x: 35, y: 11, twinkleClass: 'tw-1' },
      { x: 8, y: 30, twinkleClass: 'tw-2' },
      { x: 50, y: 50, twinkleClass: 'tw-3' },
      { x: 92, y: 30, twinkleClass: 'tw-4' },
      { x: 65, y: 14, twinkleClass: 'tw-5' },
      { x: 50, y: 83, twinkleClass: 'tw-6' }
    ],
    edges: [
      { from: 0, to: 1, color: CRIMSON },
      { from: 1, to: 2, color: CRIMSON },
      { from: 0, to: 2, color: CRIMSON, dashed: true },
      { from: 3, to: 4, color: CREAM },
      { from: 4, to: 2, color: CREAM, dashed: true },
      { from: 3, to: 2, color: CREAM },
      { from: 2, to: 5, color: CREAM }
    ],
    guides: [
      { d: 'M50,6 L50,92', stroke: CRIMSON, width: 0.32, opacity: 0.45, dashed: true },
      { d: 'M42,42 L25,25 L8,30 L14,43 L11,57 L25,52 L33,62 L42,52', stroke: CRIMSON, width: 0.44, opacity: 0.56, fill: 'rgba(242,80,110,0.04)' },
      { d: 'M25,25 L11,57 M40,26 Q32,19 35,11', stroke: CRIMSON, width: 0.4, opacity: 0.56 },
      { d: 'M58,42 L75,25 L92,30 L85,43 L87,55 L75,51 L67,61 L58,52', stroke: CREAM, width: 0.44, opacity: 0.56, fill: 'rgba(243,215,191,0.04)' },
      { d: 'M57,14 A8,2.6 0 1,0 73,14 A8,2.6 0 1,0 57,14', stroke: CREAM, width: 0.42, opacity: 0.6 },
      { d: 'M41,34 L59,34 L50,50 L59,66 L41,66 L50,50 Z', stroke: CREAM, width: 0.38, opacity: 0.5 },
      { d: 'M50,76 L44,83 L50,90 L56,83 Z', stroke: CRIMSON, width: 0.38, opacity: 0.54 }
    ],
    subStars: [
      { cx: 25, cy: 25, r: 0.8, fill: CRIMSON },
      { cx: 11, cy: 57, r: 0.75, fill: CRIMSON, alt: true },
      { cx: 75, cy: 25, r: 0.8, fill: CREAM },
      { cx: 87, cy: 55, r: 0.75, fill: CREAM, alt: true }
    ]
  }
};
