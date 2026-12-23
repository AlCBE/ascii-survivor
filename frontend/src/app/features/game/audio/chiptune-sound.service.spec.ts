import { ChiptuneSoundService } from './chiptune-sound.service';

describe('ChiptuneSoundService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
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
});
