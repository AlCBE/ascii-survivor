import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HERO_CATALOG } from '../../../game/engine/catalog';
import { HeroTarotCardComponent } from './hero-tarot-card.component';

describe('HeroTarotCardComponent', () => {
  let fixture: ComponentFixture<HeroTarotCardComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HeroTarotCardComponent]
    });
    fixture = TestBed.createComponent(HeroTarotCardComponent);
  });

  it('render_HeroeConTarot_MuestraArcanoConstelacionYDoctrinaEnElFrente', () => {
    // Arrange
    fixture.componentRef.setInput('hero', HERO_CATALOG.mage);
    fixture.componentRef.setInput('portraitUrl', '/characters/mage/portrait/portrait-mage.png');

    // Act
    fixture.detectChanges();

    // Assert
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.tarot-numeral')?.textContent?.trim()).toBe('IX');
    expect(el.querySelector('.tarot-arcana-title')?.textContent?.trim()).toBe('EL ERMITAÑO');
    expect(el.querySelector('.tarot-constellation-label')?.textContent?.trim()).toBe(
      'Lanterna Obliqua'
    );
    expect(el.querySelector('.tarot-quote')?.textContent).toContain('cobra en memoria');
    expect(el.querySelector<HTMLImageElement>('.tarot-portrait')?.getAttribute('src')).toBe(
      '/characters/mage/portrait/portrait-mage.png'
    );
    expect(el.querySelectorAll('.star-node').length).toBe(6);
    expect(el.querySelector('.tarot-scene')?.classList.contains('is-flipped')).toBe(false);
  });

  it('toggleFlipYSelectStar_ClickEnCartaYEnEstrella_GiraYActualizaLecturaSinVolver', () => {
    // Arrange
    fixture.componentRef.setInput('hero', HERO_CATALOG.ishamel);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const scene = el.querySelector<HTMLElement>('.tarot-scene')!;

    // Act 1: Girar la carta con click
    scene.click();
    fixture.detectChanges();

    // Assert 1
    expect(scene.classList.contains('is-flipped')).toBe(true);
    expect(el.querySelector('.star-readout-head strong')?.textContent).toContain(
      'I · Doble Cerrojo'
    );

    // Act 2: Elegir la estrella III sin voltear la carta
    const starBtns = el.querySelectorAll<HTMLButtonElement>('.star-node');
    starBtns[2].click();
    fixture.detectChanges();

    // Assert 2
    expect(scene.classList.contains('is-flipped')).toBe(true);
    expect(el.querySelector('.star-readout-head strong')?.textContent).toContain(
      'III · Sal Prohibida'
    );
    expect(el.querySelector('.star-readout-head span')?.textContent?.trim()).toBe('3/6');
    expect(starBtns[2].classList.contains('is-active')).toBe(true);

    // Act 3: Teclado Space vuelve al frente
    scene.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    fixture.detectChanges();
    expect(scene.classList.contains('is-flipped')).toBe(false);
  });

  it('setInput_CambioDeHeroe_ReseteaCaraAlFrenteYEstrellaInicial', () => {
    // Arrange
    fixture.componentRef.setInput('hero', HERO_CATALOG.mage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const scene = el.querySelector<HTMLElement>('.tarot-scene')!;
    scene.click();
    fixture.detectChanges();
    el.querySelectorAll<HTMLButtonElement>('.star-node')[4].click();
    fixture.detectChanges();
    expect(scene.classList.contains('is-flipped')).toBe(true);

    // Act
    fixture.componentRef.setInput('hero', HERO_CATALOG.eclipse);
    fixture.detectChanges();

    // Assert
    expect(scene.classList.contains('is-flipped')).toBe(false);
    expect(el.querySelector('.tarot-numeral')?.textContent?.trim()).toBe('XIV');
    expect(el.querySelector('.tarot-arcana-title')?.textContent?.trim()).toBe('LA TEMPLANZA');
    expect(el.querySelector('.star-readout-head span')?.textContent?.trim()).toBe('1/6');
    expect(el.querySelectorAll('.tarot-bonds p').length).toBe(2);
  });

  it('toggleFlip_EnEclipse_AlternaPlacaYEmiteFrontRevealedSoloAlVolverAlFrente', () => {
    // Arrange
    fixture.componentRef.setInput('hero', HERO_CATALOG.eclipse);
    fixture.componentRef.setInput('eclipseForm', 'angel');
    let revealCount = 0;
    fixture.componentInstance.frontRevealed.subscribe(() => {
      revealCount += 1;
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const scene = el.querySelector<HTMLElement>('.tarot-scene')!;

    // Assert inicial (Ángel)
    expect(el.querySelector('.tarot-tag')?.textContent?.trim()).toBe('ANG');
    expect(el.querySelector('.tarot-name-plate strong')?.textContent?.trim()).toBe(
      'AUREL · EL VELO'
    );

    // Act 1: Ir al reverso NO emite frontRevealed
    scene.click();
    fixture.detectChanges();
    expect(revealCount).toBe(0);

    // Act 2: Volver al frente SÍ emite frontRevealed
    scene.click();
    fixture.detectChanges();
    expect(revealCount).toBe(1);

    // Act 3: Cambiar a forma demonio actualiza placa, etiqueta y aura
    fixture.componentRef.setInput('eclipseForm', 'demon');
    fixture.detectChanges();
    expect(el.querySelector('.tarot-tag')?.textContent?.trim()).toBe('DEM');
    expect(el.querySelector('.tarot-name-plate strong')?.textContent?.trim()).toBe(
      'VÉSPERA · EL PACTO'
    );
    expect(el.querySelector('.tarot-front')?.classList.contains('tarot-card--eclipse-demon')).toBe(
      true
    );
  });

  it('render_HeroeSinTarotYFallbacks_NoGiraYMuestraRespaldos', () => {
    // Arrange
    const bareHero = { ...HERO_CATALOG.mage, tarot: undefined };
    fixture.componentRef.setInput('hero', bareHero);
    fixture.componentRef.setInput('portraitUrl', null);
    fixture.componentRef.setInput('fallbackSpriteStyle', { width: '32px', height: '32px' });

    // Act
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLElement>('.tarot-scene')?.click();
    fixture.detectChanges();

    // Assert
    expect(el.querySelector('.tarot-sprite-fallback')).not.toBeNull();
    expect(el.querySelector('.tarot-scene')?.classList.contains('is-flipped')).toBe(false);
    expect(fixture.componentInstance.activeStar()).toBeNull();

    // Act 2: fallback de imagen cuando no hay sprite
    fixture.componentRef.setInput('fallbackSpriteStyle', null);
    fixture.componentRef.setInput('fallbackPortraitUrl', 'data:image/png;base64,AAAA');
    fixture.detectChanges();
    expect(el.querySelector<HTMLImageElement>('.tarot-portrait')?.getAttribute('src')).toBe(
      'data:image/png;base64,AAAA'
    );
  });
});
