import { Injectable, signal } from '@angular/core';
import { ScreenOrientationMode } from '../../features/game/engine/orientation-controller';
import {
  NormalizedPoint,
  TouchControlSettings,
  TouchControlTarget,
  TouchLayoutPositions,
  TouchStickMode,
  clampNormalizedPoint,
  cloneLayout,
  createDefaultTouchSettings
} from '../../features/game/models/touch-config.models';

const STORAGE_KEY = 'ascii_survivor_touch_controls_v1';

@Injectable({ providedIn: 'root' })
export class TouchSettingsService {
  private readonly _settings = signal<TouchControlSettings>(this.loadFromStorage());
  readonly settings = this._settings.asReadonly();

  setMode(mode: TouchStickMode): void {
    this.updateAndPersist((current) => ({ ...current, mode }));
  }

  setSwapped(swapped: boolean): void {
    this.updateAndPersist((current) => ({ ...current, swapped }));
  }

  toggleSwapped(): void {
    this.setSwapped(!this._settings().swapped);
  }

  updateCustomPosition(
    orientation: ScreenOrientationMode,
    target: TouchControlTarget,
    point: NormalizedPoint
  ): void {
    const clamped = clampNormalizedPoint(point);
    this.updateAndPersist((current) => ({
      ...current,
      mode: 'custom',
      layouts: {
        ...current.layouts,
        [orientation]: {
          ...current.layouts[orientation],
          [target]: clamped
        }
      }
    }));
  }

  resetLayoutForOrientation(orientation: ScreenOrientationMode): void {
    const defaults = createDefaultTouchSettings();
    this.updateAndPersist((current) => ({
      ...current,
      layouts: {
        ...current.layouts,
        [orientation]: cloneLayout(defaults.layouts[orientation])
      }
    }));
  }

  resetAll(): void {
    const defaults = createDefaultTouchSettings();
    this._settings.set(defaults);
    this.saveToStorage(defaults);
  }

  private updateAndPersist(updater: (current: TouchControlSettings) => TouchControlSettings): void {
    const next = updater(this._settings());
    this._settings.set(next);
    this.saveToStorage(next);
  }

  private loadFromStorage(): TouchControlSettings {
    const defaults = createDefaultTouchSettings();
    if (typeof localStorage === 'undefined') {
      return defaults;
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;

      const parsed = JSON.parse(raw) as Partial<TouchControlSettings>;
      const validModes: TouchStickMode[] = ['floating', 'fixed', 'custom'];
      const mode: TouchStickMode =
        parsed.mode && validModes.includes(parsed.mode) ? parsed.mode : defaults.mode;
      const swapped = typeof parsed.swapped === 'boolean' ? parsed.swapped : false;

      return {
        mode,
        swapped,
        layouts: {
          landscape: this.sanitizeLayout(parsed.layouts?.landscape, defaults.layouts.landscape),
          portrait: this.sanitizeLayout(parsed.layouts?.portrait, defaults.layouts.portrait)
        }
      };
    } catch {
      return defaults;
    }
  }

  private sanitizeLayout(
    candidate: Partial<TouchLayoutPositions> | undefined,
    fallback: TouchLayoutPositions
  ): TouchLayoutPositions {
    if (!candidate) return cloneLayout(fallback);
    return {
      moveStick: clampNormalizedPoint(candidate.moveStick ?? fallback.moveStick),
      aimStick: clampNormalizedPoint(candidate.aimStick ?? fallback.aimStick),
      reloadBtn: clampNormalizedPoint(candidate.reloadBtn ?? fallback.reloadBtn)
    };
  }

  private saveToStorage(settings: TouchControlSettings): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignorar errores de cuota/modo privado estricto
    }
  }
}
