import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  NgZone,
  OnInit,
  inject,
  output,
  signal
} from '@angular/core';
import { GamepadSettingsService } from '../../../data-access/settings/gamepad-settings.service';
import { findFirstPressedGamepadButton } from '../../../features/game/engine/gamepad-controller';
import {
  GAMEPAD_ACTION_DEFINITIONS,
  GamepadActionDefinition,
  GamepadActionId,
  formatGamepadButtonName
} from '../../../features/game/models/gamepad-config.models';
import { DawnIconComponent } from '../dawn-icon/dawn-icon.component';

@Component({
  selector: 'app-gamepad-mapping-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DawnIconComponent],
  templateUrl: './gamepad-mapping-panel.component.html',
  styleUrl: './gamepad-mapping-panel.component.scss'
})
export class GamepadMappingPanelComponent implements OnInit {
  readonly gamepadSettings = inject(GamepadSettingsService);
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  readonly capturingChange = output<boolean>();

  readonly actions: readonly GamepadActionDefinition[] = GAMEPAD_ACTION_DEFINITIONS;
  readonly listeningAction = signal<GamepadActionId | null>(null);
  readonly connectedLabel = signal<string | null>(null);
  readonly lastFeedback = signal<string | null>(null);

  private rafId: number | null = null;
  private waitReleaseBeforeCapture = false;
  private cleanupKeyListener: (() => void) | null = null;

  ngOnInit(): void {
    this.detectConnectedPad();
    if (typeof window !== 'undefined') {
      const onConnect = () => this.detectConnectedPad();
      const onDisconnect = () => this.detectConnectedPad();
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && this.listeningAction() !== null) {
          e.preventDefault();
          e.stopPropagation();
          this.cancelCapture();
        }
      };
      window.addEventListener('gamepadconnected', onConnect);
      window.addEventListener('gamepaddisconnected', onDisconnect);
      window.addEventListener('keydown', onKeyDown, { capture: true });
      this.cleanupKeyListener = () => {
        window.removeEventListener('gamepadconnected', onConnect);
        window.removeEventListener('gamepaddisconnected', onDisconnect);
        window.removeEventListener('keydown', onKeyDown, { capture: true });
      };
    }

    this.destroyRef.onDestroy(() => {
      this.stopCaptureLoop();
      this.cleanupKeyListener?.();
      this.cleanupKeyListener = null;
    });
  }

  buttonLabel(actionId: GamepadActionId): string {
    return formatGamepadButtonName(this.gamepadSettings.settings().bindings[actionId]);
  }

  contextLabel(def: GamepadActionDefinition): string {
    if (def.context === 'combat') return 'COMBATE';
    if (def.context === 'menu') return 'MENU';
    return 'GLOBAL';
  }

  startCapture(actionId: GamepadActionId): void {
    if (this.listeningAction() === actionId) {
      this.cancelCapture();
      return;
    }

    this.listeningAction.set(actionId);
    this.lastFeedback.set(null);
    this.capturingChange.emit(true);

    const pads = this.readGamepads();
    this.waitReleaseBeforeCapture = findFirstPressedGamepadButton(pads) !== null;
    this.stopCaptureLoop();

    this.ngZone.runOutsideAngular(() => {
      const tick = () => {
        this.pollCaptureFrame();
        if (this.listeningAction() !== null) {
          this.rafId = requestAnimationFrame(tick);
        }
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  cancelCapture(): void {
    if (this.listeningAction() === null) return;
    this.stopCaptureLoop();
    this.listeningAction.set(null);
    this.capturingChange.emit(false);
  }

  resetDefaults(): void {
    this.cancelCapture();
    this.gamepadSettings.resetAll();
    this.lastFeedback.set('Mapeo restablecido.');
  }

  toggleStickAutoFire(): void {
    this.gamepadSettings.toggleStickAutoFire();
  }

  pollCaptureForTesting(pads: Parameters<typeof findFirstPressedGamepadButton>[0]): void {
    const actionId = this.listeningAction();
    if (!actionId) return;
    const hit = findFirstPressedGamepadButton(pads);
    if (!hit) {
      this.waitReleaseBeforeCapture = false;
      return;
    }
    if (this.waitReleaseBeforeCapture) {
      return;
    }
    this.commitBinding(actionId, hit.buttonIndex, hit.label);
  }

  private pollCaptureFrame(): void {
    const actionId = this.listeningAction();
    if (!actionId) return;

    const pads = this.readGamepads();
    const firstConnected = pads?.find((p) => p && p.connected);
    const nextLabel = firstConnected ? firstConnected.id.replace(/\s*\(.*?\)\s*/g, ' ').trim() : null;
    if (nextLabel !== this.connectedLabel()) {
      this.ngZone.run(() => this.connectedLabel.set(nextLabel || null));
    }

    const hit = findFirstPressedGamepadButton(pads);
    if (!hit) {
      this.waitReleaseBeforeCapture = false;
      return;
    }
    if (this.waitReleaseBeforeCapture) {
      return;
    }

    this.ngZone.run(() => this.commitBinding(actionId, hit.buttonIndex, hit.label));
  }

  private commitBinding(actionId: GamepadActionId, buttonIndex: number, padLabel: string): void {
    this.stopCaptureLoop();
    this.gamepadSettings.setBinding(actionId, buttonIndex);
    this.connectedLabel.set(padLabel);
    this.listeningAction.set(null);
    this.lastFeedback.set(`Asignado: ${formatGamepadButtonName(buttonIndex)}`);
    this.capturingChange.emit(false);
  }

  private detectConnectedPad(): void {
    const pads = this.readGamepads();
    const pad = pads?.find((p) => p && p.connected);
    if (!pad) {
      this.connectedLabel.set(null);
      return;
    }
    const clean = pad.id.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    this.connectedLabel.set(clean || 'MANDO');
  }

  private readGamepads(): readonly (Gamepad | null)[] | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    return navigator.getGamepads();
  }

  private stopCaptureLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
