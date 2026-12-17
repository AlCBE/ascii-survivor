import { GameMother } from '../game.mother';
import { TouchController } from './touch-controls';

describe('TouchController', () => {
  it('onTouchStartYMove_ModoFlotanteMitadIzquierda_CalculaVectorAnalogico', () => {
    // Arrange
    const ctrl = new TouchController();
    ctrl.configure(GameMother.crearTouchSettings({ mode: 'floating', swapped: false }), 'landscape', 800, 400);

    // Act
    ctrl.onTouchStart(1, 150, 300);
    ctrl.onTouchMove(1, 260, 300);
    const vec = ctrl.getMoveVector();
    const overlay = ctrl.getOverlayState();

    // Assert
    expect(overlay.alwaysVisible).toBe(false);
    expect(overlay.moveStick.active).toBe(true);
    expect(vec.x).toBeCloseTo(1, 2);
    expect(vec.y).toBeCloseTo(0, 2);
    expect(overlay.moveStick.originX).toBeGreaterThan(150);

    ctrl.onTouchEnd(1);
    expect(ctrl.getMoveVector()).toEqual({ x: 0, y: 0 });
  });

  it('onTouchStart_ModoFlotanteInvertido_MitadIzquierdaApuntaYDerechaMueve', () => {
    // Arrange
    const ctrl = new TouchController();
    ctrl.configure(GameMother.crearTouchSettings({ mode: 'floating', swapped: true }), 'landscape', 800, 400);

    // Act: izquierda apunta, derecha camina
    ctrl.onTouchStart(1, 160, 250);
    ctrl.onTouchMove(1, 160, 300);
    ctrl.onTouchStart(2, 650, 250);
    ctrl.onTouchMove(2, 700, 250);

    // Assert
    expect(ctrl.isManualAimFiring()).toBe(true);
    expect(ctrl.getManualAimAngle()).toBeCloseTo(Math.PI / 2, 2);
    expect(ctrl.getMoveVector().x).toBeCloseTo(1, 2);
  });

  it('onTouchMove_ModoFijo_MantieneOrigenAncladoYVisibleEnReposo', () => {
    // Arrange
    const ctrl = new TouchController();
    ctrl.configure(GameMother.crearTouchSettings({ mode: 'fixed', swapped: false }), 'landscape', 1000, 500);
    const initialOriginX = ctrl.getOverlayState().moveStick.originX;

    // Act: toca sobre el stick fijo izquierdo y arrastra lejos
    ctrl.onTouchStart(1, initialOriginX, 370);
    ctrl.onTouchMove(1, initialOriginX + 200, 370);

    // Assert: el origen NO se desliza en modo fijo y siempre es visible
    expect(ctrl.getOverlayState().alwaysVisible).toBe(true);
    expect(ctrl.getOverlayState().moveStick.originX).toBeCloseTo(initialOriginX, 1);
    expect(ctrl.getMoveVector().x).toBeCloseTo(1, 2);
  });

  it('onTouchMove_DentroDeZonaMuerta_RetornaCeroParaEvitarTemblor', () => {
    // Arrange
    const ctrl = new TouchController();
    ctrl.configure(GameMother.crearTouchSettings({ mode: 'floating' }), 'landscape', 800, 400);
    ctrl.onTouchStart(1, 100, 200);

    // Act
    ctrl.onTouchMove(1, 103, 201);

    // Assert
    expect(ctrl.getMoveVector()).toEqual({ x: 0, y: 0 });
  });

  it('onTouchStart_ModoPersonalizado_UsaPosicionGuardadaPorJugador', () => {
    // Arrange
    const settings = GameMother.crearTouchSettings({ mode: 'custom' });
    settings.layouts.landscape.moveStick = { x: 0.3, y: 0.6 };
    settings.layouts.landscape.aimStick = { x: 0.7, y: 0.6 };
    const ctrl = new TouchController();
    ctrl.configure(settings, 'landscape', 1000, 500);

    // Act
    ctrl.onTouchStart(1, 700, 300);
    ctrl.onTouchMove(1, 750, 300);

    // Assert
    expect(ctrl.getOverlayState().moveStick.originX).toBeCloseTo(300);
    expect(ctrl.getOverlayState().aimStick.originX).toBeCloseTo(700);
    expect(ctrl.isManualAimFiring()).toBe(true);
    expect(ctrl.getManualAimAngle()).toBeCloseTo(0, 2);

    ctrl.reset();
    expect(ctrl.isManualAimFiring()).toBe(false);
  });
});
