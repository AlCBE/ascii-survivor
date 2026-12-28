import { describe, expect, it } from 'vitest';
import {
  ECLIPSE_PORTRAIT_GRID,
  ISHAMEL_SPRITE_0,
  MAGE_PORTRAIT_GRID,
  getHeroPortraitDataUrl
} from './hero-portraits';

const VALID_SYMBOLS = new Set(['.', 'V', 'S', 'G', 'C', 'R']);

describe('hero-portraits', () => {
  it('portraitGrids_TresHeroes_UsanUnicamentePaletaDeCincoColoresYFilasUniformes', () => {
    // Arrange
    const grids = [ISHAMEL_SPRITE_0, MAGE_PORTRAIT_GRID, ECLIPSE_PORTRAIT_GRID];

    // Act & Assert
    for (const grid of grids) {
      expect(grid.length).toBeGreaterThan(0);
      const width = grid[0].length;
      for (const row of grid) {
        expect(row.length).toBe(width);
        for (const ch of row) {
          expect(VALID_SYMBOLS.has(ch)).toBe(true);
        }
      }
    }
  });

  it('getHeroPortraitDataUrl_TodosLosHeroes_NoLanzaErroresYReutilizaCache', () => {
    // Arrange & Act
    const mageFirst = getHeroPortraitDataUrl('mage');
    const mageSecond = getHeroPortraitDataUrl('mage');
    const ishamel = getHeroPortraitDataUrl('ishamel');
    const eclipse = getHeroPortraitDataUrl('eclipse');

    // Assert
    expect(mageSecond).toBe(mageFirst);
    expect(ishamel === null || ishamel.startsWith('data:image/png')).toBe(true);
    expect(eclipse === null || eclipse.startsWith('data:image/png')).toBe(true);
  });
});
