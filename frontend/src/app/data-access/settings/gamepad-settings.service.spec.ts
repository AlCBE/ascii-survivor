import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatGamepadButtonName } from '../../features/game/models/gamepad-config.models';
import { GamepadSettingsService } from './gamepad-settings.service';

const STORAGE_KEY = 'ascii_survivor_gamepad_controls_v1';

describe('GamepadSettingsService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('settings_SinDatosPrevios_CargaMapeoEstandarYAutoFuegoActivo', () => {
    // Arrange & Act
    const service = TestBed.inject(GamepadSettingsService);
    const settings = service.settings();

    // Assert
    expect(settings.stickAutoFire).toBe(true);
    expect(settings.bindings.fire).toBe(7);
    expect(settings.bindings.dash).toBe(0);
    expect(settings.bindings.confirm).toBe(0);
    expect(settings.bindings.reload).toBe(2);
    expect(formatGamepadButtonName(settings.bindings.dash)).toBe('A / CRUZ');
    expect(formatGamepadButtonName(25)).toBe('BTN 25');
  });

  it('setBinding_ConflictoEnMismoContexto_IntercambiaBotonesYPersiste', () => {
    // Arrange
    const service = TestBed.inject(GamepadSettingsService);

    // Act: asignar boton 2 (X/CUAD, actual reload) a dash (combate)
    service.setBinding('dash', 2);

    // Assert: dash <-> reload intercambiados; confirm (menu) sigue en 0
    const next = service.settings();
    expect(next.bindings.dash).toBe(2);
    expect(next.bindings.reload).toBe(0);
    expect(next.bindings.confirm).toBe(0);

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    expect(saved.bindings.dash).toBe(2);
    expect(saved.bindings.reload).toBe(0);
  });

  it('toggleStickAutoFireYResetAll_AlternanYRestauranValoresPorDefecto', () => {
    // Arrange
    const service = TestBed.inject(GamepadSettingsService);
    service.setBinding('dash', 6);

    // Act 1
    service.toggleStickAutoFire();

    // Assert 1
    expect(service.settings().stickAutoFire).toBe(false);

    // Act 2
    service.resetAll();

    // Assert 2
    expect(service.settings().stickAutoFire).toBe(true);
    expect(service.settings().bindings.dash).toBe(0);
  });

  it('loadFromStorage_ConJsonCorruptoYValoresInvalidos_UsaFallbackSeguro', () => {
    // Arrange
    localStorage.setItem(STORAGE_KEY, '{invalido');
    const service = TestBed.inject(GamepadSettingsService);

    // Assert
    expect(service.settings().bindings.pause).toBe(9);
    expect(service.settings().stickAutoFire).toBe(true);
  });
});
