import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BossArenaModalComponent, BossDuelLaunchEvent } from './boss-arena-modal.component';

describe('BossArenaModalComponent', () => {
  let fixture: ComponentFixture<BossArenaModalComponent>;
  let component: BossArenaModalComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BossArenaModalComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(BossArenaModalComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('initialHero', 'ishamel');
    fixture.componentRef.setInput('initialWeapon', 'shotgun');
    fixture.detectChanges();
  });

  it('seleccionYLaunch_EligeJefePersonajeArmaYBuild_EmiteConfigCompleta', () => {
    // Arrange
    let emitted: BossDuelLaunchEvent | null = null;
    component.launched.subscribe((ev) => (emitted = ev));

    // Act
    component.selectMode('preset');
    component.selectBoss('eclipse_centaur');
    component.selectHero('eclipse');
    component.selectWeapon('crossbow');
    component.selectBuild('elemental');
    fixture.detectChanges();
    component.launch();

    // Assert
    expect(emitted).toEqual({
      bossId: 'eclipse_centaur',
      heroId: 'eclipse',
      weaponId: 'crossbow',
      buildId: 'elemental',
      mode: 'preset'
    });
    expect(fixture.nativeElement.textContent).toContain('22 MEJORAS');
    expect(fixture.nativeElement.textContent).toContain('2 TOMOS');
  });

  it('modoPorDefecto_SoulSinItems_MuestraReglasDeDueloPuro', () => {
    // Arrange
    const emitted: BossDuelLaunchEvent[] = [];
    component.launched.subscribe((ev) => emitted.push(ev));

    // Act
    component.launch();

    // Assert
    expect(emitted.length).toBe(1);
    expect(emitted[0].mode).toBe('soul');
    expect(fixture.nativeElement.textContent).toContain('0 ÍTEMS');
    expect(fixture.nativeElement.textContent).toContain('1 DASH · 2.6S');
  });

  it('close_AlHacerClickEnCerrar_EmiteClosed', () => {
    // Arrange
    let closedCount = 0;
    component.closed.subscribe(() => (closedCount += 1));

    // Act
    const btn = fixture.nativeElement.querySelector('.arena-close-btn') as HTMLButtonElement;
    btn.click();

    // Assert
    expect(closedCount).toBe(1);
  });
});
