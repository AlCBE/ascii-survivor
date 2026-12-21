import { TestBed } from '@angular/core/testing';
import { DawnIconComponent, DawnIconName } from './dawn-icon.component';

describe('DawnIconComponent', () => {
  it('render_ConIconoYTonoDePaleta_RenderizaSvgPixelArtConClaseDeColor', () => {
    // Arrange
    TestBed.configureTestingModule({ imports: [DawnIconComponent] });
    const fixture = TestBed.createComponent(DawnIconComponent);
    fixture.componentRef.setInput('name', 'skull' satisfies DawnIconName);
    fixture.componentRef.setInput('tone', 'crimson');
    fixture.componentRef.setInput('size', 18);
    fixture.componentRef.setInput('ariaLabel', 'Bajas');

    // Act
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const svg = host.querySelector('svg');

    // Assert
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('shape-rendering')).toBe('crispEdges');
    expect(host.classList.contains('dawn-icon--crimson')).toBe(true);
    expect(host.style.width).toBe('18px');
    expect(host.getAttribute('role')).toBe('img');
    expect(host.getAttribute('aria-label')).toBe('Bajas');
  });

  it('render_TodosLosIconosDelCatalogo_GeneranGeometriaSvgValida', () => {
    // Arrange
    TestBed.configureTestingModule({ imports: [DawnIconComponent] });
    const allIcons: DawnIconName[] = [
      'heart',
      'heart_empty',
      'shield',
      'skull',
      'soul',
      'tactical',
      'star',
      'book',
      'gear',
      'scroll',
      'play',
      'pause',
      'refresh',
      'arrow_up',
      'arrow_down',
      'chevron_right',
      'check',
      'swap',
      'move',
      'portrait',
      'landscape',
      'sound_on',
      'sound_off',
      'close'
    ];

    // Act & Assert
    for (const iconName of allIcons) {
      const fixture = TestBed.createComponent(DawnIconComponent);
      fixture.componentRef.setInput('name', iconName);
      fixture.detectChanges();
      const svg = (fixture.nativeElement as HTMLElement).querySelector('svg');
      expect(svg?.querySelectorAll('path, rect').length).toBeGreaterThan(0);
      fixture.destroy();
    }
  });
});
