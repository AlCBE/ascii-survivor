import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { APP_VERSION } from '../../core/app-version';
import { ChiptuneSoundService } from '../game/audio/chiptune-sound.service';
import { HomeMother } from './home.mother';
import { HomePage } from './home.page';

describe('HomePage (Integration)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('ngOnInit_PantallaTitulo_MuestraLogoYAccionesPrincipalesYModales', () => {
    // Arrange
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const sound = TestBed.inject(ChiptuneSoundService);
    sound.setMuted(false);
    sound.setVolume(0.8);
    const fixture = TestBed.createComponent(HomePage);

    // Act
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush(HomeMother.crearHealthStatus());
    fixture.detectChanges();

    // Assert: Vista inicial de título limpia
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('API ONLINE');
    expect(el.textContent).toContain('TILL DAWN EDITION');
    expect(el.textContent).toContain('ASCII SURVIVOR');
    expect(el.textContent).toContain('13 RAMAS · 18 SINERGIAS');
    expect(el.textContent).toContain(APP_VERSION);
    expect(el.querySelector('app-home-map-backdrop canvas')).not.toBeNull();
    expect(el.querySelector('.title-play-btn')?.textContent).toContain('JUGAR');
    expect(el.querySelectorAll('.weapon-pixel-sprite').length).toBe(0);

    // Act 2: Abrir y cerrar Notas de Parche
    el.querySelector<HTMLButtonElement>('.notes-open-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-patch-notes-modal')).not.toBeNull();
    expect(el.textContent).toContain('NOTAS DE PARCHE');
    expect(el.querySelectorAll('app-dawn-icon svg').length).toBeGreaterThan(5);
    el.querySelector<HTMLButtonElement>('.patch-close-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-patch-notes-modal')).toBeNull();

    // Act 3: Abrir Opciones, ajustar sonido y controles táctiles, cerrar con Escape
    el.querySelector<HTMLButtonElement>('.options-open-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('[aria-label="Opciones"]')).not.toBeNull();

    el.querySelector<HTMLButtonElement>('.mute-toggle-btn')?.click();
    fixture.detectChanges();
    expect(sound.muted()).toBe(true);
    expect(el.querySelector('.mute-toggle-btn')?.textContent?.trim()).toBe('SILENCIADO');

    const slider = el.querySelector<HTMLInputElement>('.volume-slider');
    expect(slider).not.toBeNull();
    slider!.value = '45';
    slider!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.volume-value')?.textContent?.trim()).toBe('45%');
    expect(sound.volume()).toBe(0.45);
    expect(sound.muted()).toBe(false);

    el.querySelector<HTMLButtonElement>('.music-mute-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.music-mute-btn')?.textContent?.trim()).toBe('SILENCIADA');

    const musicSlider = el.querySelector<HTMLInputElement>('.music-volume-slider');
    expect(musicSlider).not.toBeNull();
    musicSlider!.value = '60';
    musicSlider!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.music-volume-value')?.textContent?.trim()).toBe('60%');
    expect(el.querySelector('.music-mute-btn')?.textContent?.trim()).toBe('ACTIVA');

    const fixedModeBtn = Array.from(el.querySelectorAll<HTMLButtonElement>('.mode-btn')).find(
      (b) => b.textContent?.includes('FIJO')
    );
    fixedModeBtn?.click();
    el.querySelector<HTMLButtonElement>('.swap-touch-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.swap-touch-btn')?.textContent).toContain('JOYSTICKS INVERTIDOS');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('[aria-label="Opciones"]')).toBeNull();

    // Act 4: Abrir Ramas y Mejoras y cerrar con botón
    el.querySelector<HTMLButtonElement>('.codex-open-btn')?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('13 RAMAS · 18 SINERGIAS');
    expect(el.textContent).toContain('BALÍSTICA');
    expect(el.textContent).toContain('Balas Segadoras');
    expect(el.textContent).toContain('Tormenta de Recarga');
    expect(el.textContent).toContain('Manos Rápidas');

    el.querySelector<HTMLButtonElement>('.modal-close-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('[aria-label="Ramas y mejoras"]')).toBeNull();

    httpMock.verify();
  });

  it('openLoadout_SeleccionaIshamelYEscopeta_ActualizaResumenYNavegaAPlay', () => {
    // Arrange
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush(HomeMother.crearHealthStatus());
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Act: Entrar a selección de personaje y arma
    el.querySelector<HTMLButtonElement>('.title-play-btn')?.click();
    fixture.detectChanges();

    // Assert: 3 héroes + 4 armas + resumen activo
    expect(el.querySelectorAll('.hero-pick-card').length).toBe(3);
    expect(el.textContent).toContain('Aurel & Véspera');
    expect(el.querySelectorAll('.weapon-pixel-sprite').length).toBe(4);

    // Act 2: Elegir Ishamel y Escopeta Ceniza
    const ishamelBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('.hero-pick-card')
    ).find((b) => b.textContent?.includes('Ishamel'));
    const shotgunBtn = Array.from(
      el.querySelectorAll<HTMLButtonElement>('.weapon-pick-card')
    ).find((b) => b.textContent?.includes('Escopeta Ceniza'));
    ishamelBtn?.click();
    shotgunBtn?.click();
    fixture.detectChanges();

    // Assert: Resumen actualizado, carta de Tarot sincronizada y guardado en localStorage
    const summaryText = el.querySelector('.loadout-summary')?.textContent ?? '';
    expect(summaryText).toContain('Ishamel');
    expect(summaryText).toContain('Escopeta Ceniza');
    expect(el.querySelector('.tarot-arcana-title')?.textContent?.trim()).toBe('LA FUERZA');
    expect(el.querySelector('.tarot-constellation-label')?.textContent?.trim()).toBe(
      'Cinis Draconis'
    );
    el.querySelector<HTMLElement>('.tarot-scene')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.tarot-scene')?.classList.contains('is-flipped')).toBe(true);
    expect(localStorage.getItem('ascii_survivor_last_loadout_v1')).toContain('ishamel');
    expect(localStorage.getItem('ascii_survivor_last_loadout_v1')).toContain('shotgun');

    // Act 3: Volver (anima salida 300ms antes de mostrar el título) y reabrir con Enter
    vi.useFakeTimers();
    try {
      el.querySelector<HTMLButtonElement>('.back-btn')?.click();
      fixture.detectChanges();
      expect(el.querySelector('.dawn-selector--leaving')).not.toBeNull();
      vi.advanceTimersByTime(320);
      fixture.detectChanges();
      expect(el.querySelector('.title-play-btn')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(el.querySelector('.enter-night-btn')).not.toBeNull();

    // Act 4: Entrar a la noche navega con queryParams
    el.querySelector<HTMLButtonElement>('.enter-night-btn')?.click();
    fixture.detectChanges();
    expect(navigateSpy).toHaveBeenCalledWith(['/play'], {
      queryParams: { hero: 'ishamel', weapon: 'shotgun' }
    });

    httpMock.verify();
  });

  it('ngOnInit_LoadoutGuardadoEnLocalStorage_RestauraUltimaCombinacion', () => {
    // Arrange
    localStorage.setItem(
      'ascii_survivor_last_loadout_v1',
      JSON.stringify({ hero: 'ishamel', weapon: 'crossbow' })
    );
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePage);

    // Act
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush(HomeMother.crearHealthStatus());
    fixture.componentInstance.openLoadout();
    fixture.detectChanges();

    // Assert
    const summaryText =
      (fixture.nativeElement as HTMLElement).querySelector('.loadout-summary')?.textContent ?? '';
    expect(summaryText).toContain('Ishamel');
    expect(summaryText).toContain('Ballesta del Vacío');
    httpMock.verify();
  });

  it('openLoadout_EnDispositivoTactil_SolicitaFullscreenYBloqueoHorizontal', async () => {
    // Arrange
    const origMatchMedia = window.matchMedia;
    const origFullscreen = document.documentElement.requestFullscreen;
    const origOrientation = screen.orientation;
    const reqFullSpy = vi.fn().mockResolvedValue(undefined);
    const lockSpy = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({
        matches: true,
        media: '(pointer: coarse)',
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false
      })
    });
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: reqFullSpy
    });
    Object.defineProperty(screen, 'orientation', {
      configurable: true,
      value: { lock: lockSpy }
    });

    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush(HomeMother.crearHealthStatus());

    // Act
    fixture.nativeElement.querySelector('.title-play-btn')?.click();
    await Promise.resolve();
    await Promise.resolve();

    // Assert
    expect(reqFullSpy).toHaveBeenCalledTimes(1);
    expect(lockSpy).toHaveBeenCalledWith('landscape');

    // Cleanup
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: origMatchMedia });
    Object.defineProperty(document.documentElement, 'requestFullscreen', {
      configurable: true,
      value: origFullscreen
    });
    Object.defineProperty(screen, 'orientation', { configurable: true, value: origOrientation });
    httpMock.verify();
  });

  it('simulacroFlujoCompleto_MenusSelectorYTodasLasCombinaciones_TransicionaSinErrores', () => {
    // Arrange
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush(HomeMother.crearHealthStatus());
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Act 1: Recorrer modales estandarizados desde Título (Notas, Opciones -> Mando -> Opciones, Ramas)
    el.querySelector<HTMLButtonElement>('.notes-open-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-patch-notes-modal')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('.patch-close-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-patch-notes-modal')).toBeNull();

    el.querySelector<HTMLButtonElement>('.options-open-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.modal-close-btn')?.classList.contains('patch-close-btn')).toBe(true);
    el.querySelector<HTMLButtonElement>('.open-gamepad-options-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-gamepad-mapping-panel')).not.toBeNull();
    Array.from(el.querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.includes('VOLVER A OPCIONES'))
      ?.click();
    fixture.detectChanges();
    expect(el.querySelector('app-gamepad-mapping-panel')).toBeNull();
    el.querySelector<HTMLButtonElement>('.modal-close-btn')?.click();
    fixture.detectChanges();

    el.querySelector<HTMLButtonElement>('.codex-open-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelector('.modal-close-btn')?.classList.contains('patch-close-btn')).toBe(true);
    expect(el.querySelector('app-build-codex-panel')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('.modal-close-btn')?.click();
    fixture.detectChanges();

    // Act 2: Abrir selector y validar grilla 12+12 y todas las combinaciones de héroes/armas
    el.querySelector<HTMLButtonElement>('.title-play-btn')?.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.hero-pick-card').length).toBe(3);
    expect(el.querySelectorAll('.weapon-pick-card').length).toBe(4);
    expect(el.querySelectorAll('.tablet-slot--empty').length).toBe(17);
    expect(el.textContent).toContain('3/12');
    expect(el.textContent).toContain('4/12');

    const heroCards = Array.from(el.querySelectorAll<HTMLButtonElement>('.hero-pick-card'));
    const weaponCards = Array.from(el.querySelectorAll<HTMLButtonElement>('.weapon-pick-card'));
    for (const hCard of heroCards) {
      hCard.click();
      fixture.detectChanges();
      for (const wCard of weaponCards) {
        wCard.click();
        fixture.detectChanges();
        const summary = el.querySelector('.loadout-summary')?.textContent ?? '';
        expect(summary).toContain(fixture.componentInstance.currentHero().name);
        expect(summary).toContain(fixture.componentInstance.currentWeapon().name);
      }
    }

    // Act 3: Volver con Escape ejecuta animación de salida y regresa a Título; reabrir y entrar a /play
    vi.useFakeTimers();
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      expect(el.querySelector('.dawn-selector--leaving')).not.toBeNull();
      vi.advanceTimersByTime(320);
      fixture.detectChanges();
      expect(el.querySelector('.title-play-btn')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }

    el.querySelector<HTMLButtonElement>('.title-play-btn')?.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.enter-night-btn')?.click();
    fixture.detectChanges();

    // Assert
    expect(navigateSpy).toHaveBeenCalledWith(['/play'], {
      queryParams: {
        hero: fixture.componentInstance.selectedHero(),
        weapon: fixture.componentInstance.selectedWeapon()
      }
    });
    httpMock.verify();
  });

  it('selectHero_AlternaRetratosEnEstela_MuestraLosTresRetratosPng', () => {
    // Arrange
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    httpMock.expectOne('/api/health').flush(HomeMother.crearHealthStatus());
    fixture.componentInstance.openLoadout();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    // Assert: Mago Errante usa retrato PNG busto en la carta de Tarot
    const mageImg = el.querySelector<HTMLImageElement>('.tarot-portrait');
    expect(mageImg).not.toBeNull();
    expect(mageImg?.getAttribute('src')).toBe('/characters/mage/portrait/portrait-mage.png');

    // Act 1: Elegir Aurel & Véspera por primera vez -> muestra Aurel (Ángel)
    fixture.componentInstance.selectHero('eclipse');
    fixture.detectChanges();

    const angelImg = el.querySelector<HTMLImageElement>('.tarot-portrait');
    expect(angelImg).not.toBeNull();
    expect(angelImg?.getAttribute('src')).toBe(
      '/characters/eclipse/angel/portrait/portrait-eclipse-angel.png'
    );

    // Act 2: Girar la carta al reverso y volver al frente -> releva a Véspera (Demonio)
    const scene = el.querySelector<HTMLElement>('.tarot-scene')!;
    scene.click();
    fixture.detectChanges();
    expect(scene.classList.contains('is-flipped')).toBe(true);
    scene.click();
    fixture.detectChanges();
    expect(scene.classList.contains('is-flipped')).toBe(false);
    expect(el.querySelector<HTMLImageElement>('.tarot-portrait')?.getAttribute('src')).toBe(
      '/characters/eclipse/demon/portrait/portrait-eclipse-demon.png'
    );

    // Act 3: Cambiar a Ishamel y volver a elegir Eclipse -> releva otra vez a Aurel
    fixture.componentInstance.selectHero('ishamel');
    fixture.detectChanges();
    const ishamelImg = el.querySelector<HTMLImageElement>('.tarot-portrait');
    expect(ishamelImg).not.toBeNull();
    expect(ishamelImg?.getAttribute('src')).toBe('/characters/ishamel/portrait/portrait-ishamel.png');

    fixture.componentInstance.selectHero('eclipse');
    fixture.detectChanges();
    expect(el.querySelector<HTMLImageElement>('.tarot-portrait')?.getAttribute('src')).toBe(
      '/characters/eclipse/angel/portrait/portrait-eclipse-angel.png'
    );

    httpMock.verify();
  });
});
