import { ScreenOrientationMode } from '../engine/orientation-controller';

export type TouchStickMode = 'floating' | 'fixed' | 'custom';

export type TouchControlTarget = 'moveStick' | 'aimStick' | 'reloadBtn';

export interface NormalizedPoint {
  /** Posición horizontal relativa al ancho lógico del viewport (0.08..0.92). */
  x: number;
  /** Posición vertical relativa al alto lógico del viewport (0.20..0.90). */
  y: number;
}

export interface TouchLayoutPositions {
  moveStick: NormalizedPoint;
  aimStick: NormalizedPoint;
  reloadBtn: NormalizedPoint;
}

export interface TouchControlSettings {
  mode: TouchStickMode;
  swapped: boolean;
  layouts: Record<ScreenOrientationMode, TouchLayoutPositions>;
}

export const DEFAULT_LANDSCAPE_LAYOUT: TouchLayoutPositions = {
  moveStick: { x: 0.14, y: 0.74 },
  aimStick: { x: 0.86, y: 0.74 },
  reloadBtn: { x: 0.92, y: 0.44 }
};

export const DEFAULT_PORTRAIT_LAYOUT: TouchLayoutPositions = {
  moveStick: { x: 0.22, y: 0.80 },
  aimStick: { x: 0.78, y: 0.80 },
  reloadBtn: { x: 0.88, y: 0.62 }
};

export function createDefaultTouchSettings(): TouchControlSettings {
  return {
    mode: 'floating',
    swapped: false,
    layouts: {
      landscape: cloneLayout(DEFAULT_LANDSCAPE_LAYOUT),
      portrait: cloneLayout(DEFAULT_PORTRAIT_LAYOUT)
    }
  };
}

export function cloneLayout(layout: TouchLayoutPositions): TouchLayoutPositions {
  return {
    moveStick: { ...layout.moveStick },
    aimStick: { ...layout.aimStick },
    reloadBtn: { ...layout.reloadBtn }
  };
}

/**
 * Restringe una posición normalizada para evitar tapar el HUD superior o salirse del borde.
 */
export function clampNormalizedPoint(point: NormalizedPoint): NormalizedPoint {
  return {
    x: Math.min(0.92, Math.max(0.08, Number.isFinite(point.x) ? point.x : 0.5)),
    y: Math.min(0.90, Math.max(0.22, Number.isFinite(point.y) ? point.y : 0.75))
  };
}

/**
 * Resuelve la posición efectiva de cada control según el modo (fixed/custom),
 * la orientación actual y si el jugador invirtió los lados.
 */
export function resolveEffectiveLayout(
  settings: TouchControlSettings,
  orientation: ScreenOrientationMode
): TouchLayoutPositions {
  const base =
    settings.mode === 'custom'
      ? settings.layouts[orientation]
      : orientation === 'landscape'
        ? DEFAULT_LANDSCAPE_LAYOUT
        : DEFAULT_PORTRAIT_LAYOUT;

  if (!settings.swapped) {
    return cloneLayout(base);
  }

  return {
    moveStick: { ...base.aimStick },
    aimStick: { ...base.moveStick },
    reloadBtn: { x: Number((1 - base.reloadBtn.x).toFixed(3)), y: base.reloadBtn.y }
  };
}

/**
 * Convierte un punto visual arrastrado por el usuario al target y coordenada almacenada
 * respetando si los lados están invertidos.
 */
export function resolveCustomStorageWrite(
  visualTarget: TouchControlTarget,
  visualPoint: NormalizedPoint,
  swapped: boolean
): { target: TouchControlTarget; point: NormalizedPoint } {
  const clamped = clampNormalizedPoint(visualPoint);
  if (!swapped) {
    return { target: visualTarget, point: clamped };
  }

  if (visualTarget === 'moveStick') {
    return { target: 'aimStick', point: clamped };
  }
  if (visualTarget === 'aimStick') {
    return { target: 'moveStick', point: clamped };
  }
  return {
    target: 'reloadBtn',
    point: clampNormalizedPoint({ x: 1 - clamped.x, y: clamped.y })
  };
}
