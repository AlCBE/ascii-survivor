import { Injectable, effect, inject, signal } from '@angular/core';
import { ChiptuneSoundService } from './chiptune-sound.service';

export type MusicMode = 'menu' | 'combat' | 'ducked';

export const MUSIC_CONFIG = {
  TRACK_URL: '/assets/audio/game-theme.mp3',
  STORAGE_KEY: 'ascii_survivor_music_v1',
  DEFAULT_VOLUME: 0.38,
  INTRO_START_SECONDS: 0,
  LOOP_START_SECONDS: 11.0,
  LOOP_END_SECONDS: 266.0,
  CROSSFADE_SECONDS: 2.0,
  MENU_PLAYBACK_RATE: 0.78,
  MENU_FILTER_HZ: 680,
  MENU_GAIN_FACTOR: 0.55,
  MENU_REVERB_WET: 0.28,
  DUCKED_FILTER_HZ: 950,
  DUCKED_GAIN_FACTOR: 0.42,
  COMBAT_FILTER_HZ: 20000,
  COMBAT_GAIN_FACTOR: 1.0,
  COMBAT_REVERB_WET: 0.0,
  REVERB_SECONDS: 1.8
} as const;

interface StoredMusicSettings {
  muted: boolean;
  volume: number;
}

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAtCtx: number;
  startOffset: number;
  rateAtStart: number;
}

export interface LoopWindow {
  readonly loopStart: number;
  readonly loopEnd: number;
  readonly crossfade: number;
}

/**
 * Calcula una ventana de crossfade segura incluso si se usa un buffer más corto (ej. tests).
 */
export function resolveSafeLoopWindow(durationSeconds: number): LoopWindow {
  const safeDur = Math.max(0.2, durationSeconds);
  const loopEnd = Math.min(MUSIC_CONFIG.LOOP_END_SECONDS, Math.max(0.15, safeDur - 0.1));
  const loopStart =
    MUSIC_CONFIG.LOOP_START_SECONDS < loopEnd - 1.0 ? MUSIC_CONFIG.LOOP_START_SECONDS : 0;
  const maxFade = Math.max(0.05, (loopEnd - loopStart) * 0.25);
  const crossfade = Math.min(MUSIC_CONFIG.CROSSFADE_SECONDS, maxFade);
  return { loopStart, loopEnd, crossfade };
}

/**
 * Resuelve los parámetros psicoacústicos de cada modo sobre la misma pista:
 * - menu: versión ralentizada (0.78×), filtro cálido 680 Hz y reverb de catedral (serena y gótica).
 * - combat: energía completa (1.00×), espectro abierto (20 kHz) y mezcla limpia sin reverb.
 * - ducked: pausa / cartas (1.00×), filtro 950 Hz y -58% volumen estilo Hades / 20MTD.
 */
export function resolveMusicModeProfile(mode: MusicMode): {
  playbackRate: number;
  filterHz: number;
  gainFactor: number;
  reverbWet: number;
  transitionTau: number;
} {
  if (mode === 'menu') {
    return {
      playbackRate: MUSIC_CONFIG.MENU_PLAYBACK_RATE,
      filterHz: MUSIC_CONFIG.MENU_FILTER_HZ,
      gainFactor: MUSIC_CONFIG.MENU_GAIN_FACTOR,
      reverbWet: MUSIC_CONFIG.MENU_REVERB_WET,
      transitionTau: 0.45
    };
  }
  if (mode === 'ducked') {
    return {
      playbackRate: 1.0,
      filterHz: MUSIC_CONFIG.DUCKED_FILTER_HZ,
      gainFactor: MUSIC_CONFIG.DUCKED_GAIN_FACTOR,
      reverbWet: 0.08,
      transitionTau: 0.16
    };
  }
  return {
    playbackRate: 1.0,
    filterHz: MUSIC_CONFIG.COMBAT_FILTER_HZ,
    gainFactor: MUSIC_CONFIG.COMBAT_GAIN_FACTOR,
    reverbWet: MUSIC_CONFIG.COMBAT_REVERB_WET,
    transitionTau: 0.32
  };
}

/**
 * Servicio adaptativo de música con Web Audio API:
 * - Carga única y perezosa del MP3 tras interacción del usuario (respeta autoplay móvil/PC).
 * - Bucle continuo con crossfade equal-power (`04:26 → 00:11`), sin saltos VBR ni cola de silencio.
 * - Transición fluida entre menú ralentizado con reverb de catedral, combate pleno y modales atenuados.
 */
@Injectable({ providedIn: 'root' })
export class MusicService {
  private readonly sfx = inject(ChiptuneSoundService);
  private readonly initial = this.loadSettings();

  readonly mode = signal<MusicMode>('menu');
  readonly volume = signal<number>(this.initial.volume);
  readonly muted = signal<boolean>(this.initial.muted);

  private audioCtx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private loadPromise: Promise<void> | null = null;
  private unlocked = false;

  private filterNode: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private masterGain: GainNode | null = null;

  private currentVoice: ActiveVoice | null = null;
  private fadingVoices: ActiveVoice[] = [];
  private crossfadeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Reaccionar al silencio global sin perder el nivel elegido de música
    effect(() => {
      const globalMuted = this.sfx.muted();
      const musicMuted = this.muted();
      const vol = this.volume();
      this.applyMasterGain(globalMuted || musicMuted ? 0 : vol);
    });
  }

  setMode(mode: MusicMode): void {
    const prev = this.mode();
    this.mode.set(mode);
    if (!this.audioCtx || !this.filterNode) {
      return;
    }
    this.applyModeProfile(mode);
    if (prev !== mode && this.currentVoice) {
      this.rebaseCurrentVoiceRate(resolveMusicModeProfile(mode).playbackRate);
      this.scheduleNextCrossfade();
    }
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : MUSIC_CONFIG.DEFAULT_VOLUME));
    this.volume.set(Number(clamped.toFixed(2)));
    if (clamped > 0 && this.muted()) {
      this.muted.set(false);
    }
    this.saveSettings();
    this.applyMasterGain(this.sfx.muted() || this.muted() ? 0 : this.volume());
  }

  toggleMute(): void {
    this.muted.update((v) => !v);
    this.saveSettings();
    this.applyMasterGain(this.sfx.muted() || this.muted() ? 0 : this.volume());
  }

  setMuted(muted: boolean): void {
    this.muted.set(muted);
    this.saveSettings();
    this.applyMasterGain(this.sfx.muted() || this.muted() ? 0 : this.volume());
  }

  /**
   * Debe invocarse dentro de un gesto real del usuario (click / touch / tecla)
   * para desbloquear Web Audio en Chrome, Safari, Android e iOS.
   */
  unlock(): void {
    if (typeof window === 'undefined' || !window.AudioContext) {
      return;
    }
    this.unlocked = true;
    try {
      this.ensureAudioGraph();
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      this.ensureLoadedAndPlaying();
    } catch {
      // Ignorar silenciosamente si el navegador restringe Web Audio
    }
  }

  stop(): void {
    this.clearCrossfadeTimer();
    this.stopVoice(this.currentVoice);
    this.currentVoice = null;
    for (const v of this.fadingVoices) {
      this.stopVoice(v);
    }
    this.fadingVoices = [];
  }

  private ensureAudioGraph(): void {
    if (this.audioCtx) {
      return;
    }
    const ctx = new window.AudioContext();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = resolveMusicModeProfile(this.mode()).filterHz;
    filter.Q.value = 0.7;

    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const master = ctx.createGain();

    const profile = resolveMusicModeProfile(this.mode());
    dry.gain.value = 1;
    wet.gain.value = profile.reverbWet;
    master.gain.value =
      this.sfx.muted() || this.muted() ? 0 : this.volume() * profile.gainFactor;

    filter.connect(dry);
    dry.connect(master);

    if (typeof ctx.createConvolver === 'function') {
      try {
        const convolver = ctx.createConvolver();
        convolver.buffer = this.createCathedralImpulse(ctx);
        filter.connect(convolver);
        convolver.connect(wet);
        wet.connect(master);
      } catch {
        // Fallback seco si el navegador no soporta ConvolverNode
      }
    }

    master.connect(ctx.destination);
    this.audioCtx = ctx;
    this.filterNode = filter;
    this.dryGain = dry;
    this.wetGain = wet;
    this.masterGain = master;
  }

  private ensureLoadedAndPlaying(): void {
    if (this.buffer) {
      if (!this.currentVoice) {
        this.startVoice(MUSIC_CONFIG.INTRO_START_SECONDS, 0.25);
      }
      return;
    }
    if (this.loadPromise || typeof fetch !== 'function') {
      return;
    }
    this.loadPromise = fetch(MUSIC_CONFIG.TRACK_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => (this.audioCtx ? this.audioCtx.decodeAudioData(data) : Promise.reject(new Error('no ctx'))))
      .then((decoded) => {
        this.buffer = decoded;
        if (this.unlocked && !this.currentVoice) {
          this.startVoice(MUSIC_CONFIG.INTRO_START_SECONDS, 0.35);
        }
      })
      .catch(() => {
        this.loadPromise = null;
      });
  }

  private startVoice(offsetSeconds: number, fadeInSeconds: number): void {
    if (!this.audioCtx || !this.buffer || !this.filterNode) {
      return;
    }
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const rate = resolveMusicModeProfile(this.mode()).playbackRate;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();

    source.buffer = this.buffer;
    source.playbackRate.setValueAtTime(rate, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1.0, now + Math.max(0.05, fadeInSeconds));

    source.connect(gain);
    gain.connect(this.filterNode);

    const safeOffset = Math.max(0, Math.min(Math.max(0, this.buffer.duration - 0.1), offsetSeconds));
    source.start(now, safeOffset);

    this.currentVoice = {
      source,
      gain,
      startedAtCtx: now,
      startOffset: safeOffset,
      rateAtStart: rate
    };
    this.applyModeProfile(this.mode());
    this.scheduleNextCrossfade();
  }

  private triggerCrossfade(): void {
    if (!this.audioCtx || !this.buffer || !this.filterNode || !this.currentVoice) {
      return;
    }
    const { loopStart, crossfade } = resolveSafeLoopWindow(this.buffer.duration);
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const rate = resolveMusicModeProfile(this.mode()).playbackRate;

    // Equal-power fade out en la voz saliente
    const outgoing = this.currentVoice;
    outgoing.gain.gain.cancelScheduledValues(now);
    const outCurve = new Float32Array(16);
    const inCurve = new Float32Array(16);
    for (let i = 0; i < 16; i++) {
      const p = i / 15;
      outCurve[i] = Math.cos(p * Math.PI * 0.5);
      inCurve[i] = Math.sin(p * Math.PI * 0.5);
    }
    outgoing.gain.gain.setValueCurveAtTime(outCurve, now, crossfade);
    try {
      outgoing.source.stop(now + crossfade + 0.08);
    } catch {
      // Ignorar si ya terminó
    }
    outgoing.source.onended = () => {
      outgoing.source.disconnect();
      outgoing.gain.disconnect();
      this.fadingVoices = this.fadingVoices.filter((v) => v !== outgoing);
    };
    this.fadingVoices.push(outgoing);

    // Nueva voz entrando en el drop (00:11)
    const nextSource = ctx.createBufferSource();
    const nextGain = ctx.createGain();
    nextSource.buffer = this.buffer;
    nextSource.playbackRate.setValueAtTime(rate, now);
    nextGain.gain.setValueCurveAtTime(inCurve, now, crossfade);
    nextSource.connect(nextGain);
    nextGain.connect(this.filterNode);
    nextSource.start(now, loopStart);

    this.currentVoice = {
      source: nextSource,
      gain: nextGain,
      startedAtCtx: now,
      startOffset: loopStart,
      rateAtStart: rate
    };
    this.scheduleNextCrossfade();
  }

  private scheduleNextCrossfade(): void {
    this.clearCrossfadeTimer();
    if (!this.audioCtx || !this.buffer || !this.currentVoice) {
      return;
    }
    const { loopEnd, crossfade } = resolveSafeLoopWindow(this.buffer.duration);
    const rate = Math.max(0.25, this.currentVoice.rateAtStart);
    const elapsedTrackSec =
      (this.audioCtx.currentTime - this.currentVoice.startedAtCtx) * this.currentVoice.rateAtStart;
    const currentOffset = this.currentVoice.startOffset + elapsedTrackSec;
    const trackRemaining = loopEnd - crossfade - currentOffset;
    const realDelayMs = Math.max(60, (trackRemaining / rate) * 1000);

    this.crossfadeTimer = setTimeout(() => {
      this.triggerCrossfade();
    }, realDelayMs);
  }

  private rebaseCurrentVoiceRate(newRate: number): void {
    if (!this.audioCtx || !this.currentVoice) {
      return;
    }
    const now = this.audioCtx.currentTime;
    const voice = this.currentVoice;
    const currentOffset = voice.startOffset + (now - voice.startedAtCtx) * voice.rateAtStart;
    voice.startOffset = currentOffset;
    voice.startedAtCtx = now;
    voice.rateAtStart = newRate;
    voice.source.playbackRate.setTargetAtTime(newRate, now, 0.28);
  }

  private applyModeProfile(mode: MusicMode): void {
    if (!this.audioCtx || !this.filterNode || !this.wetGain || !this.masterGain) {
      return;
    }
    const now = this.audioCtx.currentTime;
    const p = resolveMusicModeProfile(mode);
    this.filterNode.frequency.setTargetAtTime(p.filterHz, now, p.transitionTau);
    this.wetGain.gain.setTargetAtTime(p.reverbWet, now, p.transitionTau);
    const targetMaster = this.sfx.muted() || this.muted() ? 0 : this.volume() * p.gainFactor;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, p.transitionTau);
  }

  private applyMasterGain(baseVolume: number): void {
    if (!this.audioCtx || !this.masterGain) {
      return;
    }
    const p = resolveMusicModeProfile(this.mode());
    this.masterGain.gain.setTargetAtTime(baseVolume * p.gainFactor, this.audioCtx.currentTime, 0.08);
  }

  private createCathedralImpulse(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * MUSIC_CONFIG.REVERB_SECONDS);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    // PRNG determinista (LCG) para no depender de Math.random
    let seed = 0x51a7c3;
    const nextSigned = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 0xffffffff) * 2 - 1;
    };
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.6);
        data[i] = nextSigned() * decay * 0.45;
      }
    }
    return impulse;
  }

  private stopVoice(voice: ActiveVoice | null): void {
    if (!voice) return;
    try {
      voice.source.onended = null;
      voice.source.stop();
    } catch {
      // Ignorar si ya fue detenida
    }
    try {
      voice.source.disconnect();
      voice.gain.disconnect();
    } catch {
      // Ignorar si ya fue desconectada
    }
  }

  private clearCrossfadeTimer(): void {
    if (this.crossfadeTimer !== null) {
      clearTimeout(this.crossfadeTimer);
      this.crossfadeTimer = null;
    }
  }

  private loadSettings(): StoredMusicSettings {
    if (typeof localStorage === 'undefined') {
      return { muted: false, volume: MUSIC_CONFIG.DEFAULT_VOLUME };
    }
    try {
      const raw = localStorage.getItem(MUSIC_CONFIG.STORAGE_KEY);
      if (!raw) return { muted: false, volume: MUSIC_CONFIG.DEFAULT_VOLUME };
      const parsed = JSON.parse(raw) as Partial<StoredMusicSettings>;
      const vol =
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : MUSIC_CONFIG.DEFAULT_VOLUME;
      return { muted: parsed.muted === true, volume: Number(vol.toFixed(2)) };
    } catch {
      return { muted: false, volume: MUSIC_CONFIG.DEFAULT_VOLUME };
    }
  }

  private saveSettings(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        MUSIC_CONFIG.STORAGE_KEY,
        JSON.stringify({ muted: this.muted(), volume: this.volume() })
      );
    } catch {
      // Ignorar si el almacenamiento no está disponible
    }
  }
}
