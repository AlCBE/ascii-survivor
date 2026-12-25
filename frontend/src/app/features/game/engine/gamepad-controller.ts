import {
  GamepadBindings,
  GamepadSettings,
  createDefaultGamepadBindings
} from '../models/gamepad-config.models';

export interface GamepadButtonLike {
  readonly pressed: boolean;
  readonly value: number;
}

export interface GamepadLike {
  readonly connected: boolean;
  readonly index: number;
  readonly id: string;
  readonly mapping?: string;
  readonly axes: readonly number[];
  readonly buttons: readonly GamepadButtonLike[];
}

export interface GamepadSnapshot {
  readonly connected: boolean;
  readonly hasActivity: boolean;
  readonly label: string | null;
  readonly moveX: number;
  readonly moveY: number;
  readonly aimAngle: number | null;
  readonly aimActive: boolean;
  readonly aimFiring: boolean;
  readonly fireTriggerHeld: boolean;
  readonly dashPressed: boolean;
  readonly reloadPressed: boolean;
  readonly pausePressed: boolean;
  readonly toggleAutoFirePressed: boolean;
  readonly confirmPressed: boolean;
  readonly backPressed: boolean;
  readonly rerollPressed: boolean;
  readonly navLeftPressed: boolean;
  readonly navRightPressed: boolean;
  readonly navUpPressed: boolean;
  readonly navDownPressed: boolean;
}

const MOVE_DEADZONE = 0.18;
const AIM_DEADZONE = 0.25;
const AIM_FIRE_THRESHOLD = 0.35;
const TRIGGER_THRESHOLD = 0.35;
const NAV_AXIS_THRESHOLD = 0.6;

// Botones fijos de navegacion direccional (W3C "standard")
const BTN_DPAD_UP = 12;
const BTN_DPAD_DOWN = 13;
const BTN_DPAD_LEFT = 14;
const BTN_DPAD_RIGHT = 15;

export const EMPTY_GAMEPAD_SNAPSHOT: GamepadSnapshot = {
  connected: false,
  hasActivity: false,
  label: null,
  moveX: 0,
  moveY: 0,
  aimAngle: null,
  aimActive: false,
  aimFiring: false,
  fireTriggerHeld: false,
  dashPressed: false,
  reloadPressed: false,
  pausePressed: false,
  toggleAutoFirePressed: false,
  confirmPressed: false,
  backPressed: false,
  rerollPressed: false,
  navLeftPressed: false,
  navRightPressed: false,
  navUpPressed: false,
  navDownPressed: false
};

function isButtonHeld(pad: GamepadLike, index: number): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value >= TRIGGER_THRESHOLD;
}

function readStick(
  rawX: number,
  rawY: number,
  deadzone: number
): { x: number; y: number; magnitude: number } {
  const safeX = Number.isFinite(rawX) ? rawX : 0;
  const safeY = Number.isFinite(rawY) ? rawY : 0;
  const dist = Math.hypot(safeX, safeY);
  if (dist < deadzone) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const clamped = Math.min(1, dist);
  const rescaled = (clamped - deadzone) / (1 - deadzone);
  return {
    x: (safeX / dist) * rescaled,
    y: (safeY / dist) * rescaled,
    magnitude: rescaled
  };
}

function formatGamepadLabel(id: string): string {
  const clean = id.trim();
  if (!clean) return 'MANDO';
  const short = clean.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  if (!short) return 'MANDO';
  return short.length > 32 ? `${short.slice(0, 29).trim()}...` : short;
}

export function findFirstPressedGamepadButton(
  gamepads: readonly (GamepadLike | null | undefined)[] | null | undefined
): { buttonIndex: number; label: string } | null {
  if (!gamepads || gamepads.length === 0) return null;
  for (let i = 0; i < gamepads.length; i++) {
    const pad = gamepads[i];
    if (!pad || !pad.connected) continue;
    for (let b = 0; b < pad.buttons.length; b++) {
      if (isButtonHeld(pad, b)) {
        return { buttonIndex: b, label: formatGamepadLabel(pad.id) };
      }
    }
  }
  return null;
}

/**
 * Controlador puro de mandos físicos (Gamepad API W3C, cero dependencias de Angular/DOM).
 * - Detecta hot-plug y usa el primer mando activo (o conectado).
 * - Entrega movimiento 360° analógico + D-Pad, apuntado twin-stick y eventos por flanco.
 */
export class GamepadController {
  private prevPressed = new Set<string>();
  private lastAimAngle: number | null = null;
  private activePadIndex: number | null = null;
  private bindings: GamepadBindings = createDefaultGamepadBindings();
  private stickAutoFire = true;

  setConfig(settings: GamepadSettings): void {
    this.bindings = settings.bindings;
    this.stickAutoFire = settings.stickAutoFire;
  }

  getConfig(): GamepadSettings {
    return {
      bindings: { ...this.bindings },
      stickAutoFire: this.stickAutoFire
    };
  }

  poll(gamepads: readonly (GamepadLike | null | undefined)[] | null | undefined): GamepadSnapshot {
    const pad = this.pickActiveGamepad(gamepads);
    if (!pad) {
      this.prevPressed.clear();
      this.activePadIndex = null;
      return EMPTY_GAMEPAD_SNAPSHOT;
    }

    if (this.activePadIndex !== pad.index) {
      const switchingFromAnotherPad = this.activePadIndex !== null;
      this.prevPressed.clear();
      this.activePadIndex = pad.index;
      if (switchingFromAnotherPad) {
        // Al cambiar entre mandos conectados, sincronizar baseline sin disparar botones fantasma
        this.syncBaseline(pad);
      }
    }

    const leftStick = readStick(pad.axes[0] ?? 0, pad.axes[1] ?? 0, MOVE_DEADZONE);
    const rightStick = readStick(pad.axes[2] ?? 0, pad.axes[3] ?? 0, AIM_DEADZONE);

    const dpadLeft = isButtonHeld(pad, BTN_DPAD_LEFT);
    const dpadRight = isButtonHeld(pad, BTN_DPAD_RIGHT);
    const dpadUp = isButtonHeld(pad, BTN_DPAD_UP);
    const dpadDown = isButtonHeld(pad, BTN_DPAD_DOWN);

    let moveX = leftStick.x;
    let moveY = leftStick.y;
    if (moveX === 0 && moveY === 0 && (dpadLeft || dpadRight || dpadUp || dpadDown)) {
      const dx = (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
      const dy = (dpadDown ? 1 : 0) - (dpadUp ? 1 : 0);
      const len = Math.hypot(dx, dy);
      if (len > 0) {
        moveX = dx / len;
        moveY = dy / len;
      }
    }

    const aimActive = rightStick.magnitude > 0;
    if (aimActive) {
      this.lastAimAngle = Math.atan2(rightStick.y, rightStick.x);
    }
    const b = this.bindings;
    const defaultDashLtHeld =
      b.dash !== 6 && b.dashAlt !== 6 && b.fire !== 6 && b.reload !== 6 && b.reloadAlt !== 6
        ? isButtonHeld(pad, 6)
        : false;
    const aimFiringFromStick =
      this.stickAutoFire && Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) >= AIM_FIRE_THRESHOLD;
    const fireTriggerHeld = isButtonHeld(pad, b.fire);

    const dashMainHeld = isButtonHeld(pad, b.dash);
    const dashAltHeld = isButtonHeld(pad, b.dashAlt);
    const reloadMainHeld = isButtonHeld(pad, b.reload);
    const reloadAltHeld = isButtonHeld(pad, b.reloadAlt);
    const confirmHeld = isButtonHeld(pad, b.confirm);
    const backHeld = isButtonHeld(pad, b.back);
    const rerollHeld = isButtonHeld(pad, b.reroll);
    const autoFireHeld = isButtonHeld(pad, b.autoFire);
    const pauseHeld = isButtonHeld(pad, b.pause);

    const navLeftHeld = dpadLeft || (pad.axes[0] ?? 0) <= -NAV_AXIS_THRESHOLD;
    const navRightHeld = dpadRight || (pad.axes[0] ?? 0) >= NAV_AXIS_THRESHOLD;
    const navUpHeld = dpadUp || (pad.axes[1] ?? 0) <= -NAV_AXIS_THRESHOLD;
    const navDownHeld = dpadDown || (pad.axes[1] ?? 0) >= NAV_AXIS_THRESHOLD;

    const dashPressed =
      this.consumeEdge('dash', dashMainHeld) |
      this.consumeEdge('dashAlt', dashAltHeld) |
      this.consumeEdge('dashLt', defaultDashLtHeld);
    const reloadPressed =
      this.consumeEdge('reload', reloadMainHeld) |
      this.consumeEdge('reloadAlt', reloadAltHeld);
    const pausePressed = Boolean(this.consumeEdge('pause', pauseHeld));
    const toggleAutoFirePressed = Boolean(this.consumeEdge('autoFire', autoFireHeld));
    const confirmPressed = Boolean(this.consumeEdge('confirm', confirmHeld));
    const backPressed = Boolean(this.consumeEdge('back', backHeld));
    const rerollPressed = Boolean(this.consumeEdge('reroll', rerollHeld));
    const navLeftPressed = Boolean(this.consumeEdge('navL', navLeftHeld));
    const navRightPressed = Boolean(this.consumeEdge('navR', navRightHeld));
    const navUpPressed = Boolean(this.consumeEdge('navU', navUpHeld));
    const navDownPressed = Boolean(this.consumeEdge('navD', navDownHeld));

    const hasActivity =
      moveX !== 0 ||
      moveY !== 0 ||
      aimActive ||
      fireTriggerHeld ||
      dashMainHeld ||
      dashAltHeld ||
      defaultDashLtHeld ||
      reloadMainHeld ||
      reloadAltHeld ||
      confirmHeld ||
      backHeld ||
      rerollHeld ||
      autoFireHeld ||
      pauseHeld ||
      dpadLeft ||
      dpadRight ||
      dpadUp ||
      dpadDown;

    return {
      connected: true,
      hasActivity,
      label: formatGamepadLabel(pad.id),
      moveX,
      moveY,
      aimAngle: aimActive ? this.lastAimAngle : null,
      aimActive,
      aimFiring: aimFiringFromStick || fireTriggerHeld,
      fireTriggerHeld,
      dashPressed: Boolean(dashPressed),
      reloadPressed: Boolean(reloadPressed),
      pausePressed,
      toggleAutoFirePressed,
      confirmPressed,
      backPressed,
      rerollPressed,
      navLeftPressed,
      navRightPressed,
      navUpPressed,
      navDownPressed
    };
  }

  reset(): void {
    this.prevPressed.clear();
    this.lastAimAngle = null;
    this.activePadIndex = null;
  }

  private pickActiveGamepad(
    gamepads: readonly (GamepadLike | null | undefined)[] | null | undefined
  ): GamepadLike | null {
    if (!gamepads || gamepads.length === 0) {
      return null;
    }

    let firstConnected: GamepadLike | null = null;
    for (let i = 0; i < gamepads.length; i++) {
      const pad = gamepads[i];
      if (!pad || !pad.connected) continue;
      if (!firstConnected) firstConnected = pad;
      if (this.hasRawSignal(pad)) {
        return pad;
      }
    }
    return firstConnected;
  }

  private hasRawSignal(pad: GamepadLike): boolean {
    if (
      Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) >= MOVE_DEADZONE ||
      Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) >= AIM_DEADZONE
    ) {
      return true;
    }
    for (let i = 0; i < pad.buttons.length; i++) {
      if (pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value >= TRIGGER_THRESHOLD)) {
        return true;
      }
    }
    return false;
  }

  private syncBaseline(pad: GamepadLike): void {
    const b = this.bindings;
    const defaultDashLtHeld =
      b.dash !== 6 && b.dashAlt !== 6 && b.fire !== 6 && b.reload !== 6 && b.reloadAlt !== 6
        ? isButtonHeld(pad, 6)
        : false;
    this.setHeld('dash', isButtonHeld(pad, b.dash));
    this.setHeld('dashAlt', isButtonHeld(pad, b.dashAlt));
    this.setHeld('dashLt', defaultDashLtHeld);
    this.setHeld('reload', isButtonHeld(pad, b.reload));
    this.setHeld('reloadAlt', isButtonHeld(pad, b.reloadAlt));
    this.setHeld('confirm', isButtonHeld(pad, b.confirm));
    this.setHeld('back', isButtonHeld(pad, b.back));
    this.setHeld('reroll', isButtonHeld(pad, b.reroll));
    this.setHeld('autoFire', isButtonHeld(pad, b.autoFire));
    this.setHeld('pause', isButtonHeld(pad, b.pause));
    this.setHeld('navL', isButtonHeld(pad, BTN_DPAD_LEFT) || (pad.axes[0] ?? 0) <= -NAV_AXIS_THRESHOLD);
    this.setHeld('navR', isButtonHeld(pad, BTN_DPAD_RIGHT) || (pad.axes[0] ?? 0) >= NAV_AXIS_THRESHOLD);
    this.setHeld('navU', isButtonHeld(pad, BTN_DPAD_UP) || (pad.axes[1] ?? 0) <= -NAV_AXIS_THRESHOLD);
    this.setHeld('navD', isButtonHeld(pad, BTN_DPAD_DOWN) || (pad.axes[1] ?? 0) >= NAV_AXIS_THRESHOLD);
  }

  private consumeEdge(key: string, held: boolean): number {
    const wasHeld = this.prevPressed.has(key);
    this.setHeld(key, held);
    return held && !wasHeld ? 1 : 0;
  }

  private setHeld(key: string, held: boolean): void {
    if (held) {
      this.prevPressed.add(key);
    } else {
      this.prevPressed.delete(key);
    }
  }
}
