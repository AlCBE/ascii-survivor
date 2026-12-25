import { describe, expect, it } from 'vitest';
import {
  GamepadButtonLike,
  GamepadController,
  GamepadLike
} from './gamepad-controller';

function createButtons(pressedIndices: number[] = [], values: Record<number, number> = {}): GamepadButtonLike[] {
  return Array.from({ length: 16 }, (_, idx) => {
    const val = values[idx] ?? (pressedIndices.includes(idx) ? 1 : 0);
    return { pressed: pressedIndices.includes(idx), value: val };
  });
}

function createPad(overrides: Partial<GamepadLike> = {}): GamepadLike {
  return {
    connected: true,
    index: 0,
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)',
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: createButtons(),
    ...overrides
  };
}

describe('GamepadController', () => {
  it('poll_SinMandosConectados_RetornaSnapshotVacio', () => {
    // Arrange
    const controller = new GamepadController();

    // Act
    const snapNull = controller.poll(null);
    const snapEmpty = controller.poll([null, createPad({ connected: false })]);

    // Assert
    expect(snapNull.connected).toBe(false);
    expect(snapNull.hasActivity).toBe(false);
    expect(snapEmpty.connected).toBe(false);
    expect(snapEmpty.label).toBeNull();
  });

  it('poll_StickIzquierdoConDeadzoneYDiagonal_NormalizaMovimiento', () => {
    // Arrange
    const controller = new GamepadController();

    // Act
    const idleSnap = controller.poll([createPad({ axes: [0.1, -0.05, 0, 0] })]);
    const diagSnap = controller.poll([createPad({ axes: [1, 1, 0, 0] })]);

    // Assert
    expect(idleSnap.moveX).toBe(0);
    expect(idleSnap.moveY).toBe(0);
    expect(idleSnap.hasActivity).toBe(false);
    expect(diagSnap.hasActivity).toBe(true);
    expect(Math.hypot(diagSnap.moveX, diagSnap.moveY)).toBeCloseTo(1, 5);
    expect(diagSnap.moveX).toBeCloseTo(diagSnap.moveY, 5);
    expect(diagSnap.label).toBe('Xbox Wireless Controller');
  });

  it('poll_DpadCuandoStickIzquierdoQuieto_MueveYNormalizaDiagonales', () => {
    // Arrange
    const controller = new GamepadController();

    // Act
    const snap = controller.poll([createPad({ buttons: createButtons([12, 15]) })]); // Up + Right

    // Assert
    expect(snap.moveX).toBeCloseTo(Math.SQRT1_2, 5);
    expect(snap.moveY).toBeCloseTo(-Math.SQRT1_2, 5);
    expect(snap.navUpPressed).toBe(true);
    expect(snap.navRightPressed).toBe(true);
  });

  it('poll_StickDerechoYTriggerRT_ControlanApuntadoYDisparo', () => {
    // Arrange
    const controller = new GamepadController();

    // Act
    const aimOnly = controller.poll([createPad({ axes: [0, 0, 0.3, 0] })]);
    const aimAndFire = controller.poll([createPad({ axes: [0, 0, 0, 0.8] })]);
    const rtOnly = controller.poll([createPad({ buttons: createButtons([], { 7: 0.75 }) })]);

    // Assert
    expect(aimOnly.aimActive).toBe(true);
    expect(aimOnly.aimAngle).toBeCloseTo(0, 5);
    expect(aimOnly.aimFiring).toBe(false);

    expect(aimAndFire.aimActive).toBe(true);
    expect(aimAndFire.aimAngle).toBeCloseTo(Math.PI / 2, 5);
    expect(aimAndFire.aimFiring).toBe(true);

    expect(rtOnly.aimActive).toBe(false);
    expect(rtOnly.fireTriggerHeld).toBe(true);
    expect(rtOnly.aimFiring).toBe(true);
  });

  it('poll_BotonesPorFlanco_DisparanUnaSolaVezMientrasSeMantienenPresionados', () => {
    // Arrange
    const controller = new GamepadController();

    // Act
    const first = controller.poll([createPad({ buttons: createButtons([0, 2, 3, 9, 8]) })]);
    const held = controller.poll([createPad({ buttons: createButtons([0, 2, 3, 9, 8]) })]);
    const released = controller.poll([createPad({ buttons: createButtons([]) })]);
    const pressedAgain = controller.poll([createPad({ buttons: createButtons([0, 4, 5]) })]);

    // Assert
    expect(first.dashPressed).toBe(true);
    expect(first.confirmPressed).toBe(true);
    expect(first.reloadPressed).toBe(true);
    expect(first.rerollPressed).toBe(true);
    expect(first.pausePressed).toBe(true);
    expect(first.toggleAutoFirePressed).toBe(true);

    expect(held.dashPressed).toBe(false);
    expect(held.confirmPressed).toBe(false);
    expect(held.reloadPressed).toBe(false);
    expect(held.rerollPressed).toBe(false);
    expect(held.pausePressed).toBe(false);
    expect(held.toggleAutoFirePressed).toBe(false);

    expect(released.dashPressed).toBe(false);

    expect(pressedAgain.dashPressed).toBe(true);
    expect(pressedAgain.reloadPressed).toBe(true);
  });

  it('poll_CambioDeMandoConBotonPresionado_SincronizaSinDispararEventosFantasma', () => {
    // Arrange
    const controller = new GamepadController();
    controller.poll([createPad({ index: 0 })]);

    // Act: se conecta el mando 1 con A/Start/X ya apretados
    const switched = controller.poll([
      createPad({ index: 1, id: 'DualSense Wireless Controller', buttons: createButtons([0, 2, 9]) })
    ]);
    const afterReleaseAndPress = controller.poll([
      createPad({ index: 1, id: 'DualSense Wireless Controller', buttons: createButtons([]) })
    ]);
    const freshPress = controller.poll([
      createPad({ index: 1, id: 'DualSense Wireless Controller', buttons: createButtons([0]) })
    ]);

    // Assert
    expect(switched.connected).toBe(true);
    expect(switched.dashPressed).toBe(false);
    expect(switched.reloadPressed).toBe(false);
    expect(switched.pausePressed).toBe(false);
    expect(afterReleaseAndPress.dashPressed).toBe(false);
    expect(freshPress.dashPressed).toBe(true);
  });

  it('setConfig_ConBotonesPersonalizadosYStickAutoFireApagado_RespetaMapeo', () => {
    // Arrange
    const controller = new GamepadController();
    controller.setConfig({
      stickAutoFire: false,
      bindings: {
        fire: 6, // LT
        dash: 5, // RB
        dashAlt: 4, // LB
        reload: 0, // A
        reloadAlt: 2, // X
        autoFire: 8,
        pause: 9,
        reroll: 3,
        confirm: 0,
        back: 1
      }
    });

    // Act: stick derecho inclinado no dispara con stickAutoFire=false; RB dispara dash; A recarga; LT dispara
    const stickOnly = controller.poll([createPad({ axes: [0, 0, 0.9, 0] })]);
    const customActions = controller.poll([createPad({ buttons: createButtons([0, 5, 6]) })]);

    // Assert
    expect(stickOnly.aimActive).toBe(true);
    expect(stickOnly.aimFiring).toBe(false);
    expect(customActions.dashPressed).toBe(true);
    expect(customActions.reloadPressed).toBe(true);
    expect(customActions.fireTriggerHeld).toBe(true);
    expect(customActions.aimFiring).toBe(true);
  });
});
