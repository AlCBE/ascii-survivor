import { Injectable, signal } from '@angular/core';
import {
  GAMEPAD_ACTION_DEFINITIONS,
  GamepadActionId,
  GamepadBindings,
  GamepadSettings,
  MAX_GAMEPAD_BUTTON_INDEX,
  assignGamepadBinding,
  createDefaultGamepadBindings,
  createDefaultGamepadSettings
} from './gamepad-config.models';

const STORAGE_KEY = 'ascii_survivor_gamepad_controls_v1';

@Injectable({ providedIn: 'root' })
export class GamepadSettingsService {
  private readonly _settings = signal<GamepadSettings>(this.loadFromStorage());
  readonly settings = this._settings.asReadonly();

  setBinding(actionId: GamepadActionId, buttonIndex: number): void {
    this.updateAndPersist((current) => ({
      ...current,
      bindings: assignGamepadBinding(current.bindings, actionId, buttonIndex)
    }));
  }

  setStickAutoFire(enabled: boolean): void {
    this.updateAndPersist((current) => ({
      ...current,
      stickAutoFire: enabled
    }));
  }

  toggleStickAutoFire(): void {
    this.setStickAutoFire(!this._settings().stickAutoFire);
  }

  resetAll(): void {
    this.updateAndPersist(() => createDefaultGamepadSettings());
  }

  private updateAndPersist(updater: (current: GamepadSettings) => GamepadSettings): void {
    const next = updater(this._settings());
    this._settings.set(next);
    this.saveToStorage(next);
  }

  private loadFromStorage(): GamepadSettings {
    const defaults = createDefaultGamepadSettings();
    if (typeof localStorage === 'undefined') {
      return defaults;
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;

      const parsed = JSON.parse(raw) as Partial<GamepadSettings>;
      const stickAutoFire =
        typeof parsed.stickAutoFire === 'boolean'
          ? parsed.stickAutoFire
          : defaults.stickAutoFire;
      const bindings = this.sanitizeBindings(parsed.bindings);
      return { bindings, stickAutoFire };
    } catch {
      // JSON corrupto o storage restringido: volver a valores por defecto seguros
      return defaults;
    }
  }

  private sanitizeBindings(raw: Partial<GamepadBindings> | undefined): GamepadBindings {
    const defaults = createDefaultGamepadBindings();
    if (!raw || typeof raw !== 'object') {
      return defaults;
    }
    const sanitized: GamepadBindings = { ...defaults };
    for (const def of GAMEPAD_ACTION_DEFINITIONS) {
      const value = raw[def.id];
      if (
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= 0 &&
        value <= MAX_GAMEPAD_BUTTON_INDEX
      ) {
        sanitized[def.id] = value;
      }
    }
    return sanitized;
  }

  private saveToStorage(settings: GamepadSettings): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignorar errores de cuota/modo privado estricto
    }
  }
}
