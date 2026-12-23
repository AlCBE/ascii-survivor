import { TestBed } from '@angular/core/testing';
import { ChiptuneSoundService } from './chiptune-sound.service';
import {
  MUSIC_CONFIG,
  MusicService,
  resolveMusicModeProfile,
  resolveSafeLoopWindow
} from './music.service';

function createFakeAudioEnv() {
  const makeParam = (initial = 0) => {
    const p = {
      value: initial,
      setValueAtTime: vi.fn((v: number) => {
        p.value = v;
      }),
      setTargetAtTime: vi.fn((v: number) => {
        p.value = v;
      }),
      linearRampToValueAtTime: vi.fn((v: number) => {
        p.value = v;
      }),
      setValueCurveAtTime: vi.fn(),
      cancelScheduledValues: vi.fn()
    };
    return p;
  };
  const createdSources: {
    buffer: unknown;
    playbackRate: ReturnType<typeof makeParam>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    onended: (() => void) | null;
  }[] = [];
  const createdGains: {
    gain: ReturnType<typeof makeParam>;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }[] = [];
  const filterFreq = makeParam(680);

  class FakeAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;
    sampleRate = 48000;
    destination = {};
    resume = vi.fn(() => Promise.resolve());
    createBiquadFilter = () => ({
      type: 'lowpass',
      frequency: filterFreq,
      Q: makeParam(0.7),
      connect: vi.fn()
    });
    createGain = () => {
      const g = { gain: makeParam(1), connect: vi.fn(), disconnect: vi.fn() };
      createdGains.push(g);
      return g;
    };
    createConvolver = () => ({ buffer: null as unknown, connect: vi.fn() });
    createBuffer = (_ch: number, len: number) => ({
      duration: len / 48000,
      getChannelData: () => new Float32Array(len)
    });
    createBufferSource = () => {
      const src = {
        buffer: null as unknown,
        playbackRate: makeParam(1),
        start: vi.fn(),
        stop: vi.fn(),
        connect: vi.fn(),
        disconnect: vi.fn(),
        onended: null as (() => void) | null
      };
      createdSources.push(src);
      return src;
    };
    decodeAudioData = vi.fn(async () => ({ duration: 280.08 }));
  }

  return { FakeAudioContext, createdSources, createdGains, filterFreq };
}

describe('MusicService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('resolveSafeLoopWindow_PistaCompletaYPistaCorta_CalculaVentanaSegura', () => {
    // Arrange & Act
    const full = resolveSafeLoopWindow(280.08);
    const short = resolveSafeLoopWindow(6.0);

    // Assert
    expect(full.loopStart).toBe(MUSIC_CONFIG.LOOP_START_SECONDS);
    expect(full.loopEnd).toBe(MUSIC_CONFIG.LOOP_END_SECONDS);
    expect(full.crossfade).toBe(MUSIC_CONFIG.CROSSFADE_SECONDS);

    expect(short.loopStart).toBe(0);
    expect(short.loopEnd).toBeLessThan(6.0);
    expect(short.crossfade).toBeGreaterThan(0);
    expect(short.crossfade).toBeLessThan(short.loopEnd);
  });

  it('resolveMusicModeProfile_MenuCombateYDucked_AplicaLentoConReverbYPleno', () => {
    // Arrange & Act
    const menu = resolveMusicModeProfile('menu');
    const combat = resolveMusicModeProfile('combat');
    const ducked = resolveMusicModeProfile('ducked');

    // Assert
    expect(menu.playbackRate).toBeLessThan(combat.playbackRate);
    expect(menu.filterHz).toBeLessThan(ducked.filterHz);
    expect(ducked.filterHz).toBeLessThan(combat.filterHz);
    expect(menu.reverbWet).toBeGreaterThan(0);
    expect(combat.reverbWet).toBe(0);
    expect(ducked.gainFactor).toBeLessThan(combat.gainFactor);
  });

  it('setVolumeYToggleMute_PersisteEnLocalStorageYRecortaRango', () => {
    // Arrange
    const service = TestBed.inject(MusicService);
    expect(service.volume()).toBe(MUSIC_CONFIG.DEFAULT_VOLUME);
    expect(service.muted()).toBe(false);

    // Act
    service.setMuted(true);
    service.setVolume(1.8);
    const afterHigh = service.volume();
    const unmutedAfterVol = service.muted();
    service.setVolume(0.5);
    service.toggleMute();

    const stored = JSON.parse(localStorage.getItem(MUSIC_CONFIG.STORAGE_KEY) ?? '{}');

    // Assert
    expect(afterHigh).toBe(1);
    expect(unmutedAfterVol).toBe(false);
    expect(stored.volume).toBe(0.5);
    expect(stored.muted).toBe(true);
  });

  it('setModeYUnlock_SinWebAudio_NoLanzaErroresYActualizaSenal', () => {
    // Arrange
    const service = TestBed.inject(MusicService);

    // Act & Assert
    expect(() => service.setMode('combat')).not.toThrow();
    expect(service.mode()).toBe('combat');
    expect(() => service.setMode('ducked')).not.toThrow();
    expect(service.mode()).toBe('ducked');
    expect(() => service.unlock()).not.toThrow();
    expect(() => service.stop()).not.toThrow();
  });

  it('unlockYCrossfadeYModos_ConWebAudioSimulado_IniciaEnIntroYHaceLoopAlDropSinSaltos', async () => {
    // Arrange
    vi.useFakeTimers();
    const env = createFakeAudioEnv();
    vi.stubGlobal('AudioContext', env.FakeAudioContext);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => new ArrayBuffer(16)
      }))
    );

    const sfx = TestBed.inject(ChiptuneSoundService);
    const service = TestBed.inject(MusicService);

    // Act 1: desbloquear en modo menú (0.78×, 680 Hz, intro 0.0s)
    service.setMode('menu');
    service.unlock();
    await vi.advanceTimersByTimeAsync(10);

    // Assert 1: 1ra voz arranca en 0.0s con rate lento de menú
    expect(env.createdSources.length).toBeGreaterThanOrEqual(1);
    const first = env.createdSources[0];
    expect(first.start).toHaveBeenCalledWith(0, 0);
    expect(first.playbackRate.setValueAtTime).toHaveBeenCalledWith(
      MUSIC_CONFIG.MENU_PLAYBACK_RATE,
      0
    );

    // Act 2: cambiar a combate (1.00×, 20000 Hz) y avanzar hasta el crossfade (266 - 2 = 264s)
    service.setMode('combat');
    expect(first.playbackRate.setTargetAtTime).toHaveBeenCalledWith(1.0, 0, 0.28);
    expect(env.filterFreq.setTargetAtTime).toHaveBeenCalledWith(
      MUSIC_CONFIG.COMBAT_FILTER_HZ,
      0,
      0.32
    );

    await vi.advanceTimersByTimeAsync(264500);

    // Assert 2: 2da voz entra en el drop (00:11) con crossfade equal-power
    expect(env.createdSources.length).toBeGreaterThanOrEqual(2);
    const second = env.createdSources[1];
    expect(second.start).toHaveBeenCalledWith(0, MUSIC_CONFIG.LOOP_START_SECONDS);
    expect(first.stop).toHaveBeenCalled();
    first.onended?.();
    expect(first.disconnect).toHaveBeenCalled();

    // Act 3: silencio global y parada limpia
    sfx.setMuted(true);
    TestBed.flushEffects();
    service.setMode('ducked');
    service.stop();
    expect(second.stop).toHaveBeenCalled();
    expect(second.disconnect).toHaveBeenCalled();
  });
});
