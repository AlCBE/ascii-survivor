import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_VERSION } from '../../core/app-version';
import { HomeMother } from './home.mother';
import { HomePage } from './home.page';

describe('HomePage (Integration)', () => {
  it('ngOnInit_ApiDisponibleEnDev_RenderizaSinergiasYBadgeOnline', () => {
    // Arrange
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(HomePage);

    // Act
    fixture.detectChanges();
    const req = httpMock.expectOne('/api/health');
    req.flush(HomeMother.crearHealthStatus());
    fixture.detectChanges();

    // Assert
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('API ONLINE');
    expect(el.textContent).toContain('TILL DAWN EDITION');
    expect(el.textContent).toContain(APP_VERSION);
    expect(el.textContent).toContain('Tormenta de Recarga');
    expect(el.textContent).toContain('Manos Rápidas');

    // Act 2: desplegar árboles de mejoras en Home
    const toggleBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('VER TODAS LAS RAMAS')
    );
    toggleBtn?.click();
    fixture.detectChanges();
    expect(el.textContent).toContain('BALÍSTICA');
    expect(el.textContent).toContain('Balas Segadoras');

    httpMock.verify();
  });
});
