import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HealthService } from '../../../data-access/health/health.service';
import { HomeMother } from '../home.mother';
import { HomePresenter } from './home.presenter';

describe('HomePresenter', () => {
  it('checkApi_RespuestaExitosa_MarcaEstadoOnline', () => {
    // Arrange
    const expected = HomeMother.crearHealthStatus();
    const healthStub = { check: () => of(expected) };

    TestBed.configureTestingModule({
      providers: [HomePresenter, { provide: HealthService, useValue: healthStub }]
    });
    const presenter = TestBed.inject(HomePresenter);

    // Act
    presenter.checkApi();

    // Assert
    expect(presenter.apiStatus()).toBe('online');
    expect(presenter.health()).toEqual(expected);
  });

  it('checkApi_ErrorDeRed_MarcaEstadoOffline', () => {
    // Arrange
    const healthStub = { check: () => throwError(() => new Error('Network error')) };

    TestBed.configureTestingModule({
      providers: [HomePresenter, { provide: HealthService, useValue: healthStub }]
    });
    const presenter = TestBed.inject(HomePresenter);

    // Act
    presenter.checkApi();

    // Assert
    expect(presenter.apiStatus()).toBe('offline');
    expect(presenter.health()).toBeNull();
  });
});
