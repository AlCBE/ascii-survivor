import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GamepadSettingsService } from '../../../data-access/settings/gamepad-settings.service';
import { GamepadLike } from '../../../data-access/settings/gamepad-config.models';
import { GamepadMappingPanelComponent } from './gamepad-mapping-panel.component';

function makePad(pressed: number[] = []): GamepadLike {
  return {
    connected: true,
    index: 0,
    id: 'Xbox Wireless Controller (STANDARD)',
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, (_, idx) => ({
      pressed: pressed.includes(idx),
      value: pressed.includes(idx) ? 1 : 0
    }))
  };
}

describe('GamepadMappingPanelComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [GamepadMappingPanelComponent]
    }).compileComponents();
  });

  it('render_MuestraTodasLasAccionesSticksYPermiteRemapearYRestablecer', () => {
    // Arrange
    const fixture = TestBed.createComponent(GamepadMappingPanelComponent);
    const component = fixture.componentInstance;
    const service = TestBed.inject(GamepadSettingsService);
    const captureEvents: boolean[] = [];
    component.capturingChange.subscribe((v) => captureEvents.push(v));
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;

    // Assert 1: muestra sticks fijos y todas las acciones configurables
    expect(host.textContent).toContain('STICK IZQ / DPAD');
    expect(host.textContent).toContain('DASH / RELEVO');
    expect(host.textContent).toContain('RECARGAR');
    expect(host.querySelectorAll('.gp-row').length).toBe(10);

    // Act 1: iniciar captura de DASH, simular boton presionado al soltar -> asignar RB (5)
    component.startCapture('dash');
    fixture.detectChanges();
    expect(host.textContent).toContain('ESPERANDO...');
    component.pollCaptureForTesting([makePad([5])]);
    fixture.detectChanges();

    // Assert 2: persiste el nuevo binding y apaga modo captura
    expect(service.settings().bindings.dash).toBe(5);
    expect(service.settings().bindings.reloadAlt).toBe(0);
    expect(captureEvents).toEqual([true, false]);
    expect(host.textContent).toContain('Asignado: RB / R1');

    // Act 2: Escape cancela una captura activa y toggle cambia auto-fuego
    component.startCapture('reload');
    fixture.detectChanges();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(component.listeningAction()).toBeNull();

    component.toggleStickAutoFire();
    fixture.detectChanges();
    expect(service.settings().stickAutoFire).toBe(false);
    expect(host.textContent).toContain('SOLO DISPARADOR');

    // Act 3: restablecer defaults
    component.resetDefaults();
    fixture.detectChanges();
    expect(service.settings().bindings.dash).toBe(0);
    expect(service.settings().stickAutoFire).toBe(true);
    vi.restoreAllMocks();
  });

  it('domClicks_RemapeoCancelacionToggleYReset_DisparanTodosLosHandlersDelTemplate', () => {
    // Arrange
    const pads: (Gamepad | null)[] = [makePad([5]) as unknown as Gamepad];
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => pads
    });
    const fixture = TestBed.createComponent(GamepadMappingPanelComponent);
    const component = fixture.componentInstance;
    const service = TestBed.inject(GamepadSettingsService);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;

    // Act 1: click en botón de bind de DASH -> detecta botón ya presionado y espera liberación
    const bindBtn = host.querySelector<HTMLButtonElement>('.gp-bind-btn');
    bindBtn?.click();
    fixture.detectChanges();
    expect(component.listeningAction()).not.toBeNull();
    component.pollCaptureForTesting([makePad([])]);
    component.pollCaptureForTesting([makePad([6])]);
    fixture.detectChanges();

    // Act 2: abrir captura otra vez y cancelar via botón CANCELAR del banner
    host.querySelector<HTMLButtonElement>('.gp-bind-btn')?.click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('.gp-cancel-btn')?.click();
    fixture.detectChanges();

    // Act 3: toggle auto-fuego y restablecer desde botones del template
    host.querySelector<HTMLButtonElement>('.gp-toggle-btn')?.click();
    fixture.detectChanges();
    expect(service.settings().stickAutoFire).toBe(false);

    host.querySelector<HTMLButtonElement>('.gp-reset-btn')?.click();
    fixture.detectChanges();

    // Assert: todo restablecido y listeners de conexión/desconexión no fallan
    expect(service.settings().stickAutoFire).toBe(true);
    expect(component.listeningAction()).toBeNull();
    window.dispatchEvent(new Event('gamepadconnected'));
    window.dispatchEvent(new Event('gamepaddisconnected'));
    delete (navigator as { getGamepads?: unknown }).getGamepads;
  });
});
