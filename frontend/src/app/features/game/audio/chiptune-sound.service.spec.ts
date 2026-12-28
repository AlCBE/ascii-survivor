import { GameSoundEvent } from '../models/game.models';
import { ChiptuneSoundService } from './chiptune-sound.service';

function createFakeSfxAudioContext() {
  const oscillators: {
    type: OscillatorType;
    frequency: { setValueAtTime: ReturnType<typeof vi.fn> };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    onended: (() => void) | null;
  }[] = [];
  const gains: {
    gain: { setValueAtTime: ReturnType<typeof vi.fn>; exponentialRampToValueAtTime: ReturnType<typeof vi.fn> };
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }[] = [];
  const resume = vi.fn(() => Promise.resolve());

  class FakeAudioContext {
    state: AudioContextState = 'suspended';
    currentTime = 1.0;
    destination = {};
    resume = resume;
    createOscillator = () => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null
      };
      oscillators.push(osc);
      return osc;
    };
    createGain = () => {
      const g = {
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn()
      };
      gains.push(g);
      return g;
    };
  }

  return { FakeAudioContext, oscillators, gains, resume };
}

describe('ChiptuneSoundService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('constructor_SinLocalStorage_InicializaVolumenDefectoActivo', () => {
    // Arrange & Act
    const service = new ChiptuneSoundService();

    // Assert
    expect(service.muted()).toBe(false);
    expect(service.volume()).toBe(0.8);
  });

  it('setVolume_ValoresFueraDeRango_RecortaEntreCeroYUnoYDesmutea', () => {
    // Arrange
    const service = new ChiptuneSoundService();
    service.setMuted(true);

    // Act
    service.setVolume(2.5);
    const high = service.volume();
    const afterHighMuted = service.muted();
    service.setVolume(-0.4);
    const low = service.volume();

    // Assert
    expect(high).toBe(1);
    expect(afterHighMuted).toBe(false);
    expect(low).toBe(0);
  });

  it('toggleMute_YSetVolume_PersisteYRecargaDesdeLocalStorage', () => {
    // Arrange
    const first = new ChiptuneSoundService();

    // Act
    first.setVolume(0.35);
    first.toggleMute();
    const reloaded = new ChiptuneSoundService();

    // Assert
    expect(reloaded.volume()).toBe(0.35);
    expect(reloaded.muted()).toBe(true);
  });

  it('loadSettings_ConJsonCorrupto_RetornaValoresPorDefecto', () => {
    // Arrange
    localStorage.setItem('ascii_survivor_audio_v1', '{roto');

    // Act
    const service = new ChiptuneSoundService();

    // Assert
    expect(service.volume()).toBe(0.8);
    expect(service.muted()).toBe(false);
  });

  it('play_TodosLosEventos_DisparaOsciladoresRespetaThrottleYDesconectaAlFinalizar', () => {
    // Arrange
    const env = createFakeSfxAudioContext();
    vi.stubGlobal('AudioContext', env.FakeAudioContext);
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    const service = new ChiptuneSoundService();
    const events: GameSoundEvent[] = [
      'shoot',
      'reload_done',
      'hit',
      'lightning',
      'blast',
      'gem',
      'hurt',
      'level_up',
      'chest',
      'victory',
      'game_over'
    ];

    // Act: disparar cada evento + un 'shoot' demasiado seguido (bloqueado por throttle 55ms)
    for (const ev of events) {
      service.play(ev);
    }
    const afterAll = env.oscillators.length;
    nowMs += 10;
    service.play('shoot');
    const afterThrottled = env.oscillators.length;

    env.oscillators[0].onended?.();

    // Assert
    expect(env.resume).toHaveBeenCalledTimes(events.length);
    expect(afterAll).toBe(20);
    expect(afterThrottled).toBe(20);
    expect(env.oscillators[0].disconnect).toHaveBeenCalledTimes(1);
    expect(env.gains[0].disconnect).toHaveBeenCalledTimes(1);
  });

  it('play_MuteadoOSinAudioContext_NoLanzaErroresNiCreaOsciladores', () => {
    // Arrange
    const env = createFakeSfxAudioContext();
    vi.stubGlobal('AudioContext', env.FakeAudioContext);
    const service = new ChiptuneSoundService();

    // Act 1: muteado
    service.setMuted(true);
    service.play('shoot');
    expect(env.oscillators.length).toBe(0);

    // Act 2: sin AudioContext disponible
    service.setMuted(false);
    vi.stubGlobal('AudioContext', undefined);
    expect(() => service.play('gem')).not.toThrow();
  });
});
