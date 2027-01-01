import { Injectable, NgZone, computed, inject, signal } from '@angular/core';
import { APP_VERSION } from '../../../core/app-version';
import { GamepadSettingsService } from '../../../data-access/settings/gamepad-settings.service';
import { TouchSettingsService } from '../../../data-access/settings/touch-settings.service';
import { ChiptuneSoundService } from '../audio/chiptune-sound.service';
import { MusicService } from '../audio/music.service';
import { BossDuelConfig } from '../engine/boss-duel-config';
import { BOSS_DEFINITIONS_BY_ID } from '../engine/boss-patterns';
import {
  CodexBossTomeEntry,
  CodexBranchTree,
  CodexSynergyEntry,
  CodexUpgradeNode,
  UpgradeCardInsight,
  buildBranchTrees,
  buildOwnedBossTomesList,
  buildOwnedUpgradesList,
  buildSynergyGuide,
  buildUpgradeCardInsight
} from '../engine/build-codex';
import { HERO_CATALOG, UPGRADE_CATALOG, WEAPON_CATALOG } from '../engine/catalog';
import { BALANCE_LIMITS, calculateXpToNextLevel } from '../engine/combat-balance';
import { GameEngine } from '../engine/game-engine';
import {
  EMPTY_GAMEPAD_SNAPSHOT,
  GamepadController,
  GamepadLike,
  GamepadSnapshot
} from '../engine/gamepad-controller';
import {
  OrientationController,
  ScreenOrientationMode,
  ViewportMetrics
} from '../engine/orientation-controller';
import { TouchController } from '../engine/touch-controls';
import {
  BossChestOption,
  ChestReward,
  GamePhase,
  HeroDefinition,
  HeroId,
  InputState,
  PrimaryWeaponDefinition,
  PrimaryWeaponId,
  UpgradeId,
  UpgradeOption
} from '../models/game.models';
import {
  TouchControlTarget,
  TouchStickMode,
  resolveCustomStorageWrite,
  resolveEffectiveLayout
} from '../models/touch-config.models';
import { renderDawnFrame } from '../rendering/canvas-renderer';

export interface ActiveUpgradeChip {
  id: UpgradeId;
  tag: string;
  name: string;
  level: number;
  accent: 'cream' | 'sage' | 'crimson';
}

export type PauseSubView = 'menu' | 'controls' | 'layout_editor' | 'codex' | 'patch_notes' | 'gamepad';

export const MODAL_INPUT_GUARD_MS = 400;
const HUD_COMBAT_SYNC_INTERVAL_MS = 66;
const FPS_WINDOW_MS = 500;
// Tolerancia de VSync (1.2ms) para que monitores de 60Hz (ticks de 16.0–16.65ms) no salteen frames ni dupliquen pasos
const FIXED_STEP_VSYNC_EPSILON_SEC = 0.0012;

type DirectionAxis = 'up' | 'down' | 'left' | 'right';

function normalizeDirectionKey(keyOrCode: string): DirectionAxis | null {
  const k = keyOrCode.toLowerCase();
  if (k === 'w' || k === 'keyw' || k === 'arrowup') return 'up';
  if (k === 's' || k === 'keys' || k === 'arrowdown') return 'down';
  if (k === 'a' || k === 'keya' || k === 'arrowleft') return 'left';
  if (k === 'd' || k === 'keyd' || k === 'arrowright') return 'right';
  return null;
}

function toCanonicalDirectionToken(key: string, code?: string): string | null {
  const raw = (code && normalizeDirectionKey(code) !== null ? code : key).toLowerCase();
  if (raw === 'w' || raw === 'keyw') return 'keyw';
  if (raw === 's' || raw === 'keys') return 'keys';
  if (raw === 'a' || raw === 'keya') return 'keya';
  if (raw === 'd' || raw === 'keyd') return 'keyd';
  if (raw === 'arrowup' || raw === 'arrowdown' || raw === 'arrowleft' || raw === 'arrowright') {
    return raw;
  }
  return null;
}

function resolveOptionHotkeyIndex(key: string, code?: string): number {
  if (/^[1-9]$/.test(key)) {
    return Number(key) - 1;
  }
  if (code) {
    const match = /^(?:Digit|Numpad)([1-9])$/i.exec(code);
    if (match) {
      return Number(match[1]) - 1;
    }
  }
  return -1;
}

@Injectable()
export class GamePresenter {
  private readonly sound = inject(ChiptuneSoundService);
  private readonly music = inject(MusicService);
  private readonly ngZone = inject(NgZone);
  private readonly gamepadSettingsService = inject(GamepadSettingsService);
  private readonly touchSettingsService = inject(TouchSettingsService);
  private readonly engine = new GameEngine();
  private readonly gamepadController = new GamepadController();
  private readonly touchController = new TouchController();
  private readonly orientationController = new OrientationController();
  private gamepadSnapshot: GamepadSnapshot = EMPTY_GAMEPAD_SNAPSHOT;
  private lastGamepadAimAngle: number | null = null;
  private gamepadCaptureActive = false;

  private readonly input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    aimAngle: 0,
    firing: false,
    reloadRequested: false,
    analogX: 0,
    analogY: 0,
    autoAim: false
  };

  private mousePressed = false;
  private mouseX = 480;
  private mouseY = 300;
  private viewportWidth = 960;
  private viewportHeight = 600;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private lastTimestamp: number | null = null;
  private simAccumulator = 0;
  private lastCriticalHudSignature = '';
  private lastCombatHudSignature = '';
  private lastBuildSignature = '';
  private lastPendingSignature = '';
  private lastPendingChestSignature = '';
  private lastHudSyncMs = 0;
  private lastObservedPhase: GamePhase = 'playing';
  private modalUnlockAtMs = 0;
  private renderedFrozenFrame = false;
  private fpsFrames = 0;
  private fpsWindowStart: number | null = null;
  private readonly heldDirectionKeys = new Set<string>();
  private cleanupListeners: (() => void)[] = [];

  readonly appVersion = APP_VERSION;
  readonly phase = signal<GamePhase>('playing');
  readonly pauseSubView = signal<PauseSubView>('menu');
  readonly modalInputLocked = signal(false);
  readonly remainingSeconds = signal(20 * 60);
  readonly hearts = signal(4);
  readonly maxHearts = signal(4);
  readonly ammo = signal(6);
  readonly maxAmmo = signal(6);
  readonly isReloading = signal(false);
  readonly weaponName = signal('Revólver del Errante');
  readonly currentWeapon = signal<PrimaryWeaponDefinition>(WEAPON_CATALOG.revolver);
  readonly currentHero = signal<HeroDefinition>(HERO_CATALOG.mage);
  readonly rerollsLeft = signal(4);
  readonly hasHolyShield = signal(false);
  readonly holyShieldReady = signal(false);
  readonly holyShieldCooldownSec = signal(0);
  readonly dashCharges = signal(1);
  readonly dashMaxCharges = signal(1);
  readonly dashCooldownSec = signal(0);
  readonly isEclipseHero = signal(false);
  readonly eclipseLabel = signal('');
  readonly eclipseHighlight = signal(false);
  readonly activeDuel = signal<BossDuelConfig | null>(null);
  readonly isBossDuel = computed(() => this.activeDuel() !== null);
  readonly isSoulDuel = computed(() => this.activeDuel()?.mode === 'soul');
  readonly duelAttempt = signal(1);
  readonly duelNoHit = computed(() => this.isBossDuel() && this.hearts() >= this.maxHearts());
  readonly activeBossName = signal<string | null>(null);
  readonly activeBossHpPct = signal(0);
  readonly activeBossPhase = signal<1 | 2 | 3>(1);
  readonly activeBossVulnerable = signal(false);
  readonly empoweredMagShots = signal(0);
  private readonly buildVersion = signal(0);
  readonly ownedUpgradesDetail = computed<CodexUpgradeNode[]>(() => {
    this.buildVersion();
    return buildOwnedUpgradesList(this.engine.getState().player.upgrades);
  });
  readonly ownedBossTomes = computed<CodexBossTomeEntry[]>(() => {
    this.buildVersion();
    return buildOwnedBossTomesList(this.engine.getState().player.bossTomes);
  });
  readonly branchTrees = computed<CodexBranchTree[]>(() => {
    this.buildVersion();
    return buildBranchTrees(this.engine.getState().player.upgrades);
  });
  readonly synergyGuide = computed<CodexSynergyEntry[]>(() => {
    this.buildVersion();
    const p = this.engine.getState().player;
    return buildSynergyGuide(p.upgrades, p.synergies);
  });
  readonly xp = signal(0);
  readonly xpToNext = signal(calculateXpToNextLevel(1));
  readonly level = signal(1);
  readonly kills = signal(0);
  readonly gold = signal(0);
  readonly autoFire = signal(false);
  readonly isTouchMode = signal(false);
  readonly gamepadConnected = signal(false);
  readonly isGamepadMode = signal(false);
  readonly gamepadLabel = signal<string | null>(null);
  readonly virtualLandscape = signal(false);
  readonly orientationMode = signal<ScreenOrientationMode>('landscape');
  readonly fps = signal(60);
  readonly showFps = signal(false);
  readonly sfxVolumePercent = computed(() => Math.round(this.sound.volume() * 100));
  readonly musicVolumePercent = computed(() => Math.round(this.music.volume() * 100));
  readonly sfxMuted = this.sound.muted;
  readonly musicMuted = this.music.muted;
  readonly activeUpgrades = signal<ActiveUpgradeChip[]>([]);
  readonly hudMaxVisibleUpgrades = computed(() => (this.isTouchMode() ? 3 : 8));
  readonly visibleHudUpgrades = computed<readonly ActiveUpgradeChip[]>(() => {
    const all = this.activeUpgrades();
    const max = this.hudMaxVisibleUpgrades();
    if (all.length <= max) {
      return all;
    }
    return all.slice(-(max - 1));
  });
  readonly overflowHudUpgradesCount = computed(() =>
    Math.max(0, this.activeUpgrades().length - this.visibleHudUpgrades().length)
  );
  readonly pendingUpgrades = signal<UpgradeOption[]>([]);
  readonly levelUpCodexOpen = signal(false);
  readonly mobilePreviewOpen = signal(false);
  private readonly _inspectedLevelUpId = signal<UpgradeId | null>(null);
  readonly inspectedLevelUpUpgradeId = computed<UpgradeId | null>(() => {
    const options = this.pendingUpgrades();
    const manual = this._inspectedLevelUpId();
    if (manual && options.some((o) => o.upgradeId === manual)) {
      return manual;
    }
    return options.find((o) => o.upgradeId)?.upgradeId ?? null;
  });
  readonly inspectedLevelUpOption = computed<UpgradeOption | null>(() => {
    const id = this.inspectedLevelUpUpgradeId();
    if (!id) return null;
    return this.pendingUpgrades().find((o) => o.upgradeId === id) ?? null;
  });
  readonly levelUpCardInsights = computed<Partial<Record<UpgradeId, UpgradeCardInsight>>>(() => {
    this.buildVersion();
    const upgrades = this.engine.getState().player.upgrades;
    const map: Partial<Record<UpgradeId, UpgradeCardInsight>> = {};
    for (const option of this.pendingUpgrades()) {
      if (option.upgradeId) {
        map[option.upgradeId] = buildUpgradeCardInsight(option.upgradeId, upgrades);
      }
    }
    return map;
  });
  readonly pendingChestOptions = signal<BossChestOption[]>([]);
  readonly lastChestReward = signal<ChestReward | null>(null);
  readonly synergyBanner = signal<string | null>(null);
  readonly muted = this.sound.muted;
  readonly touchSettings = this.touchSettingsService.settings;

  readonly effectiveTouchLayout = computed(() =>
    resolveEffectiveLayout(this.touchSettings(), this.orientationMode())
  );

  readonly formattedCountdown = computed(() => {
    const total = Math.ceil(this.remainingSeconds());
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  readonly xpPercent = computed(() => {
    const max = Math.max(1, this.xpToNext());
    return Math.min(100, Math.round((this.xp() / max) * 100));
  });

  readonly heartIcons = computed(() => {
    const max = this.maxHearts();
    const cur = this.hearts();
    return Array.from({ length: max }, (_, idx) => idx < cur);
  });

  readonly ammoPips = computed(() => {
    const max = Math.min(12, this.maxAmmo());
    const cur = this.ammo();
    const ratio = this.maxAmmo() > 0 ? cur / this.maxAmmo() : 0;
    const filled = Math.ceil(ratio * max);
    return Array.from({ length: max }, (_, idx) => idx < filled);
  });

  start(
    canvas: HTMLCanvasElement,
    weaponId: PrimaryWeaponId = 'revolver',
    heroId: HeroId = 'mage',
    duel: BossDuelConfig | null = null
  ): void {
    this.stop();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.setViewportScrollLock(true);

    const touchDevice = this.detectCoarseTouchDevice();
    if (touchDevice) {
      this.enableTouchMode();
    }

    this.applyViewportMetrics(this.orientationController.getMetrics());
    this.mouseX = this.viewportWidth / 2 + 120;
    this.mouseY = this.viewportHeight / 2;

    if (touchDevice) {
      void this.orientationController.enterPreferredLandscape().then((metrics) => {
        this.ngZone.run(() => this.applyViewportMetrics(metrics));
      });
    }

    this.activeDuel.set(duel);
    this.duelAttempt.set(1);
    this.engine.reset(weaponId, heroId, duel);
    this.currentHero.set(HERO_CATALOG[heroId]);
    this.pauseSubView.set('menu');
    this.lastObservedPhase = 'playing';
    this.modalUnlockAtMs = 0;
    this.modalInputLocked.set(false);
    this.clearAllInput();
    this.resetHudSignatures();
    this.renderedFrozenFrame = false;
    this.syncSignalsIfChanged(true);
    this.music.setMode('combat');
    this.music.unlock();
    this.renderCurrentFrame();

    this.lastTimestamp = null;
    this.simAccumulator = 0;
    this.fpsWindowStart = null;
    this.fpsFrames = 0;

    this.ngZone.runOutsideAngular(() => {
      this.attachNativeListeners(canvas);
      this.scheduleNextFrame();
    });
  }

  resize(width: number, height: number): void {
    this.viewportWidth = Math.max(320, width);
    this.viewportHeight = Math.max(240, height);

    if (this.canvas) {
      this.canvas.width = Math.round(this.viewportWidth);
      this.canvas.height = Math.round(this.viewportHeight);
    }
    this.syncTouchControllerConfig();
    this.renderedFrozenFrame = false;
  }

  async toggleOrientation(): Promise<void> {
    const metrics = await this.orientationController.toggleOrientation();
    this.touchController.reset();
    this.applyViewportMetrics(metrics);
    this.renderCurrentFrame();
  }

  setTouchMode(mode: TouchStickMode): void {
    this.touchSettingsService.setMode(mode);
    this.syncTouchControllerConfig();
    this.renderedFrozenFrame = false;
  }

  toggleSwapTouchSides(): void {
    this.touchSettingsService.toggleSwapped();
    this.syncTouchControllerConfig();
    this.renderedFrozenFrame = false;
  }

  setSfxVolumePercent(value: number): void {
    this.sound.setVolume(value / 100);
  }

  setMusicVolumePercent(value: number): void {
    this.music.unlock();
    this.music.setVolume(value / 100);
  }

  toggleSfxMute(): void {
    this.sound.toggleMute();
  }

  toggleMusicMute(): void {
    this.music.unlock();
    this.music.toggleMute();
  }

  openPauseSubView(view: PauseSubView): void {
    if (view !== 'gamepad') {
      this.gamepadCaptureActive = false;
    }
    this.pauseSubView.set(view);
  }

  setGamepadCaptureActive(active: boolean): void {
    this.gamepadCaptureActive = active;
  }

  openCodex(): void {
    if (this.phase() === 'playing') {
      this.engine.togglePause();
      this.clearAllInput();
      this.renderedFrozenFrame = false;
      this.syncSignalsIfChanged(true);
    }
    this.pauseSubView.set('codex');
  }

  openLevelUpCodex(): void {
    this.levelUpCodexOpen.set(true);
  }

  closeLevelUpCodex(): void {
    this.levelUpCodexOpen.set(false);
  }

  inspectLevelUpOption(upgradeId: UpgradeId | undefined): void {
    if (upgradeId) {
      this._inspectedLevelUpId.set(upgradeId);
    }
  }

  openMobileBranchPreview(upgradeId: UpgradeId | undefined): void {
    if (!upgradeId) return;
    this._inspectedLevelUpId.set(upgradeId);
    this.mobilePreviewOpen.set(true);
  }

  closeMobileBranchPreview(): void {
    this.mobilePreviewOpen.set(false);
  }

  moveCustomControlFromClientPoint(
    visualTarget: TouchControlTarget,
    clientX: number,
    clientY: number
  ): void {
    const logical = this.orientationController.mapPoint(clientX, clientY);
    const visualNormalized = {
      x: logical.x / Math.max(1, this.viewportWidth),
      y: logical.y / Math.max(1, this.viewportHeight)
    };
    const { target, point } = resolveCustomStorageWrite(
      visualTarget,
      visualNormalized,
      this.touchSettings().swapped
    );
    this.touchSettingsService.updateCustomPosition(this.orientationMode(), target, point);
    this.syncTouchControllerConfig();
  }

  resetCurrentOrientationLayout(): void {
    this.touchSettingsService.resetLayoutForOrientation(this.orientationMode());
    this.syncTouchControllerConfig();
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const dispose of this.cleanupListeners) {
      dispose();
    }
    this.cleanupListeners = [];
    this.orientationController.release();
    this.gamepadController.reset();
    this.gamepadSnapshot = EMPTY_GAMEPAD_SNAPSHOT;
    this.lastGamepadAimAngle = null;
    this.gamepadCaptureActive = false;
    this.gamepadConnected.set(false);
    this.isGamepadMode.set(false);
    this.gamepadLabel.set(null);
    this.setViewportScrollLock(false);
    this.clearAllInput();
    this.music.setMode('menu');
  }

  restart(
    weaponId: PrimaryWeaponId = 'revolver',
    heroId: HeroId = 'mage',
    duel: BossDuelConfig | null = this.activeDuel()
  ): void {
    this.duelAttempt.update((n) => (duel ? n + 1 : 1));
    this.activeDuel.set(duel);
    this.engine.reset(weaponId, heroId, duel);
    this.currentHero.set(HERO_CATALOG[heroId]);
    this.pauseSubView.set('menu');
    this.lastObservedPhase = 'playing';
    this.modalUnlockAtMs = 0;
    this.modalInputLocked.set(false);
    this.lastTimestamp = null;
    this.simAccumulator = 0;
    this.fpsWindowStart = null;
    this.fpsFrames = 0;
    this.clearAllInput();
    this.resetHudSignatures();
    this.renderedFrozenFrame = false;
    this.syncSignalsIfChanged(true);
    this.music.setMode('combat');
    this.renderCurrentFrame();
  }

  togglePause(): void {
    const current = this.engine.getState().phase;
    if (current !== 'playing' && current !== 'paused') {
      return;
    }
    this.engine.togglePause();
    const applyUi = () => this.pauseSubView.set('menu');
    if (NgZone.isInAngularZone()) {
      applyUi();
    } else {
      this.ngZone.run(applyUi);
    }
    this.blurActiveElement();
    this.lastTimestamp = null;
    this.simAccumulator = 0;
    this.fpsWindowStart = null;
    this.fpsFrames = 0;
    this.clearTransientPointerInput();
    this.syncDirectionalKeysFromHeld();
    this.renderedFrozenFrame = false;
    this.syncSignalsIfChanged(true);
  }

  toggleAutoFire(): void {
    const applyUi = () => this.autoFire.update((v) => !v);
    if (NgZone.isInAngularZone()) {
      applyUi();
    } else {
      this.ngZone.run(applyUi);
    }
    this.blurActiveElement();
    this.input.firing = this.mousePressed || this.autoFire();
  }

  toggleMute(): void {
    const applyUi = () => this.sound.toggleMute();
    if (NgZone.isInAngularZone()) {
      applyUi();
    } else {
      this.ngZone.run(applyUi);
    }
    this.blurActiveElement();
  }

  requestReload(): void {
    if (this.phase() === 'playing') {
      this.input.reloadRequested = true;
      this.blurActiveElement();
    }
  }

  requestDash(): void {
    if (this.phase() === 'playing') {
      this.input.dashRequested = true;
      this.blurActiveElement();
    }
  }

  rerollUpgrades(): void {
    if (this.isModalInputBlocked()) {
      return;
    }
    if (this.engine.rerollUpgrades()) {
      this.blurActiveElement();
      this.syncSignalsIfChanged(true);
    }
  }

  chooseUpgrade(optionId: string): void {
    if (this.isModalInputBlocked()) {
      return;
    }
    if (this.engine.chooseUpgrade(optionId)) {
      this.levelUpCodexOpen.set(false);
      this.mobilePreviewOpen.set(false);
      this._inspectedLevelUpId.set(null);
      this.clearTransientPointerInput();
      this.syncDirectionalKeysFromHeld();
      this.blurActiveElement();
      this.modalUnlockAtMs = 0;
      this.modalInputLocked.set(false);
      this.lastTimestamp = null;
      this.simAccumulator = 0;
      this.fpsWindowStart = null;
      this.fpsFrames = 0;
      this.renderedFrozenFrame = false;
      this.syncSignalsIfChanged(true);
    }
  }

  chooseChestOption(optionId: string): void {
    if (this.isModalInputBlocked()) {
      return;
    }
    if (this.engine.chooseChestOption(optionId)) {
      this.clearTransientPointerInput();
      this.syncDirectionalKeysFromHeld();
      this.blurActiveElement();
      this.modalUnlockAtMs = 0;
      this.modalInputLocked.set(false);
      this.lastTimestamp = null;
      this.simAccumulator = 0;
      this.fpsWindowStart = null;
      this.fpsFrames = 0;
      this.renderedFrozenFrame = false;
      this.syncSignalsIfChanged(true);
    }
  }

  closeChestModal(): void {
    if (this.isModalInputBlocked()) {
      return;
    }
    this.engine.closeChestModal();
    this.clearTransientPointerInput();
    this.syncDirectionalKeysFromHeld();
    this.blurActiveElement();
    this.modalUnlockAtMs = 0;
    this.modalInputLocked.set(false);
    this.lastTimestamp = null;
    this.simAccumulator = 0;
    this.fpsWindowStart = null;
    this.fpsFrames = 0;
    this.renderedFrozenFrame = false;
    this.syncSignalsIfChanged(true);
  }

  handleMouseMove(clientX: number, clientY: number, buttons?: number): void {
    if (this.isGamepadMode()) {
      this.ngZone.run(() => this.isGamepadMode.set(false));
    }
    const mapped = this.orientationController.mapPoint(clientX, clientY);
    this.mouseX = mapped.x;
    this.mouseY = mapped.y;
    if (typeof buttons === 'number' && this.engine.getState().phase === 'playing') {
      this.mousePressed = (buttons & 1) === 1;
      this.input.firing = this.mousePressed || this.autoFire();
    }
    this.recomputeAimAngle();
  }

  handleMouseDown(button: number): void {
    if (button !== 0 || this.engine.getState().phase !== 'playing') return;
    if (this.isGamepadMode()) {
      this.ngZone.run(() => this.isGamepadMode.set(false));
    }
    this.blurActiveElement();
    this.mousePressed = true;
    this.input.firing = true;
  }

  handleMouseUp(button: number): void {
    if (button !== 0) return;
    this.mousePressed = false;
    this.input.firing = this.autoFire();
  }

  handleTouchStart(pointerId: number, clientX: number, clientY: number): void {
    if (this.engine.getState().phase !== 'playing') {
      return;
    }
    if (!this.isTouchMode()) {
      this.ngZone.run(() => this.enableTouchMode());
    }
    if (this.isGamepadMode()) {
      this.ngZone.run(() => this.isGamepadMode.set(false));
    }
    this.syncTouchControllerConfig();
    const mapped = this.orientationController.mapPoint(clientX, clientY);
    this.touchController.onTouchStart(pointerId, mapped.x, mapped.y, this.viewportWidth);
  }

  handleTouchMove(pointerId: number, clientX: number, clientY: number): void {
    if (this.engine.getState().phase !== 'playing') {
      return;
    }
    const mapped = this.orientationController.mapPoint(clientX, clientY);
    this.touchController.onTouchMove(pointerId, mapped.x, mapped.y);
  }

  handleTouchEnd(pointerId: number): void {
    this.touchController.onTouchEnd(pointerId);
  }

  handleBlur(): void {
    this.clearAllInput();
  }

  handleKeyDown(key: string, code?: string, repeat = false): void {
    const k = key.toLowerCase();

    // Tecla Meta (Windows/Cmd) suele robar los eventos keyup del SO -> limpiar preventivamente
    if (k === 'meta') {
      this.clearAllInput();
      return;
    }

    // Siempre registrar teclas de movimiento físicas sin importar en qué fase/modal estemos (OPEN-02 / FIXED-15)
    const canonicalDir = toCanonicalDirectionToken(key, code);
    if (canonicalDir !== null) {
      this.heldDirectionKeys.add(canonicalDir);
      this.syncDirectionalKeysFromHeld();
    }

    // Ignorar auto-repeat del SO en teclas de acción (evita gastar rerolls, saltar cartas o pausar en bucle)
    if (repeat) {
      return;
    }

    const currentPhase = this.engine.getState().phase;

    if (k === 'escape' && currentPhase === 'paused' && this.pauseSubView() !== 'menu') {
      const nextSubView: PauseSubView =
        this.pauseSubView() === 'layout_editor' ? 'controls' : 'menu';
      const applySubView = () => this.pauseSubView.set(nextSubView);
      if (NgZone.isInAngularZone()) {
        applySubView();
      } else {
        this.ngZone.run(applySubView);
      }
      return;
    }

    if ((k === 'escape' || k === 'p') && (currentPhase === 'playing' || currentPhase === 'paused')) {
      this.togglePause();
      return;
    }

    if (k === 'f3') {
      this.ngZone.run(() => this.showFps.update((v) => !v));
      return;
    }

    if (k === 'f' && currentPhase === 'playing') {
      this.toggleAutoFire();
      return;
    }

    if ((k === 'r' || code === 'KeyR') && currentPhase === 'playing') {
      this.input.reloadRequested = true;
      return;
    }

    if (
      (k === ' ' || code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') &&
      currentPhase === 'playing'
    ) {
      this.input.dashRequested = true;
      return;
    }

    if (currentPhase === 'level_up') {
      if (this.levelUpCodexOpen() || this.mobilePreviewOpen()) {
        if (k === 'escape') {
          const close = () => {
            this.levelUpCodexOpen.set(false);
            this.mobilePreviewOpen.set(false);
          };
          if (NgZone.isInAngularZone()) {
            close();
          } else {
            this.ngZone.run(close);
          }
        }
        return;
      }
      if (this.isModalInputBlocked()) {
        return;
      }
      if (k === 'r') {
        this.rerollUpgrades();
        return;
      }
      const idx = resolveOptionHotkeyIndex(key, code);
      const option = idx >= 0 ? this.pendingUpgrades()[idx] : undefined;
      if (option) {
        this.chooseUpgrade(option.id);
      }
      return;
    }

    if (currentPhase === 'chest') {
      if (this.isModalInputBlocked()) {
        return;
      }
      const chestOptions = this.pendingChestOptions();
      if (chestOptions.length > 0) {
        const idx = resolveOptionHotkeyIndex(key, code);
        const option = idx >= 0 ? chestOptions[idx] : undefined;
        if (option) {
          this.chooseChestOption(option.id);
        }
        return;
      }
      if (k === 'enter' || k === ' ') {
        this.closeChestModal();
      }
      return;
    }
  }

  handleKeyUp(key: string, code?: string): void {
    const canonicalDir = toCanonicalDirectionToken(key, code);
    if (canonicalDir !== null) {
      this.heldDirectionKeys.delete(canonicalDir);
    }
    this.heldDirectionKeys.delete(key.toLowerCase());
    if (code) {
      this.heldDirectionKeys.delete(code.toLowerCase());
    }
    this.syncDirectionalKeysFromHeld();
  }

  stepOnceForTesting(dt: number): void {
    this.syncInputForFrame();
    const sounds = this.engine.step(dt, this.input);
    this.input.reloadRequested = false;
    this.input.dashRequested = false;
    for (const s of sounds) {
      this.sound.play(s);
    }
    this.syncSignalsIfChanged(true);
  }

  private applyViewportMetrics(metrics: ViewportMetrics): void {
    this.virtualLandscape.set(metrics.virtualLandscape);
    this.orientationMode.set(metrics.effectiveOrientation);
    this.resize(metrics.logicalWidth, metrics.logicalHeight);
  }

  private syncTouchControllerConfig(): void {
    this.touchController.configure(
      this.touchSettings(),
      this.orientationMode(),
      this.viewportWidth,
      this.viewportHeight
    );
  }

  private enableTouchMode(): void {
    this.isTouchMode.set(true);
    this.autoFire.set(true);
    this.syncTouchControllerConfig();
  }

  private detectCoarseTouchDevice(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(pointer: coarse)').matches;
  }

  private attachNativeListeners(canvas: HTMLCanvasElement): void {
    if (typeof window === 'undefined' || typeof canvas.addEventListener !== 'function') {
      return;
    }

    const onMove = (e: MouseEvent) => this.handleMouseMove(e.clientX, e.clientY, e.buttons);
    const onDown = (e: MouseEvent) => this.handleMouseDown(e.button);
    const onUp = (e: MouseEvent) => this.handleMouseUp(e.button);
    const onContext = (e: MouseEvent) => {
      // Prevenir el menú contextual sin borrar heldDirectionKeys (FIXED-19: click derecho nunca debe frenar WASD)
      e.preventDefault();
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        this.handleTouchStart(t.identifier, t.clientX, t.clientY);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        this.handleTouchMove(t.identifier, t.clientX, t.clientY);
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        this.handleTouchEnd(e.changedTouches[i].identifier);
      }
    };
    const onTouchCancel = (e: TouchEvent) => {
      const activeIds = new Set<number>();
      for (let i = 0; i < e.touches.length; i++) {
        activeIds.add(e.touches[i].identifier);
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        const id = e.changedTouches[i].identifier;
        if (!activeIds.has(id)) {
          this.handleTouchEnd(id);
        }
      }
    };

    const onDocumentTouchMove = (e: TouchEvent) => {
      // Durante combate activo bloqueamos cualquier scroll/rebote/pull-to-refresh del navegador móvil,
      // permitiendo scroll normal cuando el jugador abre Pausa, Códice, Level-Up o Notas de Parche.
      if (this.engine.getState().phase === 'playing') {
        e.preventDefault();
      }
    };
    const onGesturePrevent = (e: Event) => {
      if (this.engine.getState().phase === 'playing') {
        e.preventDefault();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'F3'].includes(e.key)) {
        e.preventDefault();
      }
      // Ignorar atajos del navegador con modificadores (ej. Ctrl+R / Alt+R) en teclas de acción
      if ((e.ctrlKey || e.altKey || e.metaKey) && (e.key.toLowerCase() === 'r' || e.code === 'KeyR')) {
        return;
      }
      if (
        (e.key.toLowerCase() === 'r' || e.code === 'KeyR') &&
        this.engine.getState().phase === 'playing'
      ) {
        e.preventDefault();
      }
      this.handleKeyDown(e.key, e.code, e.repeat);
    };
    const onKeyUp = (e: KeyboardEvent) => this.handleKeyUp(e.key, e.code);
    const onBlur = () => this.handleBlur();
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        this.handleBlur();
      }
    };
    const onPhysicalChange = () => {
      const prevOrientation = this.orientationMode();
      const metrics = this.orientationController.onPhysicalResize();
      if (metrics.effectiveOrientation !== prevOrientation) {
        this.touchController.reset();
      }
      this.ngZone.run(() => this.applyViewportMetrics(metrics));
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp, { passive: true });
    window.addEventListener('contextmenu', onContext);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchCancel, { passive: true });
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('keyup', onKeyUp, { capture: true, passive: true });
    window.addEventListener('blur', onBlur);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      document.addEventListener('touchmove', onDocumentTouchMove, { passive: false });
      document.addEventListener('gesturestart', onGesturePrevent, { passive: false });
      document.addEventListener('gesturechange', onGesturePrevent, { passive: false });
    }
    const onGamepadChange = () => this.pollGamepad();
    window.addEventListener('resize', onPhysicalChange, { passive: true });
    window.addEventListener('orientationchange', onPhysicalChange, { passive: true });
    window.addEventListener('gamepadconnected', onGamepadChange);
    window.addEventListener('gamepaddisconnected', onGamepadChange);

    this.cleanupListeners.push(
      () => window.removeEventListener('mousemove', onMove),
      () => canvas.removeEventListener('mousedown', onDown),
      () => window.removeEventListener('mouseup', onUp),
      () => window.removeEventListener('contextmenu', onContext),
      () => canvas.removeEventListener('touchstart', onTouchStart),
      () => canvas.removeEventListener('touchmove', onTouchMove),
      () => window.removeEventListener('touchend', onTouchEnd),
      () => window.removeEventListener('touchcancel', onTouchCancel),
      () => window.removeEventListener('keydown', onKeyDown, { capture: true }),
      () => window.removeEventListener('keyup', onKeyUp, { capture: true }),
      () => window.removeEventListener('blur', onBlur),
      () => {
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', onVisibility);
          document.removeEventListener('touchmove', onDocumentTouchMove);
          document.removeEventListener('gesturestart', onGesturePrevent);
          document.removeEventListener('gesturechange', onGesturePrevent);
        }
      },
      () => window.removeEventListener('resize', onPhysicalChange),
      () => window.removeEventListener('orientationchange', onPhysicalChange),
      () => window.removeEventListener('gamepadconnected', onGamepadChange),
      () => window.removeEventListener('gamepaddisconnected', onGamepadChange)
    );
  }

  private setViewportScrollLock(locked: boolean): void {
    if (typeof document === 'undefined') {
      return;
    }
    document.documentElement?.classList.toggle('dawn-arena-lock', locked);
    document.body?.classList.toggle('dawn-arena-lock', locked);
    if (
      locked &&
      typeof window !== 'undefined' &&
      (window.scrollX !== 0 || window.scrollY !== 0) &&
      typeof window.scrollTo === 'function'
    ) {
      window.scrollTo(0, 0);
    }
  }

  stepFrameForTesting(nowMs: number): void {
    this.processAnimationFrame(nowMs);
  }

  pollGamepadForTesting(gamepads: readonly (GamepadLike | null | undefined)[]): void {
    this.gamepadController.setConfig(this.gamepadSettingsService.settings());
    this.applyGamepadSnapshot(this.gamepadController.poll(gamepads));
  }

  private pollGamepad(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }
    this.gamepadController.setConfig(this.gamepadSettingsService.settings());
    this.applyGamepadSnapshot(this.gamepadController.poll(navigator.getGamepads()));
  }

  private applyGamepadSnapshot(snap: GamepadSnapshot): void {
    this.gamepadSnapshot = snap;

    if (snap.connected !== this.gamepadConnected() || snap.label !== this.gamepadLabel()) {
      const syncMeta = () => {
        this.gamepadConnected.set(snap.connected);
        this.gamepadLabel.set(snap.label);
        if (!snap.connected) {
          this.isGamepadMode.set(false);
        }
      };
      if (NgZone.isInAngularZone()) {
        syncMeta();
      } else {
        this.ngZone.run(syncMeta);
      }
    }

    if (!snap.connected) {
      this.lastGamepadAimAngle = null;
      return;
    }

    if (snap.hasActivity && !this.isGamepadMode()) {
      if (NgZone.isInAngularZone()) {
        this.isGamepadMode.set(true);
      } else {
        this.ngZone.run(() => this.isGamepadMode.set(true));
      }
    }

    const currentPhase = this.engine.getState().phase;
    // Mientras el jugador esta asignando un boton en la vista de mando, no disparamos pausa/volver
    if (currentPhase === 'paused' && this.pauseSubView() === 'gamepad' && this.gamepadCaptureActive) {
      return;
    }
    if (snap.pausePressed && (currentPhase === 'playing' || currentPhase === 'paused')) {
      this.togglePause();
      return;
    }

    if (currentPhase === 'paused' && snap.backPressed) {
      if (this.pauseSubView() !== 'menu') {
        const nextSubView: PauseSubView =
          this.pauseSubView() === 'layout_editor' ? 'controls' : 'menu';
        const applySub = () => this.pauseSubView.set(nextSubView);
        if (NgZone.isInAngularZone()) {
          applySub();
        } else {
          this.ngZone.run(applySub);
        }
      } else {
        this.togglePause();
      }
      return;
    }

    if (currentPhase === 'playing') {
      if (snap.dashPressed) {
        this.input.dashRequested = true;
      }
      if (snap.reloadPressed) {
        this.input.reloadRequested = true;
      }
      if (snap.toggleAutoFirePressed) {
        this.toggleAutoFire();
      }
      return;
    }

    if (currentPhase === 'level_up') {
      if (this.levelUpCodexOpen() || this.mobilePreviewOpen()) {
        if (snap.backPressed) {
          const close = () => {
            this.levelUpCodexOpen.set(false);
            this.mobilePreviewOpen.set(false);
          };
          if (NgZone.isInAngularZone()) {
            close();
          } else {
            this.ngZone.run(close);
          }
        }
        return;
      }
      if (this.isModalInputBlocked()) {
        return;
      }
      if (snap.rerollPressed) {
        this.rerollUpgrades();
        return;
      }
      const options = this.pendingUpgrades();
      if (options.length > 0 && (snap.navLeftPressed || snap.navRightPressed)) {
        const currentId = this.inspectedLevelUpUpgradeId();
        const currentIdx = Math.max(
          0,
          options.findIndex((o) => o.upgradeId === currentId)
        );
        const delta = snap.navRightPressed ? 1 : -1;
        const nextIdx = (currentIdx + delta + options.length) % options.length;
        const nextUpgradeId = options[nextIdx]?.upgradeId;
        if (nextUpgradeId) {
          const applyInspect = () => this.inspectLevelUpOption(nextUpgradeId);
          if (NgZone.isInAngularZone()) {
            applyInspect();
          } else {
            this.ngZone.run(applyInspect);
          }
        }
        return;
      }
      if (snap.confirmPressed && options.length > 0) {
        const target = this.inspectedLevelUpOption() ?? options[0];
        this.chooseUpgrade(target.id);
      }
      return;
    }

    if (currentPhase === 'chest') {
      if (this.isModalInputBlocked()) {
        return;
      }
      const chestOptions = this.pendingChestOptions();
      if (chestOptions.length > 0) {
        if (snap.confirmPressed) {
          this.chooseChestOption(chestOptions[0].id);
        }
        return;
      }
      if (snap.confirmPressed || snap.backPressed) {
        this.closeChestModal();
      }
    }
  }

  private processAnimationFrame(now: number): void {
    this.pollGamepad();
    const currentPhase = this.engine.getState().phase;
    if (currentPhase !== 'playing') {
      // Congelar reloj y ventana de FPS mientras el juego está en pausa o modal (evita caída falsa de FPS al reanudar)
      this.lastTimestamp = null;
      this.simAccumulator = 0;
      this.fpsWindowStart = null;
      this.fpsFrames = 0;
      if (!this.renderedFrozenFrame) {
        this.renderCurrentFrame();
        this.renderedFrozenFrame = true;
      }
      if (this.modalInputLocked() && performance.now() >= this.modalUnlockAtMs) {
        this.ngZone.run(() => this.modalInputLocked.set(false));
      }
      return;
    }

    if (this.lastTimestamp === null) {
      this.lastTimestamp = now;
      this.fpsWindowStart = now;
      this.fpsFrames = 0;
      // Pintar inmediatamente el primer frame al reanudar desde un modal (evita 1 frame congelado)
      this.renderCurrentFrame();
      this.renderedFrozenFrame = false;
      return;
    }

    const frameDelta = Math.min(
      BALANCE_LIMITS.MAX_FRAME_DELTA_SECONDS,
      Math.max(0, (now - this.lastTimestamp) / 1000)
    );
    this.lastTimestamp = now;
    this.simAccumulator += frameDelta;
    this.renderedFrozenFrame = false;

    const fixedStep = BALANCE_LIMITS.FIXED_SIM_STEP_SECONDS;
    if (
      this.simAccumulator >= fixedStep - FIXED_STEP_VSYNC_EPSILON_SEC &&
      this.simAccumulator < fixedStep
    ) {
      this.simAccumulator = fixedStep;
    }

    let stepped = false;
    while (this.simAccumulator >= fixedStep && this.engine.getState().phase === 'playing') {
      this.syncInputForFrame();
      const sounds = this.engine.step(fixedStep, this.input);
      this.input.reloadRequested = false;
      this.input.dashRequested = false;
      this.simAccumulator -= fixedStep;
      stepped = true;

      for (let i = 0; i < sounds.length; i++) {
        this.sound.play(sounds[i]);
      }
    }

    // Renderizar cada frame de pantalla en playing (fluidez real en 60/120/144Hz + medición honesta de FPS pintados)
    this.renderCurrentFrame();
    if (stepped) {
      this.syncSignalsIfChanged(false, now);
    }

    if (this.fpsWindowStart === null) {
      this.fpsWindowStart = now;
    }
    this.fpsFrames += 1;
    const elapsedWindowMs = now - this.fpsWindowStart;
    if (elapsedWindowMs >= FPS_WINDOW_MS) {
      const measured = Math.round((this.fpsFrames * 1000) / elapsedWindowMs);
      this.fpsFrames = 0;
      this.fpsWindowStart = now;
      if (measured !== this.fps()) {
        this.ngZone.run(() => this.fps.set(measured));
      }
    }
  }

  private scheduleNextFrame(): void {
    this.rafId = requestAnimationFrame((now) => {
      this.processAnimationFrame(now);
      this.scheduleNextFrame();
    });
  }

  private syncInputForFrame(): void {
    this.syncDirectionalKeysFromHeld();
    const touchMove = this.touchController.getMoveVector();
    const hasTouchMove = touchMove.x !== 0 || touchMove.y !== 0;

    if (hasTouchMove) {
      this.input.analogX = touchMove.x;
      this.input.analogY = touchMove.y;
    } else if (this.gamepadSnapshot.moveX !== 0 || this.gamepadSnapshot.moveY !== 0) {
      this.input.analogX = this.gamepadSnapshot.moveX;
      this.input.analogY = this.gamepadSnapshot.moveY;
    } else {
      this.input.analogX = 0;
      this.input.analogY = 0;
    }

    if (this.isGamepadMode() && this.gamepadSnapshot.connected) {
      this.input.disableCameraLookAhead = false;
      if (this.gamepadSnapshot.aimActive && this.gamepadSnapshot.aimAngle !== null) {
        this.input.autoAim = false;
        this.input.aimAngle = this.gamepadSnapshot.aimAngle;
        this.lastGamepadAimAngle = this.gamepadSnapshot.aimAngle;
      } else if (this.gamepadSnapshot.fireTriggerHeld || this.autoFire()) {
        this.input.autoAim = true;
      } else if (this.lastGamepadAimAngle !== null) {
        this.input.autoAim = false;
        this.input.aimAngle = this.lastGamepadAimAngle;
      }
      this.input.firing =
        this.gamepadSnapshot.aimFiring || this.autoFire() || this.mousePressed;
      return;
    }

    if (this.isTouchMode()) {
      this.input.disableCameraLookAhead = true;
      const manualAim = this.touchController.getManualAimAngle();
      if (manualAim !== null) {
        this.input.autoAim = false;
        this.input.aimAngle = manualAim;
      } else {
        this.input.autoAim = true;
      }
      this.input.firing = this.autoFire() || this.touchController.isManualAimFiring();
    } else {
      this.input.disableCameraLookAhead = false;
      this.input.autoAim = false;
      this.recomputeAimAngle();
      this.input.firing = this.mousePressed || this.autoFire();
    }
  }

  private renderCurrentFrame(): void {
    if (!this.ctx) return;
    const stats = this.engine.getCombatStats();
    renderDawnFrame(
      this.ctx,
      {
        width: this.viewportWidth,
        height: this.viewportHeight,
        mouseX: this.mouseX,
        mouseY: this.mouseY,
        lightRadius: stats.lightRadius,
        isTouchMode: this.isTouchMode(),
        isGamepadMode: this.isGamepadMode(),
        touchOverlay: this.touchController.getOverlayState(),
        aimSpreadRad: stats.spreadRad,
        dashMaxCooldown: stats.dashCooldown
      },
      this.engine.getState()
    );
  }

  private resetHudSignatures(): void {
    this.lastCriticalHudSignature = '';
    this.lastCombatHudSignature = '';
    this.lastBuildSignature = '';
    this.lastPendingSignature = '';
    this.lastPendingChestSignature = '';
    this.lastHudSyncMs = 0;
  }

  private computeBuildSignature(): string {
    const p = this.engine.getState().player;
    let sig = `${p.weaponId}|`;
    for (const id in p.upgrades) {
      const lvl = p.upgrades[id as UpgradeId] ?? 0;
      if (lvl > 0) {
        sig += `${id}:${lvl},`;
      }
    }
    return `${sig}|${p.synergies.join(',')}|${p.bossTomes.join(',')}`;
  }

  private syncSignalsIfChanged(force: boolean, nowMs = performance.now()): void {
    const state = this.engine.getState();
    const p = state.player;
    const sec = Math.ceil(state.remainingSeconds);
    const pendingSignature = state.pendingUpgrades.map((u) => u.id).join(',');
    const pendingChestSignature = state.pendingChestOptions.map((c) => c.id).join(',');

    const criticalSignature = [
      state.phase,
      sec,
      p.hearts,
      p.maxHearts,
      p.isReloading ? 1 : 0,
      p.level,
      p.rerollsLeft,
      (p.upgrades.holy_shield ?? 0) > 0 ? 1 : 0,
      p.holyShieldReady ? 1 : 0,
      Math.ceil(p.holyShieldCooldown),
      p.dashCharges,
      p.dashMaxCharges,
      Math.ceil(p.dashCooldown),
      p.heroId,
      p.eclipseForm,
      Math.floor(p.eclipseVow / 5),
      p.eclipseVowArmed ? 1 : 0,
      p.eclipseUnionTimer > 0 ? Math.ceil(p.eclipseUnionTimer) : 0,
      state.enemies.some((e) => e.isBoss && e.hp > 0) ? 1 : 0,
      p.empoweredMagShots > 0 ? 1 : 0,
      state.lastSynergyBanner ?? '',
      pendingSignature,
      pendingChestSignature
    ].join('|');

    const combatSignature = `${p.ammo}|${p.maxAmmo}|${p.xp}|${p.xpToNext}|${p.kills}|${p.gold}`;

    if (!force) {
      const criticalChanged = criticalSignature !== this.lastCriticalHudSignature;
      if (!criticalChanged) {
        if (combatSignature === this.lastCombatHudSignature) {
          return;
        }
        if (nowMs - this.lastHudSyncMs < HUD_COMBAT_SYNC_INTERVAL_MS) {
          return;
        }
      }
    }

    this.lastCriticalHudSignature = criticalSignature;
    this.lastCombatHudSignature = combatSignature;
    this.lastHudSyncMs = nowMs;

    const buildSignature = this.computeBuildSignature();
    const buildChanged = force || buildSignature !== this.lastBuildSignature;
    if (buildChanged) {
      this.lastBuildSignature = buildSignature;
    }

    const pendingChanged = force || pendingSignature !== this.lastPendingSignature;
    if (pendingChanged) {
      this.lastPendingSignature = pendingSignature;
    }

    const pendingChestChanged = force || pendingChestSignature !== this.lastPendingChestSignature;
    if (pendingChestChanged) {
      this.lastPendingChestSignature = pendingChestSignature;
    }

    const phaseChanged = this.lastObservedPhase !== state.phase;
    const enteringGuardedModal =
      (state.phase === 'level_up' || state.phase === 'chest') && phaseChanged;
    this.lastObservedPhase = state.phase;

    if (phaseChanged) {
      if (state.phase === 'playing') {
        this.music.setMode('combat');
      } else if (state.phase === 'paused' || state.phase === 'level_up' || state.phase === 'chest') {
        this.music.setMode('ducked');
      } else {
        this.music.setMode('menu');
      }
    }

    if (enteringGuardedModal) {
      this.modalUnlockAtMs = performance.now() + MODAL_INPUT_GUARD_MS;
      // Limpiar inmediatamente puntero/joystick táctil al aparecer el modal (conservando teclas físicas WASD)
      this.clearTransientPointerInput();
      this.blurActiveElement();
    }

    const guardActive =
      (state.phase === 'level_up' || state.phase === 'chest') &&
      performance.now() < this.modalUnlockAtMs;

    const apply = (): void => {
      this.phase.set(state.phase);
      if (state.phase !== 'level_up' && (this.levelUpCodexOpen() || this.mobilePreviewOpen())) {
        this.levelUpCodexOpen.set(false);
        this.mobilePreviewOpen.set(false);
        this._inspectedLevelUpId.set(null);
      }
      this.modalInputLocked.set(guardActive);
      this.remainingSeconds.set(state.remainingSeconds);
      this.hearts.set(p.hearts);
      this.maxHearts.set(p.maxHearts);
      this.ammo.set(p.ammo);
      this.maxAmmo.set(p.maxAmmo);
      this.isReloading.set(p.isReloading);
      this.rerollsLeft.set(p.rerollsLeft);
      this.hasHolyShield.set((p.upgrades.holy_shield ?? 0) > 0);
      this.holyShieldReady.set(p.holyShieldReady);
      this.holyShieldCooldownSec.set(Math.ceil(p.holyShieldCooldown));
      this.dashCharges.set(p.dashCharges);
      this.dashMaxCharges.set(p.dashMaxCharges);
      this.dashCooldownSec.set(Math.ceil(p.dashCooldown));
      const isEclipse = p.heroId === 'eclipse';
      this.isEclipseHero.set(isEclipse);
      if (isEclipse) {
        if (p.eclipseUnionTimer > 0) {
          this.eclipseLabel.set(`UNIÓN ${p.eclipseUnionTimer.toFixed(1)}s`);
          this.eclipseHighlight.set(true);
        } else if (p.eclipseVowArmed) {
          this.eclipseLabel.set('VOTO 100 · DASH');
          this.eclipseHighlight.set(true);
        } else {
          const who = p.eclipseForm === 'angel' ? 'AUREL' : 'VÉSPERA';
          this.eclipseLabel.set(`${who} · ${Math.round(p.eclipseVow)}%`);
          this.eclipseHighlight.set(false);
        }
      }
      const liveBoss = state.enemies.find((e) => e.isBoss && e.hp > 0);
      if (liveBoss) {
        const def = BOSS_DEFINITIONS_BY_ID[liveBoss.bossArchetype ?? 'abyssal_watcher'];
        this.activeBossName.set(def.name);
        this.activeBossHpPct.set(
          Math.max(0, Math.min(100, Math.round((liveBoss.hp / Math.max(1, liveBoss.maxHp)) * 100)))
        );
        this.activeBossPhase.set(liveBoss.bossPhase ?? 1);
        this.activeBossVulnerable.set((liveBoss.bossPunishTimer ?? 0) > 0);
      } else {
        this.activeBossName.set(null);
      }
      this.empoweredMagShots.set(p.empoweredMagShots);
      this.xp.set(p.xp);
      this.xpToNext.set(p.xpToNext);
      this.level.set(p.level);
      this.kills.set(p.kills);
      this.gold.set(p.gold);
      this.lastChestReward.set(state.lastChestReward);
      this.synergyBanner.set(state.lastSynergyBanner);

      if (pendingChanged) {
        this.pendingUpgrades.set(state.pendingUpgrades);
      }

      if (pendingChestChanged) {
        this.pendingChestOptions.set(state.pendingChestOptions);
      }

      // Solo reconstruir chips ligeros y marcar buildVersion (el códice pesado es computed() 100% lazy)
      if (buildChanged) {
        const weaponDef = WEAPON_CATALOG[p.weaponId];
        this.weaponName.set(weaponDef.name);
        this.currentWeapon.set(weaponDef);
        this.buildVersion.update((v) => v + 1);

        const chips: ActiveUpgradeChip[] = [];
        for (const [id, lvl] of Object.entries(p.upgrades) as [UpgradeId, number][]) {
          if (!lvl) continue;
          const def = UPGRADE_CATALOG[id];
          chips.push({ id, tag: def.tag, name: def.name, level: lvl, accent: def.accent });
        }
        this.activeUpgrades.set(chips);
      }
    };

    if (NgZone.isInAngularZone()) {
      apply();
    } else {
      this.ngZone.run(apply);
    }
  }

  private recomputeAimAngle(): void {
    const state = this.engine.getState();
    const heroScreenX = state.player.x - (state.cameraX - this.viewportWidth / 2);
    const heroScreenY = state.player.y - (state.cameraY - this.viewportHeight / 2);
    this.input.aimAngle = Math.atan2(this.mouseY - heroScreenY, this.mouseX - heroScreenX);
  }

  private isModalInputBlocked(): boolean {
    if (this.modalUnlockAtMs <= 0) {
      return false;
    }
    if (performance.now() < this.modalUnlockAtMs) {
      return true;
    }
    if (this.modalInputLocked()) {
      const unlock = () => this.modalInputLocked.set(false);
      if (NgZone.isInAngularZone()) {
        unlock();
      } else {
        this.ngZone.run(unlock);
      }
    }
    return false;
  }

  private syncDirectionalKeysFromHeld(): void {
    let up = false;
    let down = false;
    let left = false;
    let right = false;

    for (const token of this.heldDirectionKeys) {
      const axis = normalizeDirectionKey(token);
      if (axis === 'up') up = true;
      if (axis === 'down') down = true;
      if (axis === 'left') left = true;
      if (axis === 'right') right = true;
    }

    this.input.up = up;
    this.input.down = down;
    this.input.left = left;
    this.input.right = right;
  }

  private blurActiveElement(): void {
    if (typeof document === 'undefined') return;
    const active = document.activeElement as HTMLElement | null;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
  }

  private clearTransientPointerInput(): void {
    this.input.analogX = 0;
    this.input.analogY = 0;
    this.mousePressed = false;
    this.touchController.reset();
    this.input.firing = this.autoFire();
    this.input.reloadRequested = false;
    this.input.dashRequested = false;
  }

  private clearAllInput(): void {
    this.heldDirectionKeys.clear();
    this.input.up = false;
    this.input.down = false;
    this.input.left = false;
    this.input.right = false;
    this.clearTransientPointerInput();
  }
}
