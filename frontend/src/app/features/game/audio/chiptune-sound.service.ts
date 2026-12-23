import { Injectable, signal } from '@angular/core';
import { GameSoundEvent } from '../models/game.models';

const AUDIO_STORAGE_KEY = 'ascii_survivor_audio_v1';

interface StoredAudioSettings {
  muted: boolean;
  volume: number;
}

const MIN_INTERVAL_MS: Partial<Record<GameSoundEvent, number>> = {
  shoot: 55,
  hit: 75,
  gem: 60,
  lightning: 95,
  blast: 95
};

@Injectable({ providedIn: 'root' })
export class ChiptuneSoundService {
  private audioCtx: AudioContext | null = null;
  private readonly lastPlayedAt = new Map<GameSoundEvent, number>();
  private readonly initial = this.loadSettings();
  readonly muted = signal(this.initial.muted);
  readonly volume = signal(this.initial.volume);

  toggleMute(): void {
    this.muted.update((v) => !v);
    this.saveSettings();
  }

  setMuted(muted: boolean): void {
    this.muted.set(muted);
    this.saveSettings();
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.8));
    this.volume.set(Number(clamped.toFixed(2)));
    if (clamped > 0 && this.muted()) {
      this.muted.set(false);
    }
    this.saveSettings();
  }

  play(event: GameSoundEvent): void {
    if (this.muted() || this.volume() <= 0 || typeof window === 'undefined') {
      return;
    }

    const minGap = MIN_INTERVAL_MS[event] ?? 0;
    const nowMs = performance.now();
    const prevMs = this.lastPlayedAt.get(event) ?? 0;
    if (minGap > 0 && nowMs - prevMs < minGap) {
      return;
    }
    this.lastPlayedAt.set(event, nowMs);

    const AudioCtx = window.AudioContext;
    if (!AudioCtx) {
      return;
    }

    try {
      this.audioCtx ??= new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      this.triggerTone(this.audioCtx, event);
    } catch {
      // Ignorar si el navegador bloquea audio antes de interacción
    }
  }

  private triggerTone(ctx: AudioContext, event: GameSoundEvent): void {
    const now = ctx.currentTime;
    switch (event) {
      case 'shoot':
        this.beep(ctx, 320, 0.04, 'triangle', 0.045, now);
        break;
      case 'reload_done':
        this.beep(ctx, 440, 0.05, 'square', 0.05, now);
        this.beep(ctx, 660, 0.07, 'square', 0.055, now + 0.05);
        break;
      case 'hit':
        this.beep(ctx, 190, 0.035, 'square', 0.04, now);
        break;
      case 'lightning':
        this.beep(ctx, 880, 0.07, 'sawtooth', 0.055, now);
        break;
      case 'blast':
        this.beep(ctx, 110, 0.14, 'sawtooth', 0.075, now);
        break;
      case 'gem':
        this.beep(ctx, 680, 0.045, 'triangle', 0.05, now);
        break;
      case 'hurt':
        this.beep(ctx, 130, 0.14, 'sawtooth', 0.08, now);
        break;
      case 'level_up':
        this.beep(ctx, 523, 0.07, 'square', 0.065, now);
        this.beep(ctx, 659, 0.07, 'square', 0.065, now + 0.07);
        this.beep(ctx, 784, 0.14, 'square', 0.075, now + 0.14);
        break;
      case 'chest':
      case 'victory':
        this.beep(ctx, 587, 0.08, 'square', 0.075, now);
        this.beep(ctx, 784, 0.08, 'square', 0.075, now + 0.08);
        this.beep(ctx, 1046, 0.2, 'square', 0.08, now + 0.16);
        break;
      case 'game_over':
        this.beep(ctx, 310, 0.14, 'sawtooth', 0.075, now);
        this.beep(ctx, 220, 0.16, 'sawtooth', 0.075, now + 0.15);
        this.beep(ctx, 145, 0.28, 'sawtooth', 0.08, now + 0.32);
        break;
    }
  }

  private beep(
    ctx: AudioContext,
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const master = this.volume();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(Math.max(0.001, volume * master), startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  private loadSettings(): StoredAudioSettings {
    if (typeof localStorage === 'undefined') {
      return { muted: false, volume: 0.8 };
    }
    try {
      const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return { muted: false, volume: 0.8 };
      const parsed = JSON.parse(raw) as Partial<StoredAudioSettings>;
      const vol = typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : 0.8;
      return { muted: parsed.muted === true, volume: Number(vol.toFixed(2)) };
    } catch {
      return { muted: false, volume: 0.8 };
    }
  }

  private saveSettings(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        AUDIO_STORAGE_KEY,
        JSON.stringify({ muted: this.muted(), volume: this.volume() })
      );
    } catch {
      // Ignorar si el almacenamiento no está disponible
    }
  }
}
