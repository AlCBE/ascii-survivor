import { TouchOverlayState, VirtualStickState } from '../models/game.models';
import {
  TouchControlSettings,
  createDefaultTouchSettings,
  resolveEffectiveLayout
} from '../models/touch-config.models';
import { ScreenOrientationMode } from './orientation-controller';

const STICK_RADIUS = 50;
const DEADZONE = 0.12;
const FIXED_CAPTURE_RADIUS = 115;

interface InternalStick extends VirtualStickState {
  pointerId: number | null;
}

/**
 * Controlador multi-touch puro (cero dependencias del DOM):
 * - Modo 'floating': mitades de pantalla con origen flotante (respeta inversión izq/der).
 * - Modo 'fixed' / 'custom': joysticks anclados en posición fija o personalizada (respeta inversión).
 */
export class TouchController {
  private readonly moveStick: InternalStick = this.createEmptyStick();
  private readonly aimStick: InternalStick = this.createEmptyStick();
  private settings: TouchControlSettings = createDefaultTouchSettings();
  private orientation: ScreenOrientationMode = 'landscape';
  private viewportWidth = 960;
  private viewportHeight = 600;

  configure(
    settings: TouchControlSettings,
    orientation: ScreenOrientationMode,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    this.settings = settings;
    this.orientation = orientation;
    this.viewportWidth = Math.max(320, viewportWidth);
    this.viewportHeight = Math.max(240, viewportHeight);

    if (this.settings.mode !== 'floating') {
      this.syncFixedAnchors();
    }
  }

  onTouchStart(pointerId: number, x: number, y: number, viewportWidth?: number): void {
    if (viewportWidth !== undefined) {
      this.viewportWidth = Math.max(320, viewportWidth);
    }

    if (this.settings.mode === 'floating') {
      const isLeftHalf = x < this.viewportWidth * 0.5;
      const wantsMove = this.settings.swapped ? !isLeftHalf : isLeftHalf;

      if (wantsMove && !this.moveStick.active) {
        this.activateFloatingStick(this.moveStick, pointerId, x, y);
      } else if (!wantsMove && !this.aimStick.active) {
        this.activateFloatingStick(this.aimStick, pointerId, x, y);
      }
      return;
    }

    this.syncFixedAnchors();
    const dMove = Math.hypot(x - this.moveStick.originX, y - this.moveStick.originY);
    const dAim = Math.hypot(x - this.aimStick.originX, y - this.aimStick.originY);

    const canMove = !this.moveStick.active;
    const canAim = !this.aimStick.active;

    if (canMove && (!canAim || dMove <= dAim) && dMove <= FIXED_CAPTURE_RADIUS) {
      this.activateFixedStick(this.moveStick, pointerId, x, y);
      return;
    }

    if (canAim && dAim <= FIXED_CAPTURE_RADIUS) {
      this.activateFixedStick(this.aimStick, pointerId, x, y);
      return;
    }

    // Fallback amigable si toca fuera del radio exacto en modo fijo: asigna al stick más cercano libre
    if (canMove && (!canAim || dMove <= dAim)) {
      this.activateFixedStick(this.moveStick, pointerId, x, y);
    } else if (canAim) {
      this.activateFixedStick(this.aimStick, pointerId, x, y);
    }
  }

  onTouchMove(pointerId: number, x: number, y: number): void {
    const allowOriginFollow = this.settings.mode === 'floating';

    if (this.moveStick.active && this.moveStick.pointerId === pointerId) {
      this.updateStick(this.moveStick, x, y, allowOriginFollow);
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
    if (this.settings.mode !== 'floating') {
      this.syncFixedAnchors();
    }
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
    const alwaysVisible = this.settings.mode !== 'floating';
    if (alwaysVisible) {
      this.syncFixedAnchors();
    }
    return {
      moveStick: this.moveStick,
      aimStick: this.aimStick,
      alwaysVisible
    };
  }

  private syncFixedAnchors(): void {
    const layout = resolveEffectiveLayout(this.settings, this.orientation);

    this.moveStick.originX = layout.moveStick.x * this.viewportWidth;
    this.moveStick.originY = layout.moveStick.y * this.viewportHeight;
    if (!this.moveStick.active) {
      this.moveStick.currentX = this.moveStick.originX;
      this.moveStick.currentY = this.moveStick.originY;
    }

    this.aimStick.originX = layout.aimStick.x * this.viewportWidth;
    this.aimStick.originY = layout.aimStick.y * this.viewportHeight;
    if (!this.aimStick.active) {
      this.aimStick.currentX = this.aimStick.originX;
      this.aimStick.currentY = this.aimStick.originY;
    }
  }

  private activateFloatingStick(stick: InternalStick, pointerId: number, x: number, y: number): void {
    stick.active = true;
    stick.pointerId = pointerId;
    stick.originX = x;
    stick.originY = y;
    stick.currentX = x;
    stick.currentY = y;
    stick.dx = 0;
    stick.dy = 0;
  }

  private activateFixedStick(stick: InternalStick, pointerId: number, x: number, y: number): void {
    stick.active = true;
    stick.pointerId = pointerId;
    this.updateStick(stick, x, y, false);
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
    stick.currentX = stick.originX;
    stick.currentY = stick.originY;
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
