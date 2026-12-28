export const MAX_GAMEPAD_BUTTON_INDEX = 31;
export const GAMEPAD_TRIGGER_THRESHOLD = 0.35;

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

export type GamepadActionId =
  | 'fire'
  | 'dash'
  | 'dashAlt'
  | 'reload'
  | 'reloadAlt'
  | 'autoFire'
  | 'pause'
  | 'reroll'
  | 'confirm'
  | 'back';

export type GamepadBindingContext = 'combat' | 'menu' | 'both';

export interface GamepadActionDefinition {
  readonly id: GamepadActionId;
  readonly label: string;
  readonly description: string;
  readonly context: GamepadBindingContext;
  readonly defaultButton: number;
}

export type GamepadBindings = Record<GamepadActionId, number>;

export interface GamepadSettings {
  readonly bindings: GamepadBindings;
  readonly stickAutoFire: boolean;
}

export const GAMEPAD_ACTION_DEFINITIONS: readonly GamepadActionDefinition[] = [
  {
    id: 'fire',
    label: 'DISPARAR',
    description: 'Dispara (usa auto-aim si no moves stick der.)',
    context: 'combat',
    defaultButton: 7
  },
  {
    id: 'dash',
    label: 'DASH / RELEVO',
    description: 'Esquiva o relevo/Union de Aurel & Vespera',
    context: 'combat',
    defaultButton: 0
  },
  {
    id: 'dashAlt',
    label: 'DASH (EXTRA)',
    description: 'Atajo secundario de Dash',
    context: 'combat',
    defaultButton: 4
  },
  {
    id: 'reload',
    label: 'RECARGAR',
    description: 'Recarga el cargador del arma',
    context: 'combat',
    defaultButton: 2
  },
  {
    id: 'reloadAlt',
    label: 'RECARGAR (EXTRA)',
    description: 'Atajo secundario de recarga',
    context: 'combat',
    defaultButton: 5
  },
  {
    id: 'autoFire',
    label: 'AUTO-DISPARO',
    description: 'Activa o desactiva disparo continuo',
    context: 'combat',
    defaultButton: 8
  },
  {
    id: 'pause',
    label: 'PAUSA',
    description: 'Abre o cierra el menu de pausa',
    context: 'both',
    defaultButton: 9
  },
  {
    id: 'reroll',
    label: 'REROLL CARTAS',
    description: 'Cambia opciones en Level-Up',
    context: 'menu',
    defaultButton: 3
  },
  {
    id: 'confirm',
    label: 'CONFIRMAR',
    description: 'Elige carta o cofre resaltado',
    context: 'menu',
    defaultButton: 0
  },
  {
    id: 'back',
    label: 'VOLVER / CERRAR',
    description: 'Sale de submenus o reanuda pausa',
    context: 'menu',
    defaultButton: 1
  }
];

const STANDARD_BUTTON_LABELS: Readonly<Record<number, string>> = {
  0: 'A / CRUZ',
  1: 'B / CIRC',
  2: 'X / CUAD',
  3: 'Y / TRI',
  4: 'LB / L1',
  5: 'RB / R1',
  6: 'LT / L2',
  7: 'RT / R2',
  8: 'SELECT',
  9: 'START',
  10: 'L3',
  11: 'R3',
  12: 'DPAD ARR',
  13: 'DPAD ABJ',
  14: 'DPAD IZQ',
  15: 'DPAD DER',
  16: 'HOME'
};

export function createDefaultGamepadBindings(): GamepadBindings {
  return {
    fire: 7,
    dash: 0,
    dashAlt: 4,
    reload: 2,
    reloadAlt: 5,
    autoFire: 8,
    pause: 9,
    reroll: 3,
    confirm: 0,
    back: 1
  };
}

export function createDefaultGamepadSettings(): GamepadSettings {
  return {
    bindings: createDefaultGamepadBindings(),
    stickAutoFire: true
  };
}

export function formatGamepadButtonName(buttonIndex: number): string {
  if (!Number.isInteger(buttonIndex) || buttonIndex < 0) {
    return 'SIN ASIGNAR';
  }
  return STANDARD_BUTTON_LABELS[buttonIndex] ?? `BTN ${buttonIndex}`;
}

export function isGamepadButtonHeld(pad: GamepadLike, index: number): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  return btn.pressed || btn.value >= GAMEPAD_TRIGGER_THRESHOLD;
}

export function formatGamepadLabel(id: string): string {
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
      if (isGamepadButtonHeld(pad, b)) {
        return { buttonIndex: b, label: formatGamepadLabel(pad.id) };
      }
    }
  }
  return null;
}

export function contextsConflict(a: GamepadBindingContext, b: GamepadBindingContext): boolean {
  return a === 'both' || b === 'both' || a === b;
}

export function assignGamepadBinding(
  current: GamepadBindings,
  actionId: GamepadActionId,
  buttonIndex: number
): GamepadBindings {
  if (!Number.isInteger(buttonIndex) || buttonIndex < 0 || buttonIndex > MAX_GAMEPAD_BUTTON_INDEX) {
    return current;
  }

  const next: GamepadBindings = { ...current };
  const targetDef = GAMEPAD_ACTION_DEFINITIONS.find((d) => d.id === actionId);
  if (!targetDef) {
    return current;
  }

  const previousButton = current[actionId];
  if (previousButton === buttonIndex) {
    return next;
  }

  // Si otra accion del mismo contexto ya usa ese boton, intercambiamos para no dejar acciones sin acceso
  for (const def of GAMEPAD_ACTION_DEFINITIONS) {
    if (def.id === actionId) continue;
    if (contextsConflict(targetDef.context, def.context) && next[def.id] === buttonIndex) {
      next[def.id] = previousButton;
    }
  }

  next[actionId] = buttonIndex;
  return next;
}
