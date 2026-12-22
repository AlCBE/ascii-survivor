import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  ALL_BRANCH_IDS,
  ALL_UPGRADE_IDS,
  SYNERGY_CATALOG
} from '../../../features/game/engine/catalog';
import {
  DawnUpgradeIconComponent,
  resolveBranchIconId
} from './dawn-upgrade-icon.component';
import {
  DAWN_UPGRADE_ICON_ATLAS,
  DAWN_UPGRADE_ICON_COLS,
  DAWN_UPGRADE_ICON_ROWS,
  DAWN_UPGRADE_ICON_TILE_PX
} from './upgrade-icon-atlas';

describe('DawnUpgradeIconComponent', () => {
  it('AtlasDeIconos_CubreTodasLasRamasMejorasYSinergiasSinColisiones', () => {
    // Arrange
    const expectedIds = [
      ...ALL_BRANCH_IDS.map((b) => resolveBranchIconId(b)),
      ...ALL_UPGRADE_IDS,
      ...SYNERGY_CATALOG.map((s) => s.id)
    ];

    // Act
    const seenCoords = new Set<string>();
    let atlasBackedCount = 0;
    for (const id of expectedIds) {
      const cell = DAWN_UPGRADE_ICON_ATLAS[id as keyof typeof DAWN_UPGRADE_ICON_ATLAS];
      if (!cell) continue;
      atlasBackedCount += 1;
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(DAWN_UPGRADE_ICON_COLS);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(DAWN_UPGRADE_ICON_ROWS);
      seenCoords.add(`${cell.col},${cell.row}`);
    }

    // Assert: 83 IDs (13 ramas + 52 mejoras + 18 sinergias); los 62 del atlas PNG no tienen colisiones
    expect(expectedIds.length).toBe(83);
    expect(atlasBackedCount).toBe(62);
    expect(seenCoords.size).toBe(62);
  });

  it('render_ConEscalaEntera1y2_CalculaPosicionExactaSinMixelsYAplicarTonoYAria', () => {
    // Arrange
    TestBed.configureTestingModule({ imports: [DawnUpgradeIconComponent] });
    const fixture = TestBed.createComponent(DawnUpgradeIconComponent);
    fixture.componentRef.setInput('iconId', 'overload');
    fixture.componentRef.setInput('scale', 2);
    fixture.componentRef.setInput('tone', 'crimson');
    fixture.componentRef.setInput('ariaLabel', 'Sobrecarga');

    // Act
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const sprite = host.querySelector('.dawn-upgrade-sprite') as HTMLElement;
    const cell = DAWN_UPGRADE_ICON_ATLAS.overload;
    const expectedTile = DAWN_UPGRADE_ICON_TILE_PX * 2;

    // Assert
    expect(host.classList.contains('dawn-upgrade-icon--framed')).toBe(true);
    expect(host.classList.contains('dawn-upgrade-icon--crimson')).toBe(true);
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('Sobrecarga');
    expect(sprite.style.width).toBe(`${expectedTile}px`);
    expect(sprite.style.height).toBe(`${expectedTile}px`);
    expect(sprite.style.backgroundPosition).toBe(
      `${-cell.col * expectedTile}px ${-cell.row * expectedTile}px`
    );
  });
});
