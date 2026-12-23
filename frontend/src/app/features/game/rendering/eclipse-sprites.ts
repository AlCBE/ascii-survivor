import { DAWN_PALETTE, EclipseForm, PlayerState } from '../models/game.models';
import { BALANCE_LIMITS } from '../engine/combat-balance';

/**
 * Paleta estricta de 5 colores oficiales (recortados de las tiras 128x72 a grilla exacta 10.5px,
 * cero mixels, alfa binario, cabezas alineadas y rebote/vuelo nativo del artista):
 * V=#252130 (void), S=#2B3346 (slate), G=#57705D (sage), C=#F3D7BF (cream), R=#F2506E (crimson).
 * - Véspera (Demonio — Zani femenina): [0] contacto A, [1] paso, [2] contacto B, [3] cansada.
 * - Aurel (Ángel — Olivia): [0] planeo A, [1] elevación alta, [2] empuje/paso B, [3] cansada.
 */
const ECLIPSE_CHAR_COLOR: Record<string, string> = {
  V: DAWN_PALETTE.void,
  S: DAWN_PALETTE.slate,
  G: DAWN_PALETTE.sage,
  C: DAWN_PALETTE.cream,
  R: DAWN_PALETTE.crimson
};

// Pies en fila y=42 a escala 2x (alineado exacto a hero_0 e Ishamel: sy + 23 px)
const ECLIPSE_FEET_BOTTOM_ROW = 42;
// Ciclo real fluido de 4 tiempos: [0] contacto A -> [1] paso/arriba -> [2] contacto B -> [1] paso/arriba
const ECLIPSE_WALK_SEQUENCE: readonly number[] = [0, 1, 2, 1];
const ECLIPSE_TIRED_SEQUENCE: readonly number[] = [3, 4, 5, 4];

const VESPERA_0: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '............VV........V...........',
  '...........VSV........VV..........',
  '..........VVS.VVVVVV..VSV.........',
  '..........VSVVCCCCCCVVVVSV........',
  '..........VVSVVCCCCCCCCVVV........',
  '..........VVVVVCCCCCCCCCVV........',
  '.........VCVVVCCCCCCCCCCV.........',
  '.........VCCVCCCCCCCCCCCCV........',
  '.........VCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCCCV........',
  '........VCCCCCCVVVCCCVVCCV........',
  '.......VCCCCCCCVCVCCCVCCV.........',
  '.......VCCCCCCCCCVCCCVCCV.........',
  '........VCCCCCCCCCCCCCCCCV........',
  '.........VCCCCCCCCCCCCVCVV........',
  '.......VV.VVCVCVVCCCVVCV..........',
  '......VSSV..VVVVCVVVV.V.V.........',
  '.....VSSVSVVSVSVCSRVSVSVSV........',
  '....VSSVVVVSSSVSSCGCGSVSVV........',
  '....VSVSVVSSSSVSSVGGVSVVVSV.......',
  '...VSVSVVSSSVVSVSGGGGVVVVVV.......',
  '...VSVSVSSSV.VVSVGGGGVVVSVCV......',
  '...VSVVCSSV..VVSVGGGGVVVSVCCV.....',
  '...VV.VCCVV.VVSSVGGGGVVVVCCCV.....',
  '......VCCV.VVSSSVGGGGSV.VVVV......',
  '.......VV.VVVSSVVVVVVVSV..........',
  '.........VVSSSVSSSSVVVSV..........',
  '.......VVVSSSSVSSSSSVVVSV.........',
  '.......VVSSSSVVVSSSSSVVSV.........',
  '........VSSSVVVVVSVSSVVSV.........',
  '.........VSVVVVVVVSVVV.V..........',
  '..........VVVVVV.VVVSV............',
  '..........VVVV....VVSSVVV.........',
  '...........VVVV....VSSSSV.........',
  '............VVV.....VSVV..........',
  '....................VVV...........',
  '..................................'
];

const VESPERA_1: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '............VV........V...........',
  '...........VSV........VV..........',
  '..........VVS.VVVVVV..VSV.........',
  '..........VSVVCCCCCCVVVVSV........',
  '..........VVSVVCCCCCCCCVVV........',
  '..........VVVVVCCCCCCCCCVV........',
  '.........VCVVVCCCCCCCCCCV.........',
  '.........VCCVCCCCCCCCCCCCV........',
  '.........VCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCCCV........',
  '........VCCCCCCVVVCCCVVCCV........',
  '.......VCCCCCCCVCVCCCVCCV.........',
  '.......VCCCCCCCCCVCCCVCCV.........',
  '........VCCCCCCCCCCCCCCCCV........',
  '......VV.VCCCCCCCCCCCCVCVV........',
  '......VVV.VVCVCVVCCCVVCV..........',
  '....VVSVVVVVVVVVCVSVVV.V..........',
  '....VSVVVVVVSVVVCSRVSVS...........',
  '...VSVVSVVVVSSVSSGGGSSV...........',
  '...VSVSVSVVSSSVVSSGGSSV...........',
  '..VSSVSVVVVSSVVVVGGGGVV...........',
  '..VSV.V...VSSVVSVGGGGVVV..........',
  '..VV......VSSVVSVGGGGVVV..........',
  '..........VSSVVSVGGGGVVVV.........',
  '..........VCCCVSVVVSVSVCV.........',
  '..........VCCCVVSSSSSVVCV.........',
  '.........VVVVVSVSSVVSVSV..........',
  '........VVSSSSSVSSVSSVSV..........',
  '........VSSSSSVSSSVSVVSV..........',
  '.........VSSSSVVSSVVVVSV..........',
  '..........VSSVVVVVVVVVSV..........',
  '...........VVVVVVVVV..V...........',
  '.............VVVVVV...............',
  '.............VVSSV................',
  '..............VSSSV...............',
  '..............VVVVV...............',
  '..................................',
  '..................................'
];

const VESPERA_2: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '............VV........V...........',
  '...........VSV........VV..........',
  '..........VVS.VVVVVV..VSV.........',
  '..........VSVVCCCCCCVVVVSV........',
  '..........VVSVVCCCCCCCCVVV........',
  '..........VVVVVCCCCCCCCCVV........',
  '.........VCVVVCCCCCCCCCCV.........',
  '.........VCCVCCCCCCCCCCCCV........',
  '.........VCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCCCV........',
  '........VCCCCCCVVVCCCVVCCV........',
  '.......VCCCCCCCVCVCCCVCCV.........',
  '.......VCCCCCCCCCVCCCVCCV.........',
  '........VCCCCCCCCCCCCCCCCV........',
  '.........VCCCCCCCCCCCCVCVV........',
  '......VVV.VVCVCVVCCCVVCV..........',
  '.....VSSSV..VVVVCVVVV..V..........',
  '....VSSVVSVVVVSVCSRVSV............',
  '....VSVVVVSVVSVSSCGCGSV...........',
  '...VSVVSVVVVVSSVSVGGVSV...........',
  '...VSVSVSVVVVSSSVGGGVVV...........',
  '..VSSVSVVVVSVVSSSGGCCV............',
  '..VSV.V..VCVVVVSSGGCCV............',
  '..VV.....VCCVSSVVGGCCV............',
  '..........VVVSSSVVVVVV............',
  '.........VVVSSSVVVVVVV............',
  '.......VVVVSSSSVVVVVVVV...........',
  '......VVVSSSSSVVVVVVVVVV..........',
  '.......VSSSSSVVVVVVVVVVV..........',
  '.......VVSSSVVVVVVVVVVVV..........',
  '.........VVVVVVV..VVVVVV..........',
  '.........VVVVVV....VVVSSVVV.......',
  '.........VVVV........VSSSSV.......',
  '........VVVV..........VSVV........',
  '.........VVSV.........VVV.........',
  '.........VVVV.....................',
  '..................................'
];

const VESPERA_3: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '.............VV...................',
  '............VSV........V..........',
  '...........VSV.VVVVVV..VV.........',
  '...........VSVVCCCCCCVVVSV........',
  '...........VVSVVCCCCCCCVVV........',
  '...........VVVVVCCCCCCCCVV........',
  '..........VCVVVCCCCCCCCCV.........',
  '..........VCCCCCCCCCCCCCC.........',
  '.........VCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCVCV........',
  '........VCCCCCCVVVVCCVVVV.........',
  '.........VCCCCCCCVCCCVCCV.........',
  '.......V.VCCCCCCCCCCCCCCCV........',
  '......VSV.VCVVCVCCCCCCVCCV........',
  '.....VSVSV.VVVVCVCCCCVCCV.........',
  '....VSSVSSVVSVSVCVVVVVVV..........',
  '....VSVVVVVSSSVVVRVSVVSV..........',
  '...VSVVSVVVSSVSVCSCSVVVSV.........',
  '...VSVSVVVVSSVSVGGVSVVVVV.........',
  '..VVSVSV.VVSSVSVGGGVVVSVV.........',
  '..VSVSV.VSVSSVVGGGVVVVSVSV........',
  '..VSVV..VSVVVVVGGGVVVVVVSV........',
  '..VSV..VVSVSSSVGGGVVVV.VSV........',
  '...V...VSSVVVVVVVVVVVVV.V.........',
  '......VVSSVCCCVSSSSVVCV...........',
  '......VSSSVCCVSVVSSVSVV...........',
  '......VSSSSVVSSVVSSSVSV...........',
  '.......VSSSVSSVVVVSVVSV...........',
  '........VVVVVV..VVVVVV............',
  '.......VVVVVV...VVVVV.............',
  '......VSVVVV.....VVSSVVV..........',
  '......VSSV........VSSSSV..........',
  '.......VSSV........VSVV...........',
  '........VVV........VVV............',
  '..................................'
];

const AUREL_0: readonly string[] = [
  '..................................',
  '..................................',
  '...............CCCRCCC............',
  '..............CC.....CC...........',
  '...............CCCCCCC............',
  '..................................',
  '........VV.....VVVVVVV...V........',
  '........VCV...VCCCCCCCV.VCV.......',
  '...V....VCCVVVCCCCCCCCCVCCV.......',
  '..VCV....VCCVCCCCCCVVVVCVCV..VV...',
  '..VCV...VCCCCVCCCVVCCCCVCVV.VCV...',
  '..VCCV...VCCCVCCVCCCCCCCVV..VCV...',
  '...VCCV...VVCVCVCCCCCVCCCV.VCCV...',
  '..VVCCV....VGCCVCCCCVVVCCVVVCSCV..',
  '..VCSCCV..VCCCVCCCCVVVVVCCVCCSCV..',
  '..VCCCCCVVVCCCVCVVVVVVRVCCVCCCV...',
  '...VCCCCCVCCCVCVVVVVVVRVCCVCCV....',
  '..VCVCCCCVCCCVCVCCCCCCCVCVCCSCV...',
  '...CCCCCVCCCVCCCCCCCCCCVCVSCCV....',
  '...VCCCCVCCCVCCCVCCCCCVCCVCSV.....',
  '....VSSCSVCCVCCCCVVVVVCCVSSCCV....',
  '....VCCSSCVCCVCCCVCCGVVVSCSCV.....',
  '.....VVSCSSVVCVCCCVCCVCVSSCV......',
  '.......VVSSVRCCVCCVVVCCRVSV.......',
  '.........VVCCRCVCCVCCCCVCV........',
  '........VVCCCCRVVCVCCCCVCCV.......',
  '.......VCCCCCCVVVCVCCCVCCCCVVV....',
  '......VCVCCCCVVCRVCCCCVCCCCVCCV...',
  '.....VCCCVCCV.VCCRRCCRVVCCVCVV....',
  '......VVVVCCVVCCCCCCCCV.VCVVV.....',
  '.......VVVCV.VCCCCCCCCCVVCVV......',
  '........VVV..VCCCCCCCCCV.VV.......',
  '.........V..VCCCCCCCCCCV..........',
  '...........VCCCCCCCCCCCV..........',
  '..........VCCCCCCCCCCCV...........',
  '.......VVVCCCCCCCCCCCCV...........',
  '.......VCCCCCCCCCCCCCCV...........',
  '........VCCCCCCCCCCCCCCV..........',
  '.........VCCCCCCCCCCCCCV..........',
  '..........VVVVCCCCCCCCCV..........',
  '............VCVCCCCVVVV...........',
  '.............VVVVVVCCCV...........',
  '...................VVVV...........',
  '..................................'
];

const AUREL_1: readonly string[] = [
  '..............CCCRCCC.............',
  '.............CC.....CC............',
  '..............CCCCCCC.............',
  '..................................',
  '.......VV.....VVVVVVV...V.........',
  '.......VCV...VCCCCCCCV.VCV........',
  '.......VCCVVVCCCCCCCCCVCCV........',
  '........VCCVCCCCCCVVVVCVCV........',
  '.......VCCCCVCCCVVCCCCVCVV........',
  '........VCCCVCCVCCCCCCCVV.........',
  '.........VVCVCVCCCCCVCCCV.........',
  '..........VVCCVCCCCVVVCCVV........',
  '.........VCCCVCCCCVVVVVCCV........',
  '.........VCCCVCVVVVVVRVCCV........',
  '........VCCCVCVVVVVVVRVCCV........',
  '........VCCCVCVCCCCCCCVCV.........',
  '......VVCCCVCCCCCCCCCCVCVV........',
  '.....VCVCCCVCCCVCCCCCVCCVCV.......',
  '....VCCCVVCVCCCCVVVVVCCVCCCV......',
  '...VCCSSCVVCVCCCVCCRVVVVCSCCV.....',
  '...VCSCSSSVVCVCCCVCCVCVSSSSCV.....',
  '...VCVCCSSSVCCVCCVVVCCVSSCSCV.....',
  '..VCCCCSSSVCRCVCCVCCCCRVSSCSCV....',
  '..VCCCSVSVCCCRVVCVCCCCRVSVCSCV....',
  '..VCSCV.VCCCCVVVCVCCCVCCVVVVCV....',
  '..VCVV.VCCCCCVCRVCCCCVCCCV.VCV....',
  '..VCV.VVCCCCCVCCRRCCRVCCCCV.V.....',
  '...V.VVCVCCCVCCCCCCCCVCCCVCV......',
  '.....VCCCVCCVCCCCCCCCCVCCVCCV.....',
  '......VVVVCVCCCCCCCCCCVCVVVV......',
  '........VVCVCCCCCCCCCCVCV.........',
  '..........VCCCCCCCCCCCVV..........',
  '.........VCCCCCCCCCCCCV...........',
  '........VCCCCCCCCCCCCCV...........',
  '.......VCCCCCCCCCCCCCCV...........',
  '.......VVCCCCCCCCCCCCCV...........',
  '........VVVVVCCCCCCCCCV...........',
  '..........VVCVVCCCCCCCV...........',
  '...........VCCVVVVVVVV............',
  '............VV...VCCV.............',
  '..................VVV.............',
  '..................................',
  '..................................',
  '..................................'
];

const AUREL_2: readonly string[] = [
  '..................................',
  '..................................',
  '..............CCCRCCC.............',
  '.............CC.....CC............',
  '..............CCCCCCC.............',
  '..................................',
  '.......VV.....VVVVVVV...V.........',
  '.......VCV...VCCCCCCCV.VCV........',
  '.......VCCVVVCCCCCCCCCVCCV........',
  '........VCCVCCCCCCVVVVCVCV........',
  '.......VCCCCVCCCVVCCCCVCVV........',
  '........VCCCVCCVCCCCCCCVV.........',
  '.........VVCVCVCCCCCVCCCV.........',
  '..........VVCCVCCCCVVVCCVV........',
  '.........VCCCVCCCCVVVVVCCV........',
  '.........VCCCVCVVVVVVRVCCV........',
  '........VCCCVCVVVVVVVRVCCV........',
  '........VCCCVCVCCCCCCCVCV.........',
  '......VVVCCVCCCCCCCCCCVCVV........',
  '.....VCCVCCVCCCVCCCCCVCCVCV.......',
  '....VCCCCVCVCCCCVVVVVCCVCCCV......',
  '...VCCSVCCVCVCCCVCCGVVVCVVCCV.....',
  '..VCCSSCSCCVCVCCCVCCVCVSCSSCCV....',
  '..VCCCCSCSSVCCVCCVVVCCVSSCCVCV....',
  '.VCCCCCSSSVCRCVCCVCCCCRVSSCCCCV...',
  '.VCCCCVCVSVCCRVVCVCCCCGVSVCVCCV...',
  'VCCVCV.V.VCCCVVVCVCCCVCCV.V.VCV...',
  'VCV.V...VCCCCVVRVCCCCVCCCV.V.VV...',
  '.V.....VCCCCCVCRRRCCRVCCCCV.......',
  '......VVVCCCVVCCCCCCCVCCCVCV......',
  '......VCCVCCVCCCCCCCCCVCVCCV......',
  '.....VCCCVVCVCCCCCCCCCVCVVV.......',
  '......VVVVVCVCCCCCCCCCVCV.........',
  '.........VVVCCCCCCCCCCCV..........',
  '...........VCCCCCCCCCCCV..........',
  '..........VCCCCCCCCCCCCV..........',
  '.........VCCCCCCCCCCCCCCV.........',
  '........VCCCCCCCCCCCCCCCV.........',
  '........VCCCCCCCCCCCCVVCV.........',
  '.........VCCCCCCCCCVVCVV..........',
  '..........VVCCCCCVVVCCCV..........',
  '............VVVVV..VCCVV..........',
  '....................VVV...........',
  '..................................'
];

const AUREL_3: readonly string[] = [
  '..............CCCCCCC.............',
  '.............CC......CCC..........',
  '...............CCCC....CC.........',
  '...................CCCCC..........',
  '.......VV.....VVVVVS..............',
  '.......VCCV.VVCCCCCCRV...VV.......',
  '.......VCCS.SSCCCCCCCS..SSV.......',
  '.......VCCCVCCCCCCCCCCVVSCV.......',
  '.......VVCCCVCCCCCCCCCCCSCV.......',
  '.......VCCCCVCCCCCVVVVVCCVV.......',
  '........VCCCVCCSVVCCCCCCSCV.......',
  '........VVVCCCVRCCCCCCCCRVV.......',
  '.......VCCCCCVCCCCCCVVCCCCV.......',
  '.......VCCCCCVCCCCCVVVVCCCV.......',
  '......VCCCCCCCCCCCCVVSVCCCV.......',
  '......VCCCCCSCRSVVVVVRVSCCV.......',
  '....V.VCCCCVCCVVVVVVVRVSCCV.......',
  '..VVCVCCCCCVCCSCCCCCCCVCCCV.......',
  '.VCCCVCCCCVCCCCCCCCCCCVCCV........',
  '.VCCCCVCCCVCCCVRCCCCCCVCCV........',
  'VCCCVCCVCCVVCCCSVVVVVVCCSCV.......',
  'VCCCSSCCVCCCVCCSCCCVVCVVSCV.......',
  'CCCSCSSSVCCCVCCSVSSCCSVVSCV.......',
  'CCCVCSSSVSCCRSCSSCCCSVSSSCCV......',
  'CCCSCSSSVSRCRVCSCCCCSVSSSSCV......',
  'CCCSCSSSVCCRCVCSCCCCRVSCRVCV......',
  'CCCCCSVSVCCCCVCSCCCVCVSCRVCV......',
  'CCCCCV.VVCCCCVVRCCVCCVVCCSCV......',
  'CCCCV..VVCCCCVRCRRVCCVSSSCV.......',
  'CCCVV.VCVCCCCCVCCCVCCCVVSCV.......',
  'CCCV..VCVCCCCCVCCCCCCCVVSCV.......',
  'VCCV..VCVCCCCVVCCCCVCCVVSCV.......',
  'VCCV..VSCCCCCCVCCCCVSSVVSC........',
  'VCSV..VVCCCVSCVCCCCVSVV..V........',
  '.VV...VVCCVVCCVCCCCVCV............',
  '......VCVVVCVVCCCCCCV.............',
  '......VCCCCCCCCCCCCCV.............',
  '.....VCCCCCCCCCCCCCCCV............',
  '....VCCCCCCCCCCCCCCCCCVV..........',
  '..VVCCCCCCCCCCCCCCCCVVVV..........',
  '..VVCCCCCCCCCCCCCCCVCCCCV.........',
  '....VVCCCCCCCCCCCVVCCCVV..........',
  '......VVVVVVVVVVV..VVV............',
  '..................................'
];

// Retrato 52x44 para el selector del menú: Véspera izq. + Aurel der. hombro con hombro
export const ECLIPSE_PORTRAIT_GRID: readonly string[] = [
  '....................................................',
  '....................................................',
  '...................................CCCRCCC..........',
  '..................................CC.....CC.........',
  '...................................CCCCCCC..........',
  '....................................................',
  '............................VV.....VVVVVVV...V......',
  '...........VV........V......VCV...VCCCCCCCV.VCV.....',
  '..........VSV........VVV....VCCVVVCCCCCCCCCVCCV.....',
  '.........VVS.VVVVVV..VSVV....VCCVCCCCCCVVVVCVCV..VV.',
  '.........VSVVCCCCCCVVVVSV...VCCCCVCCCVVCCCCVCVV.VCV.',
  '.........VVSVVCCCCCCCCVVVV...VCCCVCCVCCCCCCCVV..VCV.',
  '.........VVVVVCCCCCCCCCVVCV...VVCVCVCCCCCVCCCV.VCCV.',
  '........VCVVVCCCCCCCCCCVCCV....VGCCVCCCCVVVCCVVVCSCV',
  '........VCCVCCCCCCCCCCCCVCCV..VCCCVCCCCVVVVVCCVCCSCV',
  '........VCCCCCCCCCCCCCCCVCCCVVVCCCVCVVVVVVRVCCVCCCV.',
  '.......VCCCCCCCCCCCCCCCCVCCCCVCCCVCVVVVVVVRVCCVCCV..',
  '.......VCCCCCCVVVCCCVVCCVCCCCVCCCVCVCCCCCCCVCVCCSCV.',
  '......VCCCCCCCVCVCCCVCCVCCCCVCCCVCCCCCCCCCCVCVSCCV..',
  '......VCCCCCCCCCVCCCVCCVCCCCVCCCVCCCVCCCCCVCCVCSV...',
  '.......VCCCCCCCCCCCCCCCCVSSCSVCCVCCCCVVVVVCCVSSCCV..',
  '........VCCCCCCCCCCCCVCVVCCSSCVCCVCCCVCCGVVVSCSCV...',
  '......VV.VVCVCVVCCCVVCV..VVSCSSVVCVCCCVCCVCVSSCV....',
  '.....VSSV..VVVVCVVVV.V.V...VVSSVRCCVCCVVVCCRVSV.....',
  '....VSSVSVVSVSVCSRVSVSVSV....VVCCRCVCCVCCCCVCV......',
  '...VSSVVVVSSSVSSCGCGSVSVV...VVCCCCRVVCVCCCCVCCV.....',
  '...VSVSVVSSSSVSSVGGVSVVVSV.VCCCCCCVVVCVCCCVCCCCVVV..',
  '..VSVSVVSSSVVSVSGGGGVVVVVVVCVCCCCVVCRVCCCCVCCCCVCCV.',
  '..VSVSVSSSV.VVSVGGGGVVVSVCVCCVCCV.VCCRRCCRVVCCVCVV..',
  '..VSVVCSSV..VVSVGGGGVVVSVCCVVVCCVVCCCCCCCCV.VCVVV...',
  '..VV.VCCVV.VVSSVGGGGVVVVCCCVVVCV.VCCCCCCCCCVVCVV....',
  '.....VCCV.VVSSSVGGGGSV.VVVV.VVV..VCCCCCCCCCV.VV.....',
  '......VV.VVVSSVVVVVVVSV......V..VCCCCCCCCCCV........',
  '........VVSSSVSSSSVVVSV........VCCCCCCCCCCCV........',
  '......VVVSSSSVSSSSSVVVSV......VCCCCCCCCCCCV.........',
  '......VVSSSSVVVSSSSSVVSV...VVVCCCCCCCCCCCCV.........',
  '.......VSSSVVVVVSVSSVVSV...VCCCCCCCCCCCCCCV.........',
  '........VSVVVVVVVSVVV.V.....VCCCCCCCCCCCCCCV........',
  '.........VVVVVV.VVVSV........VCCCCCCCCCCCCCV........',
  '.........VVVV....VVSSVVV......VVVVCCCCCCCCCV........',
  '..........VVVV....VSSSSV........VCVCCCCVVVV.........',
  '...........VVV.....VSVV..........VVVVVVCCCV.........',
  '...................VVV.................VVVV.........',
  '....................................................'
];

const VESPERA_4: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '.............VV...................',
  '............VSV........V..........',
  '...........VSV.VVVVVV..VV.........',
  '...........VSVVCCCCCCVVVSV........',
  '...........VVSVVCCCCCCCVVV........',
  '...........VVVVVCCCCCCCCVV........',
  '..........VCVVVCCCCCCCCCV.........',
  '..........VCCCCCCCCCCCCCC.........',
  '.........VCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCVCV........',
  '........VCCCCCCVVVVCCVVVV.........',
  '.......V.VCCCCCCCVCCCVCCV.........',
  '......VV.VCCCCCCCCCCCCCCCV........',
  '.....VVSV.VCVVCVCCCCCCVCCV........',
  '....VVSVSV.VVVVCVCCCCVCCV.........',
  '...VSSVSSVVSVVVCCVVVVVVV..........',
  '...VSVVVVVSSSSVVVRVSVSV...........',
  '..VSVVSVVVVSSVSVCSCSVVSV..........',
  '..VSVSVVVSVSSVSVGGSSVVVV..........',
  '.VVSVSV.VSVSSVSVGGGVVSVV..........',
  '.VSVSV..VSVSSVVGGGVVVSVSV.........',
  '.VSVV..VVSVVVVVGGGVVVVVSV.........',
  '.VSV...VVSVSSSVGGGVVVVVSV.........',
  '..V....VSSVVVVVVSVVVVV.V..........',
  '......VVSSVCCCVSVSVVCV............',
  '.....VVSSSVCCVSVSSVVCV............',
  '.....VSSSSSVVSSVSSVSV.............',
  '......VSSSSVSSSVVVVSV.............',
  '.......VSSVVVVVVVVVSV.............',
  '........VVVVVVVVVVVV..............',
  '..........VVVVVVV.................',
  '..........VSSVVSV.................',
  '..........VSSSVVVV................',
  '..........VVVVV...................',
  '..................................'
];

const VESPERA_5: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '.............VV...................',
  '............VSV........V..........',
  '...........VSV.VVVVVV..VV.........',
  '...........VSVVCCCCCCVVVSV........',
  '...........VVSVVCCCCCCCVVV........',
  '...........VVVVVCCCCCCCCVV........',
  '..........VCVVVCCCCCCCCCV.........',
  '..........VCCCCCCCCCCCCCC.........',
  '.........VCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCCCV........',
  '........VCCCCCCCCCCCCCCVCV........',
  '........VCCCCCCVVVVCCVVVV.........',
  '.........VCCCCCCCVCCCVCCV.........',
  '.......V.VCCCCCCCCCCCCCCCV........',
  '......VSV.VCVVCVCCCCCCVCCV........',
  '.....VSVSV.VVVVCVCCCCVCCV.........',
  '....VSSVSSVVSVSVCVVVVVVV..........',
  '....VSVVVVVSSSVVVRVSVVSV..........',
  '...VSVVSVVVSSVSVCSCSVVVSV.........',
  '...VSVSVVVVSSVSVGGVSVVVVV.........',
  '..VVSVSV.VVSSVSVGGGVVVSVV.........',
  '..VSVSV.VSVSSVVGGGVVVVSVSV........',
  '..VSVV..VSVVVVVGGGVVVVVVSV........',
  '..VSV...VSVSSSVGGGVVSS.VSV........',
  '...V...VVSVVVVVVVVSVVVV.V.........',
  '......VVSSVCCCVSSSSSVCV...........',
  '.....VSSSSVCCVSSVVSSSVV...........',
  '.....VSSSSSVVSSVVVSSVVV...........',
  '......VVSSSVSSSVVVVVVVV...........',
  '........VVVVVVV..VVVVVV...........',
  '........VVVVVV....VVVSSVVV........',
  '........VVVV........VSSSSV........',
  '.......VVVV..........VSVV.........',
  '........VVSV.........VVV..........',
  '........VVVV......................',
  '..................................'
];

const AUREL_4: readonly string[] = [
  '..................................',
  '..................................',
  '..............CCCCCCC.............',
  '.............CC......CCC..........',
  '...............CCCC.....C.........',
  '...................CCCCC..........',
  '.......VVV....VVVVVV..............',
  '.......VCCV.VVCCCCCCCV...VV.......',
  '.......VCCCVSCCCCCCCCCSVVSV.......',
  '.......VSCCSRCCCCCCCCCCSVCV.......',
  '.......VVSCCVCCCCCCCCCCCVCV.......',
  '.......VCCCCVCCCCCVVVVVCCVV.......',
  '........VSCCVCCSVVCCCCCCVCV.......',
  '........VVVRCCVCCCCCCCCCCVV.......',
  '.......VCCCCCVCCCCCCVVCCCCV.......',
  '.......VCCCCCVCCCCCVVVVCCCV.......',
  '......VCCCCCVCCSVVVVVVVSCCV.......',
  '....V.VCCCCVCCVVVVVVVVVVSCV.......',
  '...VCVCCCCCVCCSSCCCCCCSSCCV.......',
  '..VCCVCCCCCCCCRCCCCCCCSSCCV.......',
  '..VCCSCCCCVCCCCCCCCCCCSCCV........',
  '..VCCCVCCRVCCCSCCCCCCCSCCV........',
  '.VCCSCCVCRVVCCCSVVVVVVCCV.........',
  '.VCCSSCCSSCCVCCSSCCVVCSVCV........',
  'VCCSCSSSVSCCVCCSVVVCCVVSCV........',
  'VCCSCSSSVSRCRVCSSCCCVVVSCV........',
  'VCCSCSSSVSCRCVCSSCCCRVVSSCV.......',
  'VCCCCVVSVSCCCVCSSCCVCVVCVCV.......',
  'VCCCCV.VVSCCCVSCCCSRCVVCSCV.......',
  'VCCCCV.VVSCCCVSRRRVCCVVCSCV.......',
  'VCCCV..SVSCCCSSRCRVCCSSSCS........',
  'VCCVV.VCCSCCCCVRCCSCCCSVCV........',
  'VCCV..VCSSCCCCVCCCCCCCSSCV........',
  '.VCV..VCCSCCCVVCCCCVCCSSCV........',
  '.VCV..VVCCCVVCVCCCCCVVVVCV........',
  '..V..VCVCCVVCCVCCCCCCV..V.........',
  '.....VCCCVVCVVCCCCCCV.............',
  '.....VCCCCCCCCCCCCCCV.............',
  '....VCCCCCCCCCCCCCCCV.............',
  '..VVCCCCCCCCCCCCCCCV..............',
  '.VCCCCCCCCCCCCCCCCCCV.............',
  '.VVCCCCCCCCCCCCCCCCCV.............',
  '...VVVVVVVVVVVVVVVVV..............',
  '..................................'
];

const AUREL_5: readonly string[] = [
  '...............CCCCCCC............',
  '..............CC......CCC.........',
  '................CCCC.....C........',
  '....................CCCCC.........',
  '........VV.....VVVVVS.............',
  '........VCSV.VVCCCCCCCV...VV......',
  '........VCCS.SSCCCCCCCSS..SV......',
  '........VCCCVCCCCCCCCCCSVVCV......',
  '........VVCCCVCCCCCCCCCCCVCV......',
  '........VCCCCVCCCCCVVVVVCCVV......',
  '.........VCCCVCCSVVCCCCCCVCV......',
  '.........VVVRCCVRCCCCCCCCCVV......',
  '........VRCCCCVCCCCCCVVRCCCV......',
  '........VRCCCCVCCCCCVVVVCCCV......',
  '.......VCCCCCCCCCCCCVVVVCCCV......',
  '.......VCCCCCSCRVVVVVVVVSRCV......',
  '.....V.VCCCCVCCVVVVVVVVVSSCV......',
  '....VCVCCCCCVCCSCCCCCCCSSCCV......',
  '..VSCCVCCCCVCCCCCCCCCCCSCCV.......',
  '..VSCCCVCCCVCCCVCCCCCCCSCCV.......',
  '.VCCCVCCVRCVVCCCSVVVVVVRCVCV......',
  '.VCCCSSCCSCCCVCCSSCCVVCSVSCV......',
  'VCCCSCSSSVCCCVCCSVSSCCVVSSCV......',
  'VCCCSCSSSVSRCRSCSSCCCSVVSVCCV.....',
  'VCCCSCSSSVSRCRVCSSCCCSVVSSSCV.....',
  'VCCCSCSSSVCCRCVCSSCCCRVVCCVCV.....',
  'VCCCCCSVSVCCCCVCSSCCVCVVCCSCV.....',
  'VCCCCCV.VVCCCCVVCCCVCCVVCCSCV.....',
  'VCCCCV..VVCCCCVRRRRVCCVVSSCV......',
  'VCCCVV.VCSCCCCCVCCCVCCCSVSCV......',
  'VCCCV..VCSCCCCCVCCCCCCCSVSCV......',
  '.VCCV..VCSCCCCVVCCCCVCCSVVCV......',
  '.VCCV..VSCCCCCCVCCCCVSSVVVC.......',
  '.VCCS..VVCCCVSCVCCCCVSVV..V.......',
  '..VV...VVCCVVCCVCCCCVCV...........',
  '.......VCSVVCVVCCCCCCV............',
  '......VCCCCCCCCCCCCCCV............',
  '.....VCCCCCCCCCCCCCCCCV...........',
  '....VVCCCCCCCCCCCCCCCCV...........',
  '....VCCCCCCCCCCCCCCCVVV...........',
  '....VCCCCCCCCCCCCCCVCCCSV.........',
  '.....VVCCCCCCCCCSVVVCCCSV.........',
  '.......VVVVVVVVV....VVV...........',
  '..................................'
];

export const ANGEL_SPRITE_FRAMES: readonly (readonly string[])[] = [
  AUREL_0,
  AUREL_1,
  AUREL_2,
  AUREL_3,
  AUREL_4,
  AUREL_5
];
export const DEMON_SPRITE_FRAMES: readonly (readonly string[])[] = [
  VESPERA_0,
  VESPERA_1,
  VESPERA_2,
  VESPERA_3,
  VESPERA_4,
  VESPERA_5
];

const COIN_0_DEMON: readonly string[] = [
  '.........VVVVVV.........',
  '.......VVCCCCCCVV.......',
  '.....VVCCGVVVVGCCVV.....',
  '....VCCVVGCCCCGVVCCV....',
  '...VCCVGCCCCCCCCGVCCV...',
  '..VCCVCCCCCCCCCCCCVCCV..',
  '..VCVCCCVCCCCCCVCCCVCV..',
  '.VCVGCCVVCCCCCCVVCCGVCV.',
  '.VCVCCVGVCCCCCCVGVCCVCV.',
  'VCCCCVGVCCCCCCCCVGVCGCCV',
  'VCVCVSSVCCCCCCCCVSSVCVCV',
  'VCVCVSGVVCCCCCCVVGSVCVCV',
  'VCVCVSSGSVCRRCVSGSSVCVCV',
  'VCVCGVSSGVCCCCVGSSVGCVCV',
  'VCCSCGVSSVCCCCVSSVGCSCCV',
  '.VCVCCGVVCCCCCCVVGCCVCV.',
  '.VCVCCCCCCCCCCCCCCCCVCV.',
  '..VCVCCCCCCCCCCCCCCVCV..',
  '..VCCVCCCCCGGCCCCCVCCV..',
  '...VCCVCCCCGGCCCCVCCV...',
  '....VCCVVGCCCCGVVCCV....',
  '.....VVCCGVVVVGCCVV.....',
  '.......VVCCCCCCVV.......',
  '.........VVVVVV.........'
];

const COIN_1_DEMON_TURN: readonly string[] = [
  '......VVVVVV......',
  '....VVSVGCCCVV....',
  '...VSSVCCVVVCCV...',
  '..VSSVCCSCCCSCCV..',
  '..VSSVCSCCCCCSCV..',
  '.VSSVCVCCCCCCCVCV.',
  '.VGGVCSCGCCGGCSCV.',
  '.VGVCSCCVCCGVCCSCV',
  'VGGVCVCVGCCGGVCVCV',
  'VGGVCGVGVCCCVGVGCV',
  'VSSVCGVSSCCCVSVGCV',
  'VGGVCGVGVCRCVGVGCV',
  'VSSVCGVSGVRVGSVGCV',
  'VSSVCGVSSVRVSSVGCV',
  'VSSVCGCVSVCVSVCGCV',
  'VSSVCVCGVCCCVGCVCV',
  '.VSVCSCCCCCCCCCSCV',
  '.VSSVCSCCCCCCCSCV.',
  '.VSSVCVCCCGCCCVCV.',
  '..VSSVCSCCGCCSCV..',
  '..VSSVCCSCCCSCCV..',
  '...VSSVCCVVVCCV...',
  '....VVSVGCCCVV....',
  '......VVVVVV......'
];

const COIN_2_ANGEL: readonly string[] = [
  '.........VVVVVV.........',
  '.......VVRRRRRRVV.......',
  '.....VVRRSVVVVSRRVV.....',
  '....VRRVVSRRRRSVVRRV....',
  '...VRRVSRRRRRRRRSVRRV...',
  '..VRRVRRRRRRRRRRRRVRRV..',
  '..VRVRRRRRRRRRRRRRRVRV..',
  '.VRVSRRRRVVVVVVRRRRSVRV.',
  '.VRVRRVVVCCCCCCVVVRRVRV.',
  'VRSSRVCCCVVVVVVCCCVRSSRV',
  'VRVRVCGVVRRRRRRVVGCVRVRV',
  'VRVRVCCVVRRRRRRVVCCVRVRV',
  'VRVRRVCCCVVVVVVCCCVRRVRV',
  'VRVRRRVVGCCCCCCGVVRRRVRV',
  'VRSSRRRRRVVVVVVRRRRRSSRV',
  '.VRVRRRRRRRRRRRRRRRRVRV.',
  '.VRVRRRRRRRVVRRRRRRRVRV.',
  '..VRVRRRRRVRCVRRRRRVRV..',
  '..VRRVRRRRVRRVRRRRVRRV..',
  '...VRRVRRRRVVRRRRVRRV...',
  '....VRRVVSRRRRSVVRRV....',
  '.....VVRRSVVVVSRRVV.....',
  '.......VVRRRRRRVV.......',
  '.........VVVVVV.........'
];

const COIN_3_ANGEL_TURN: readonly string[] = [
  '......VVVVVV......',
  '....VVSVSRRRVV....',
  '...VSSVRRVVVRRV...',
  '..VSSVRRSRRRSRRV..',
  '..VSSVRSRRRRRSRV..',
  '.VSSVRVRRRRRRRVRV.',
  '.VGGVRSRRRRRRRSRV.',
  '.VGVRSRRRVVVRRRSRV',
  'VGGVRVRVVCCCVVRVRV',
  'VGGVRSVCCVVVCCVSRV',
  'VSSVRVCGVRRRVGCVRV',
  'VGGVRVCVVRRRVVCVRV',
  'VSSVRSVCCVVVCCVSRV',
  'VSSVRSRVCCCCGVRSRV',
  'VSSVRSRRVVVVVRRSRV',
  'VSSVRVRRRRRRRRRVRV',
  '.VSVRSRRRRVRRRRSRV',
  '.VSSVRSRRVCVRRSRV.',
  '.VSSVRVRRVRVRRVRV.',
  '..VSSVRSRRVRRVRV..',
  '..VSSVRRSRRRSRRV..',
  '...VSSVRRVVVRRV...',
  '....VVSVSRRRVV....',
  '......VVVVVV......'
];

export const ANGEL_MARK_GRID: readonly string[] = [
  '.........VV.........',
  '........VCCV........',
  '........VCCV........',
  '......VVVCCVVV......',
  '...VVVRRSCCSRRVVV...',
  '.VVRRRVVVCCVVVRRRVV.',
  'VRRRVV..VCCV..VVRRRV',
  'VRRV....VCCV....VRRV',
  'VRRRVV..VCCV..VVRRRV',
  '.VVRRRVVVVVVVVRRRVV.',
  '...VVVRRRRRRRRVVV...',
  '......VVVVVVVV......',
  '........VCGV........',
  '........VCGV........',
  '.......VCGGCV.......',
  '.......VCGGCV.......',
  '.......VCGGCV.......',
  '.......VCGGCV.......',
  '.......VCCCCV.......',
  '........VCCV........',
  '........VCCV........',
  '.........VV.........',
  '.........VV.........',
  '.........V..........'
];

export const DEMON_MARK_GRID: readonly string[] = [
  '...V................V...',
  '..VV................VV..',
  '.VGV................VGV.',
  'VGV..................VGV',
  'VSV.....VV....VV.....VSV',
  'VSGV...VCV....VCV...VGSV',
  'VSSGV.VCV......VCV.VGSSV',
  '.VSSV.VV...VV...VV.VSSV.',
  '..VV.VCV..VRRV..VCV.VV..',
  '.....VCV..VRRV..VCV.....',
  '.....VCV...VV...VCV.....',
  '.....VCCV......VCCV.....',
  '......VCCV....VCCV......',
  '......VCCCVVVVCCCV......',
  '.......VCCCCCCCCV.......',
  '........VVCCCCVV........',
  '..........VVVV..........'
];

const VOW_SEAL_A: readonly string[] = [
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '.......VV................VV.......',
  '......VCV................VRV......',
  '......VCCV............V..VRV......',
  '......VCCCV..........VRVVRRV......',
  '......VCCCCVV.......VRRVRRRV......',
  '.....VCVCCCCCVV....VRRRRRRVVV.....',
  '.....VCCSCCCCCCV..VRRRRRRRVRV.....',
  '.....VCCCSCCCVCCVVRRVRRRRRRRV.....',
  '......VCCCCCV.VCCRRV.VRRRRRRV.....',
  '......VVVCCV...VCRV...VRRRRV......',
  '......VCCGCV....VV....VRRRV.......',
  '.......VCCCCV..VRCV..VRRRVV.......',
  '........VVVCCV.VRRV.VRRRRRV.......',
  '........VCCGCCV.VV.VRRRRRV........',
  '.........VVCCCCV..VRRRRVV.........',
  '...........VVVCCVVRRVVV...........',
  '..............VCCRRV..............',
  '...............VCRV...............',
  '................VV................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................',
  '..................................'
];

const VOW_SEAL_B: readonly string[] = [
  '..................................',
  '.................R................',
  '................RCR...............',
  '.................R................',
  '......V...................V.......',
  '.....VCV..................VV......',
  '.....VCV..................VRV.....',
  '.....VCCV..............V..VRV.....',
  '.....VCCCV............VRVVRRV.....',
  '....VVVCCCVVV.......VVRRVRRRV.....',
  '....VCCVCCCCCVV....VRRRRRRRVVV....',
  '....VCCCSCCCCCCV..VRRRRRRRRVRV....',
  '.....SCCCGCCCCCCVVRRRRRRRRRRRV....',
  '.....VCCCCCCCVCCCRRRVRRRRRRRRV....',
  '.R...VVVCCCCV.VCCRRV.VRRRRRRV...R.',
  'RCR..VCCGGCV...VCRV...VRRRRV...RCR',
  '.R....VCCCCV....VV....VRRRVV....R.',
  '.......VVVCCV..VRCV..VRRRRRV......',
  '.......VCCSCCV.VRRV.VRRRRRV.......',
  '........VCCGCCV.VV.VRRRRRV........',
  '.........VVCCCCV..VRRRRVV.........',
  '...........VVVCCVVRRVVV...........',
  '..............VCCRRV..............',
  '........R......VCRV......R........',
  '.......RCR......VV......RCR.......',
  '........R................R........',
  '..................................',
  '.................R................',
  '................RCR...............',
  '.................R................'
];

export const COIN_SPRITE_FRAMES: readonly (readonly string[])[] = [
  COIN_0_DEMON,
  COIN_1_DEMON_TURN,
  COIN_2_ANGEL,
  COIN_3_ANGEL_TURN
];

export const VOW_SEAL_FRAMES: readonly (readonly string[])[] = [
  VOW_SEAL_A,
  VOW_SEAL_B
];

export const ECLIPSE_ALL_GRIDS: readonly (readonly string[])[] = [
  ...ANGEL_SPRITE_FRAMES,
  ...DEMON_SPRITE_FRAMES,
  ECLIPSE_PORTRAIT_GRID,
  ...COIN_SPRITE_FRAMES,
  ANGEL_MARK_GRID,
  DEMON_MARK_GRID,
  ...VOW_SEAL_FRAMES
];

const normalizedCache = new Map<string, HTMLCanvasElement | null>();

function getBakedGrid(
  key: string,
  grid: readonly string[],
  flash = false
): HTMLCanvasElement | null {
  if (normalizedCache.has(key)) {
    return normalizedCache.get(key) ?? null;
  }
  if (typeof document === 'undefined') return null;

  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) {
    normalizedCache.set(key, null);
    return null;
  }
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const color = flash && ch !== 'V' ? DAWN_PALETTE.cream : ECLIPSE_CHAR_COLOR[ch];
      if (!color) continue;
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  }
  normalizedCache.set(key, canvas);
  return canvas;
}

function getBakedEclipseFrame(
  form: EclipseForm,
  frameIndex: number,
  flash: boolean
): HTMLCanvasElement | null {
  const frames = form === 'angel' ? ANGEL_SPRITE_FRAMES : DEMON_SPRITE_FRAMES;
  const idx = Math.abs(frameIndex) % frames.length;
  return getBakedGrid(`${form}:${idx}:${flash ? 1 : 0}`, frames[idx], flash);
}

function drawFormSprite(
  ctx: CanvasRenderingContext2D,
  form: EclipseForm,
  x: number,
  y: number,
  frameIndex: number,
  facingLeft: boolean,
  tilt: number,
  flash: boolean,
  alpha = 1
): void {
  const sprite = getBakedEclipseFrame(form, frameIndex, flash);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (facingLeft) {
    ctx.scale(-1, 1);
  }
  if (tilt !== 0) {
    ctx.rotate(tilt);
  }

  if (sprite) {
    const scale = 2;
    const dw = sprite.width * scale;
    const dh = sprite.height * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(-dw / 2), Math.round(23 - ECLIPSE_FEET_BOTTOM_ROW * scale), dw, dh);
  } else {
    ctx.fillStyle = form === 'angel' ? DAWN_PALETTE.cream : DAWN_PALETTE.sage;
    ctx.fillRect(-10, -22, 20, 40);
    ctx.fillStyle = form === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.slate;
    ctx.fillRect(-4, -14, 8, 8);
  }
  ctx.restore();
}

export interface EclipseUnionLayout {
  activeX: number;
  activeY: number;
  partnerX: number;
  partnerY: number;
  partnerAimAngle: number;
  activeFacingLeft: boolean;
  partnerFacingLeft: boolean;
}

/**
 * Fuente única de verdad para posicionar a ambas en Unión 180° y sus armas gemelas.
 */
export function computeEclipseUnionLayout(
  aimAngle: number,
  sx: number,
  sy: number
): EclipseUnionLayout {
  const dirX = Math.cos(aimAngle);
  const dirY = Math.sin(aimAngle);
  const halfSepX = 22;
  const halfSepY = 17;
  const verticalBias = Math.max(0, (Math.abs(dirY) - 0.65) / 0.35);
  const lateralSign = dirX >= 0 ? 1 : -1;
  const nudgeX = lateralSign * verticalBias * 11;
  const activeFacingLeft = dirX < 0;
  return {
    activeX: sx + dirX * halfSepX + nudgeX,
    activeY: sy + dirY * halfSepY,
    partnerX: sx - dirX * halfSepX - nudgeX,
    partnerY: sy - dirY * halfSepY,
    partnerAimAngle: aimAngle + Math.PI,
    activeFacingLeft,
    partnerFacingLeft: !activeFacingLeft
  };
}

function drawPixelCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spinPhase: number,
  winner: EclipseForm,
  landed: boolean,
  scale = 1
): void {
  const frameIndex = landed
    ? winner === 'demon'
      ? 0
      : 2
    : Math.floor(spinPhase * 12) % COIN_SPRITE_FRAMES.length;
  const sprite = getBakedGrid(`coin:${frameIndex}`, COIN_SPRITE_FRAMES[frameIndex]);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (sprite) {
    const dw = Math.max(4, Math.round(sprite.width * scale));
    const dh = Math.max(4, Math.round(sprite.height * scale));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(-dw / 2), Math.round(-dh / 2), dw, dh);
  } else {
    const widthFactor = landed ? 1 : Math.max(0.22, Math.abs(Math.cos(spinPhase * Math.PI * 5)));
    const faceForm: EclipseForm = landed
      ? winner
      : Math.sin(spinPhase * Math.PI * 5) >= 0
        ? 'demon'
        : 'angel';
    const rx = Math.max(2, Math.round(9 * widthFactor * scale));
    const ry = Math.max(2, Math.round(9 * scale));
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(-rx - 1, -ry - 1, rx * 2 + 2, ry * 2 + 2);
    ctx.fillStyle = faceForm === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  }
  ctx.restore();
}

function drawVowSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  elapsedSeconds: number,
  alpha = 1,
  scale = 1
): void {
  const pulseIdx = Math.floor(elapsedSeconds * 4.5) % VOW_SEAL_FRAMES.length;
  const sprite = getBakedGrid(`seal:${pulseIdx}`, VOW_SEAL_FRAMES[pulseIdx]);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (sprite) {
    const dw = Math.round(sprite.width * scale);
    const dh = Math.round(sprite.height * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(-dw / 2), Math.round(-dh / 2), dw, dh);
  } else {
    const hw = Math.round(6 * scale);
    const hh = Math.round(4 * scale);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(-Math.round(hw * 0.6), -Math.round(hh * 0.5), Math.round(hw * 0.6), hh);
  }
  ctx.restore();
}

function drawOverheadSwapCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  nextForm: EclipseForm,
  elapsedSeconds: number,
  urgent: boolean
): void {
  const coinIdx = nextForm === 'demon' ? 0 : 2;
  const sprite = getBakedGrid(`coin:${coinIdx}`, COIN_SPRITE_FRAMES[coinIdx]);
  const bob = Math.sin(elapsedSeconds * (urgent ? 8 : 4.5)) * 2.5;
  const cy = Math.round(y + bob);
  const scale = urgent ? 1.25 + Math.sin(elapsedSeconds * 7) * 0.08 : 1.05;
  const ringColor = urgent ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;

  ctx.save();
  ctx.translate(Math.round(x), cy);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = urgent ? 2.2 : 1.4;
  ctx.globalAlpha = urgent ? 0.85 : 0.55;
  ctx.beginPath();
  ctx.arc(0, 0, Math.round(14 * scale), 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = urgent ? 1 : 0.86;
  if (sprite) {
    const dw = Math.round(sprite.width * scale);
    const dh = Math.round(sprite.height * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(-dw / 2), Math.round(-dh / 2), dw, dh);
  } else {
    const r = Math.round(10 * scale);
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(-r - 1, -r - 1, r * 2 + 2, r * 2 + 2);
    ctx.fillStyle = nextForm === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

function drawSwapBeacon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  elapsedSeconds: number,
  urgent: boolean
): void {
  const bob = Math.sin(elapsedSeconds * (urgent ? 9 : 5)) * 3;
  const cy = Math.round(y + bob);
  ctx.save();
  ctx.fillStyle = DAWN_PALETTE.void;
  ctx.fillRect(Math.round(x) - 8, cy - 5, 16, 10);
  ctx.fillStyle = color;
  // Doble chevron pixel-art apuntando hacia abajo sobre el héroe (indica "¡Relevo / Dash!")
  ctx.fillRect(Math.round(x) - 6, cy - 3, 12, 2);
  ctx.fillRect(Math.round(x) - 4, cy - 1, 8, 2);
  ctx.fillRect(Math.round(x) - 2, cy + 1, 4, 2);
  if (urgent) {
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(Math.round(x) - 2, cy - 9, 4, 4);
  }
  ctx.restore();
}

/**
 * Renderiza a Aurel (Ángel velo-alado estilo Olivia) y Véspera (Demonio traje sastre estilo Zani):
 * - Ciclo fluido [0,1,2,1] usando la animación real de brazos/piernas/alas dibujada por el artista.
 * - Frame 3: pose cansada pidiendo relevo (>7.5s) + eco de la pareja sobre el hombro (>5.5s).
 */
export function drawEclipseHeroSprite(
  ctx: CanvasRenderingContext2D,
  p: Readonly<PlayerState>,
  sx: number,
  sy: number,
  walkBeat: number,
  isMoving: boolean,
  facingLeft: boolean,
  tilt: number,
  blink: boolean,
  elapsedSeconds: number
): void {
  const isTired =
    p.eclipseUnionTimer <= 0 &&
    p.eclipseStanceTime > BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS;
  const isWarningSwap =
    p.eclipseUnionTimer <= 0 &&
    p.eclipseStanceTime > BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS - 2.0;

  const walkFrame = ECLIPSE_WALK_SEQUENCE[Math.abs(walkBeat) % ECLIPSE_WALK_SEQUENCE.length];
  const tiredStep = Math.floor(Math.abs(p.walkPhase) / 2.6) % ECLIPSE_TIRED_SEQUENCE.length;
  const tiredFrame = ECLIPSE_TIRED_SEQUENCE[tiredStep];
  const frameIndex = isTired ? (isMoving ? tiredFrame : 4) : isMoving ? walkFrame : 1;
  const tiredDip = 0;
  const tiredTilt = 0;
  const partner: EclipseForm = p.eclipseForm === 'angel' ? 'demon' : 'angel';

  // Arco progresivo de Voto bajo los pies (0° -> 360° mientras se carga)
  if (p.eclipseUnionTimer <= 0 && !p.eclipseVowArmed && p.eclipseVow > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(87, 112, 93, 0.28)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sx, sy + 16, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = p.eclipseVow >= 70 ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(sx, sy + 16, 26, -Math.PI / 2, -Math.PI / 2 + (p.eclipseVow / 100) * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (p.eclipseUnionTimer <= 0 && p.eclipseVowArmed) {
    const wave = (elapsedSeconds * 1.4) % 1;
    const spin = elapsedSeconds * 3.8;
    ctx.save();
    // Onda expansiva periódica anunciando que el próximo Dash desata la Unión 180°
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = (1 - wave) * 0.55;
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 28 + wave * 34, 0, Math.PI * 2);
    ctx.stroke();

    // Doble anillo contrarrotante en suelo + 4 diamantes cardinales
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.78 + Math.sin(elapsedSeconds * 9) * 0.18;
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 36 + Math.sin(elapsedSeconds * 7) * 2.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 27, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const a = spin * (i % 2 === 0 ? 1 : -1) + (i * Math.PI) / 2;
      const r = i % 2 === 0 ? 36 : 27;
      ctx.fillStyle = i % 2 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
      ctx.fillRect(Math.round(sx + Math.cos(a) * r) - 3, Math.round(sy + 12 + Math.sin(a) * r) - 3, 6, 6);
    }
    ctx.restore();
    drawVowSeal(ctx, sx, sy - 74 + Math.sin(elapsedSeconds * 5.5) * 2.5, elapsedSeconds, 1, 1.45);
  } else if (isWarningSwap) {
    const wave = (elapsedSeconds * (isTired ? 1.8 : 0.9)) % 1;
    ctx.save();
    if (isTired) {
      // Onda de urgencia + anillo doble carmesí bajo los pies
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = (1 - wave) * 0.62;
      ctx.beginPath();
      ctx.arc(sx, sy + 15, 25 + wave * 28, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.65 + 0.25 * Math.sin(elapsedSeconds * 9);
      ctx.beginPath();
      ctx.arc(sx, sy + 15, 26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 4; i++) {
        const a = elapsedSeconds * 2.4 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(sx, sy + 15, 32, a, a + 0.55);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.36 + 0.2 * Math.sin(elapsedSeconds * 4.5);
      ctx.beginPath();
      ctx.arc(sx, sy + 15, 25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    drawSwapBeacon(
      ctx,
      sx,
      sy - 62,
      isTired ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream,
      elapsedSeconds,
      isTired
    );
    // Moneda de quien entra al relevo flotando sobre el personaje (despejada del arma)
    drawOverheadSwapCoin(ctx, sx, sy - 92, partner, elapsedSeconds, isTired);
  }

  if (p.eclipseIntroTimer > 0) {
    const introDur = BALANCE_LIMITS.ECLIPSE_INTRO_SECONDS;
    const spinEnd = BALANCE_LIMITS.ECLIPSE_INTRO_SPIN_END;
    const staticEnd = BALANCE_LIMITS.ECLIPSE_INTRO_STATIC_END;
    const shrinkEnd = BALANCE_LIMITS.ECLIPSE_INTRO_SHRINK_END;
    const t = introDur - p.eclipseIntroTimer;
    const winner = p.eclipseCoinStarter;
    const canvasW = typeof ctx.canvas?.width === 'number' && ctx.canvas.width > 0 ? ctx.canvas.width : 960;
    const canvasH = typeof ctx.canvas?.height === 'number' && ctx.canvas.height > 0 ? ctx.canvas.height : 600;
    const maxCoverScale = Math.min(14, Math.max(8, (Math.min(canvasW, canvasH) * 0.62) / 24));

    if (t < spinEnd) {
      // Fase 1: tiempo congelado + moneda gigante girando y tapando pantalla/personajes
      const u = t / spinEnd;
      const eased = 1 - Math.pow(1 - u, 2);
      const veilAlpha = Math.min(0.84, u * 3.5);
      const coinScale = 3.2 + Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.5) * (maxCoverScale - 3.2);

      ctx.save();
      ctx.fillStyle = `rgba(37, 33, 48, ${veilAlpha.toFixed(3)})`;
      ctx.fillRect(Math.round(sx - 2000), Math.round(sy - 2000), 4000, 4000);
      ctx.strokeStyle = DAWN_PALETTE.cream;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.3 + Math.sin(u * Math.PI) * 0.35;
      ctx.beginPath();
      ctx.arc(sx, sy, coinScale * 14.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.38;
      ctx.beginPath();
      ctx.arc(sx, sy, coinScale * 16.5, u * Math.PI * 2, u * Math.PI * 2 + Math.PI);
      ctx.stroke();
      ctx.restore();

      drawPixelCoin(ctx, sx, sy, eased * 1.15, winner, false, coinScale);
      return;
    }

    if (t < staticEnd) {
      // Fase 2: exactamente 1.0s con la moneda detenida, clara y estática en la cara ganadora
      ctx.save();
      ctx.fillStyle = 'rgba(37, 33, 48, 0.84)';
      ctx.fillRect(Math.round(sx - 2000), Math.round(sy - 2000), 4000, 4000);
      ctx.strokeStyle = winner === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, maxCoverScale * 14.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = winner === 'angel' ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(sx, sy, maxCoverScale * 16.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      drawPixelCoin(ctx, sx, sy, 1, winner, true, maxCoverScale);
      return;
    }

    if (t < shrinkEnd) {
      // Fase 3: la ganadora YA está parada en campo mientras la moneda se achica sobre ella (arma aún oculta para cero solapamiento)
      const u = (t - staticEnd) / (shrinkEnd - staticEnd);
      const veilAlpha = (1 - u) * 0.84;
      const shrinkScale = maxCoverScale * (1 - u) + 0.55 * u;
      const coinY = sy + u * 16;

      drawFormSprite(ctx, winner, sx, sy, frameIndex, facingLeft, tilt, blink, 1);

      ctx.save();
      ctx.fillStyle = `rgba(37, 33, 48, ${(veilAlpha * 0.72).toFixed(3)})`;
      ctx.fillRect(Math.round(sx - 2000), Math.round(sy - 2000), 4000, 4000);
      ctx.restore();

      drawPixelCoin(ctx, sx, coinY, 1, winner, true, Math.max(0.55, shrinkScale));
      return;
    }

    // Fase 4: impacto final de doble onda + sello fugaz con la ganadora y su arma listas para pelear
    const ripple = (t - shrinkEnd) / Math.max(0.01, introDur - shrinkEnd);
    ctx.save();
    ctx.strokeStyle = winner === 'angel' ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = (1 - ripple) * 0.78;
    ctx.beginPath();
    ctx.arc(sx, sy + 6, 18 + ripple * 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = winner === 'angel' ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
    ctx.lineWidth = 1.8;
    ctx.globalAlpha = (1 - ripple) * 0.65;
    ctx.beginPath();
    ctx.arc(sx, sy + 6, 10 + ripple * 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawFormSprite(ctx, winner, sx, sy, frameIndex, facingLeft, tilt, blink, 1);
    drawVowSeal(ctx, sx, sy - 68 - ripple * 12, elapsedSeconds, (1 - ripple) * 0.95, 1.3);
    return;
  }

  if (p.eclipseUnionTimer > 0) {
    const layout = computeEclipseUnionLayout(p.aimAngle, sx, sy);
    const fx = layout.activeX;
    const fy = layout.activeY;
    const bx = layout.partnerX;
    const by = layout.partnerY;
    const unionFrame = isMoving ? walkFrame : 1;
    const ratio = Math.max(0, Math.min(1, p.eclipseUnionTimer / BALANCE_LIMITS.ECLIPSE_UNION_DURATION));
    const spin = elapsedSeconds * 2.8;

    ctx.save();
    // Sombras individuales bajo cada una en Unión
    ctx.fillStyle = 'rgba(37, 33, 48, 0.65)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 20, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(bx, by + 20, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Círculo santuario bipolar (mitad crema / mitad carmesí) + arco de duración restante
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 50, spin, spin + Math.PI * 0.85);
    ctx.stroke();
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 50, spin + Math.PI, spin + Math.PI * 1.85);
    ctx.stroke();

    // Cuenta regresiva circular clara en el piso
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2.8;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.arc(sx, sy + 12, 42, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
    ctx.stroke();

    // Puente de energía entre las espaldas + chispa central
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 8);
    ctx.lineTo(bx, by - 8);
    ctx.stroke();
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 8);
    ctx.lineTo(bx, by - 8);
    ctx.stroke();
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(Math.round(sx) - 3, Math.round(sy) - 11, 6, 6);
    ctx.restore();

    const drawPartner = () =>
      drawFormSprite(ctx, partner, bx, by, unionFrame, layout.partnerFacingLeft, 0, false, 0.98);
    const drawActive = () =>
      drawFormSprite(ctx, p.eclipseForm, fx, fy, unionFrame, layout.activeFacingLeft, tilt, blink, 1);

    // Orden 2.5D por profundidad Y: quien queda arriba en pantalla se dibuja detrás
    if (fy < by - 2) {
      drawActive();
      drawPartner();
    } else {
      drawPartner();
      drawActive();
    }
    drawVowSeal(ctx, sx, Math.min(fy, by) - 70 + Math.sin(elapsedSeconds * 6) * 2.5, elapsedSeconds, 1, 1.45);
    return;
  }

  if (isWarningSwap || p.isReloading) {
    const backX = -Math.cos(p.aimAngle) * 28;
    const backY = -Math.sin(p.aimAngle) * 14;
    const echoAlpha = isTired
      ? 0.45 + 0.18 * Math.sin(elapsedSeconds * 6.5)
      : p.isReloading
        ? 0.34
        : 0.28;
    ctx.save();
    ctx.strokeStyle = isTired ? DAWN_PALETTE.crimson : DAWN_PALETTE.cream;
    ctx.lineWidth = isTired ? 2 : 1.3;
    ctx.globalAlpha = isTired ? 0.65 : 0.38;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4);
    ctx.lineTo(sx + backX, sy + backY - 8);
    ctx.stroke();
    ctx.restore();
    drawFormSprite(ctx, partner, sx + backX, sy + backY - 5, 1, !facingLeft, 0, false, echoAlpha);
  }

  drawFormSprite(ctx, p.eclipseForm, sx, sy + tiredDip, frameIndex, facingLeft, tilt + tiredTilt, blink, 1);
}

/**
 * Emblemas pixel-art visibles sobre enemigos + aura en suelo para Juicio de Aurel y Ceniza de Véspera.
 */
export function drawEclipseEnemyMarks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angelTimer: number,
  demonTimer: number,
  elapsedSeconds = 0
): void {
  if (angelTimer <= 0 && demonTimer <= 0) return;
  const both = angelTimer > 0 && demonTimer > 0;
  const bob = Math.sin(elapsedSeconds * 5.2 + x * 0.05) * 1.5;
  const baseTopY = Math.round(y - radius - 22 + bob);
  const markScale = 1.4;
  const angelSprite = getBakedGrid('mark:angel', ANGEL_MARK_GRID);
  const demonSprite = getBakedGrid('mark:demon', DEMON_MARK_GRID);

  ctx.save();
  // Aura en suelo bajo el enemigo para distinguir marcas en plena horda
  ctx.lineWidth = both ? 2.2 : 1.6;
  ctx.globalAlpha = 0.65;
  if (angelTimer > 0) {
    ctx.strokeStyle = DAWN_PALETTE.crimson;
    ctx.beginPath();
    ctx.arc(x, y + radius * 0.25, radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (demonTimer > 0) {
    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.beginPath();
    ctx.arc(x, y + radius * 0.25, radius + (both ? 8 : 4), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  if (angelTimer > 0) {
    const ax = Math.round(both ? x - 17 : x);
    if (angelSprite) {
      const dw = Math.round(angelSprite.width * markScale);
      const dh = Math.round(angelSprite.height * markScale);
      ctx.drawImage(angelSprite, Math.round(ax - dw / 2), baseTopY - Math.round(dh / 2), dw, dh);
    } else {
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(ax - 7, baseTopY - 2, 14, 6);
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(ax - 6, baseTopY - 1, 12, 4);
    }
  }
  if (demonTimer > 0) {
    const dx = Math.round(both ? x + 17 : x);
    if (demonSprite) {
      const dw = Math.round(demonSprite.width * markScale);
      const dh = Math.round(demonSprite.height * markScale);
      ctx.drawImage(demonSprite, Math.round(dx - dw / 2), baseTopY - Math.round(dh / 2), dw, dh);
    } else {
      const dy = angelTimer > 0 ? baseTopY - 6 : baseTopY;
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(dx - 6, dy - 2, 12, 6);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(dx - 5, dy - 1, 10, 4);
    }
  }
  ctx.restore();
}
