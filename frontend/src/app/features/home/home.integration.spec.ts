import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
    expect(el.textContent).toContain('Tormenta de Recarga');
    httpMock.verify();
  });
});
