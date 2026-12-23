import { TestBed } from '@angular/core/testing';
import {
  HomeMapBackdropComponent,
  computeMenuCameraPosition
} from './home-map-backdrop.component';

describe('HomeMapBackdropComponent', () => {
  it('computeMenuCameraPosition_TiempoAvanza_DesplazaCamaraSuavementeSinSaltos', () => {
    // Arrange
    const width = 1280;
    const height = 720;

    // Act
    const start = computeMenuCameraPosition(0, width, height);
    const step = computeMenuCameraPosition(1, width, height);
    const later = computeMenuCameraPosition(12, width, height);
    const distPerSec = Math.hypot(
      step.worldCenterX - start.worldCenterX,
      step.worldCenterY - start.worldCenterY
    );

    // Assert: caminata lenta (~10-40 px/s) y desplazamiento real continuo
    expect(distPerSec).toBeGreaterThan(10);
    expect(distPerSec).toBeLessThan(40);
    expect(Math.hypot(later.camX - start.camX, later.camY - start.camY)).toBeGreaterThan(100);
    expect(start.camX).toBeCloseTo(start.worldCenterX - width * 0.5, 4);
    expect(start.camY).toBeCloseTo(start.worldCenterY - height * 0.5, 4);
  });

  it('ngAfterViewInit_EntornoSinCanvas_CreaComponenteSinErrores', () => {
    // Arrange
    TestBed.configureTestingModule({
      imports: [HomeMapBackdropComponent]
    });

    // Act
    const fixture = TestBed.createComponent(HomeMapBackdropComponent);
    fixture.detectChanges();

    // Assert
    const canvas = (fixture.nativeElement as HTMLElement).querySelector('canvas');
    expect(canvas).not.toBeNull();
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
  });

  it('ngAfterViewInit_ConContexto2D_RenderizaMapaYLuzYDestruyeRaf', () => {
    // Arrange
    const fillRect = vi.fn();
    const mockGradient = { addColorStop: vi.fn() };
    const mockCtx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      imageSmoothingEnabled: false,
      fillRect,
      drawImage: vi.fn(),
      createRadialGradient: vi.fn(() => mockGradient),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn()
    } as unknown as CanvasRenderingContext2D;

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(mockCtx);
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
    const cancelSpy = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      imports: [HomeMapBackdropComponent]
    });

    try {
      // Act
      const fixture = TestBed.createComponent(HomeMapBackdropComponent);
      fixture.detectChanges();
      const tick = rafSpy.mock.calls[rafSpy.mock.calls.length - 1]?.[0];
      expect(tick).toBeDefined();
      tick!(1000);
      tick!(2500);
      window.dispatchEvent(new Event('resize'));
      fixture.destroy();

      // Assert
      expect(fillRect.mock.calls.length).toBeGreaterThan(20);
      expect(mockCtx.createRadialGradient).toHaveBeenCalledTimes(3);
      expect(mockGradient.addColorStop).toHaveBeenCalledTimes(12);
      expect(rafSpy).toHaveBeenCalled();
      expect(cancelSpy).toHaveBeenCalledWith(7);
    } finally {
      getContextSpy.mockRestore();
      rafSpy.mockRestore();
      cancelSpy.mockRestore();
    }
  });
});
