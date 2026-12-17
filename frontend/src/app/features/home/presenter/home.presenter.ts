import { Injectable, inject, isDevMode, signal } from '@angular/core';
import { HealthStatus } from '../../../data-access/health/health.models';
import { HealthService } from '../../../data-access/health/health.service';
import { SYNERGY_CATALOG } from '../../game/engine/catalog';

@Injectable()
export class HomePresenter {
  private readonly healthService = inject(HealthService);

  readonly showDevStatus = signal(isDevMode());
  readonly apiStatus = signal<'checking' | 'online' | 'offline'>('checking');
  readonly health = signal<HealthStatus | null>(null);

  readonly synergies = SYNERGY_CATALOG;

  readonly rulesSummary: readonly string[] = [
    'WASD PARA MOVERTE · CLICK IZQUIERDO PARA APUNTAR Y DISPARAR 360°',
    'RECARGÁ MANUALMENTE CON [R] O ACTIVÁ EL AUTO-DISPARO CON [F]',
    'SOBREVIVÍ LA CUENTA REGRESIVA DE 20:00 HASTA EL AMANECER CON CORAZONES ♥',
    'DERROTÁ A LOS JEFES NOCTURNOS PARA CONSEGUIR TOMOS DE PODER Y SINERGIAS'
  ];

  checkApi(): void {
    if (!this.showDevStatus()) {
      return;
    }

    this.apiStatus.set('checking');
    this.healthService.check().subscribe({
      next: (status) => {
        this.health.set(status);
        this.apiStatus.set('online');
      },
      error: () => {
        this.health.set(null);
        this.apiStatus.set('offline');
      }
    });
  }
}
