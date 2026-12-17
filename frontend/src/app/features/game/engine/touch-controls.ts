import { TouchOverlayState, VirtualStickState } from '../models/game.models';

const STICK_RADIUS = 52;
const DEADZONE = 0.12;

interface InternalStick extends VirtualStickState {
  pointerId: number | null;
}

/**
 * Controlador puro de joysticks flotantes multi-touch (cero dependencias del DOM).
 * - Mitad izquierda: movimiento analógico 360° con origen flotante suave.
 * - Mitad derecha: apuntado manual 360° opcional (si no se toca, usa auto-apuntado).
 */
export class TouchController {
  private readonly moveStick: InternalStick = this.createEmptyStick();
  private readonly aimStick: InternalStick = this.createEmptyStick();

  onTouchStart(pointerId: number, x: number, y: number, viewportWidth: number): void {
    const isLeftHalf = x < viewportWidth * 0.5;
    if (isLeftHalf && !this.moveStick.active) {
      this.activateStick(this.moveStick, pointerId, x, y);
    } else if (!isLeftHalf && !this.aimStick.active) {
      this.activateStick(this.aimStick, pointerId, x, y);
    }
  }

  onTouchMove(pointerId: number, x: number, y: number): void {
    if (this.moveStick.active && this.moveStick.pointerId === pointerId) {
      this.updateStick(this.moveStick, x, y, true);
      return;
    }

    if (this.aimStick.active && this.aimStick.pointerId === pointerId) {
      this.updateStick(this.aimStick, x, y, false);
    }
  }

  onTouchEnd(pointerId: number): void {
    if (this.moveStick.pointerId === pointerId) {
      this.resetStick(this.moveStick);
    }
    if (this.aimStick.pointerId === pointerId) {
      this.resetStick(this.aimStick);
    }
  }

  reset(): void {
    this.resetStick(this.moveStick);
    this.resetStick(this.aimStick);
  }

  getMoveVector(): { x: number; y: number } {
    return { x: this.moveStick.dx, y: this.moveStick.dy };
  }

  getManualAimAngle(): number | null {
    if (!this.aimStick.active) return null;
    if (this.aimStick.dx === 0 && this.aimStick.dy === 0) return null;
    return Math.atan2(this.aimStick.dy, this.aimStick.dx);
  }

  isManualAimFiring(): boolean {
    return this.aimStick.active;
  }

  getOverlayState(): TouchOverlayState {
    return {
      moveStick: this.moveStick,
      aimStick: this.aimStick
    };
  }

  private activateStick(stick: InternalStick, pointerId: number, x: number, y: number): void {
    stick.active = true;
    stick.pointerId = pointerId;
    stick.originX = x;
    stick.originY = y;
    stick.currentX = x;
    stick.currentY = y;
    stick.dx = 0;
    stick.dy = 0;
  }

  private updateStick(
    stick: InternalStick,
    x: number,
    y: number,
    followThumbOnOverflow: boolean
  ): void {
    let rawDx = x - stick.originX;
    let rawDy = y - stick.originY;
    let dist = Math.hypot(rawDx, rawDy);

    // Si el pulgar se estira más allá del radio, el origen acompaña suavemente para poder invertir dirección al instante
    if (dist > stick.maxRadius) {
      const nx = rawDx / dist;
      const ny = rawDy / dist;
      if (followThumbOnOverflow) {
        stick.originX = x - nx * stick.maxRadius;
        stick.originY = y - ny * stick.maxRadius;
      }
      rawDx = nx * stick.maxRadius;
      rawDy = ny * stick.maxRadius;
      dist = stick.maxRadius;
    }

    stick.currentX = stick.originX + rawDx;
    stick.currentY = stick.originY + rawDy;

    const normalized = dist / stick.maxRadius;
    if (normalized < DEADZONE) {
      stick.dx = 0;
      stick.dy = 0;
      return;
    }

    const rescaled = (normalized - DEADZONE) / (1 - DEADZONE);
    stick.dx = (rawDx / dist) * rescaled;
    stick.dy = (rawDy / dist) * rescaled;
  }

  private resetStick(stick: InternalStick): void {
    stick.active = false;
    stick.pointerId = null;
    stick.dx = 0;
    stick.dy = 0;
  }

  private createEmptyStick(): InternalStick {
    return {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      currentX: 0,
      currentY: 0,
      dx: 0,
      dy: 0,
      maxRadius: STICK_RADIUS
    };
  }
}
