import { Injectable, signal } from '@angular/core';
import { GameSoundEvent } from '../models/game.models';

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
  readonly muted = signal(false);

  toggleMute(): void {
    this.muted.update((v) => !v);
  }

  play(event: GameSoundEvent): void {
    if (this.muted() || typeof window === 'undefined') {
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
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(volume, startTime);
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
}
