import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_LANDSCAPE_LAYOUT,
  resolveCustomStorageWrite,
  resolveEffectiveLayout
} from '../../features/game/models/touch-config.models';
import { TouchSettingsService } from './touch-settings.service';

describe('TouchSettingsService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [TouchSettingsService]
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('constructor_SinDatosPrevios_InicializaFlotanteSinInvertir', () => {
    // Arrange & Act
    const service = TestBed.inject(TouchSettingsService);

    // Assert
    expect(service.settings().mode).toBe('floating');
    expect(service.settings().swapped).toBe(false);
    expect(service.settings().layouts.landscape.moveStick).toEqual(DEFAULT_LANDSCAPE_LAYOUT.moveStick);
  });

  it('setModeYToggleSwapped_AlModificar_PersisteEnLocalStorage', () => {
    // Arrange
    const service = TestBed.inject(TouchSettingsService);

    // Act
    service.setMode('fixed');
    service.toggleSwapped();

    // Assert: una nueva instancia recupera el estado guardado
    const reloaded = new TouchSettingsService();
    expect(reloaded.settings().mode).toBe('fixed');
    expect(reloaded.settings().swapped).toBe(true);
  });

  it('updateCustomPosition_CoordenadasFueraDeRango_AplicaClampYActivaModoCustom', () => {
    // Arrange
    const service = TestBed.inject(TouchSettingsService);

    // Act
    service.updateCustomPosition('portrait', 'moveStick', { x: -0.5, y: 0.02 });
    service.updateCustomPosition('portrait', 'reloadBtn', { x: 1.4, y: 0.99 });

    // Assert
    expect(service.settings().mode).toBe('custom');
    expect(service.settings().layouts.portrait.moveStick).toEqual({ x: 0.08, y: 0.22 });
    expect(service.settings().layouts.portrait.reloadBtn).toEqual({ x: 0.92, y: 0.9 });

    service.resetLayoutForOrientation('portrait');
    expect(service.settings().layouts.portrait.moveStick.x).toBeCloseTo(0.22);

    service.resetAll();
    expect(service.settings().mode).toBe('floating');
  });

  it('constructor_JsonCorruptoEnStorage_RecuperaValoresPorDefectoSinFallar', () => {
    // Arrange
    localStorage.setItem('ascii_survivor_touch_controls_v1', '{invalid-json');

    // Act
    const service = new TouchSettingsService();

    // Assert
    expect(service.settings().mode).toBe('floating');
    expect(service.settings().swapped).toBe(false);
  });

  it('resolveEffectiveLayoutYStorageWrite_ConLadosInvertidos_IntercambiaMoverYApuntar', () => {
    // Arrange
    const service = TestBed.inject(TouchSettingsService);
    service.setMode('fixed');
    service.setSwapped(true);

    // Act
    const layout = resolveEffectiveLayout(service.settings(), 'landscape');
    const mappedMove = resolveCustomStorageWrite('moveStick', { x: 0.8, y: 0.7 }, true);
    const mappedAim = resolveCustomStorageWrite('aimStick', { x: 0.2, y: 0.7 }, true);
    const mappedReload = resolveCustomStorageWrite('reloadBtn', { x: 0.2, y: 0.5 }, true);

    // Assert
    expect(layout.moveStick.x).toBeGreaterThan(0.5);
    expect(layout.aimStick.x).toBeLessThan(0.5);
    expect(mappedMove.target).toBe('aimStick');
    expect(mappedAim.target).toBe('moveStick');
    expect(mappedReload.point.x).toBeCloseTo(0.8);
  });
});
