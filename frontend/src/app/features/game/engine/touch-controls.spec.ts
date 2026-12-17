import { TouchController } from './touch-controls';

describe('TouchController', () => {
  it('onTouchStartYMove_MitadIzquierda_CalculaVectorAnalogicoYActualizaOrigenAlDesbordar', () => {
    // Arrange
    const ctrl = new TouchController();

    // Act: toca mitad izquierda (viewport 800) y arrastra a la derecha más allá del radio
    ctrl.onTouchStart(1, 150, 300, 800);
    ctrl.onTouchMove(1, 260, 300);
    const vec = ctrl.getMoveVector();
    const overlay = ctrl.getOverlayState();

    // Assert
    expect(overlay.moveStick.active).toBe(true);
    expect(vec.x).toBeCloseTo(1, 2);
    expect(vec.y).toBeCloseTo(0, 2);
    expect(overlay.moveStick.originX).toBeGreaterThan(150);

    // Act: soltar limpia estado
    ctrl.onTouchEnd(1);
    expect(ctrl.getMoveVector()).toEqual({ x: 0, y: 0 });
    expect(ctrl.getOverlayState().moveStick.active).toBe(false);
  });

  it('onTouchMove_DentroDeZonaMuerta_RetornaCeroParaEvitarTemblor', () => {
    // Arrange
    const ctrl = new TouchController();
    ctrl.onTouchStart(1, 100, 200, 800);

    // Act: micro movimiento de 3px dentro de la deadzone
    ctrl.onTouchMove(1, 103, 201);

    // Assert
    expect(ctrl.getMoveVector()).toEqual({ x: 0, y: 0 });
  });

  it('onTouchStartYMove_MitadDerecha_ActivaApuntadoManual360YDisparo', () => {
    // Arrange
    const ctrl = new TouchController();

    // Act: toca mitad derecha y apunta hacia abajo
    ctrl.onTouchStart(2, 620, 300, 800);
    ctrl.onTouchMove(2, 620, 350);

    // Assert
    expect(ctrl.isManualAimFiring()).toBe(true);
    expect(ctrl.getManualAimAngle()).toBeCloseTo(Math.PI / 2, 2);

    ctrl.reset();
    expect(ctrl.isManualAimFiring()).toBe(false);
    expect(ctrl.getManualAimAngle()).toBeNull();
  });
});
