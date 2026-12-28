import { Injectable, inject, isDevMode, signal } from '@angular/core';
import { APP_VERSION } from '../../../core/app-version';
import { HealthStatus } from '../../../data-access/health/health.models';
import { HealthService } from '../../../data-access/health/health.service';
import { buildBranchTrees, buildSynergyGuide } from '../../game/engine/build-codex';

@Injectable()
export class HomePresenter {
  private readonly healthService = inject(HealthService);

  readonly appVersion = APP_VERSION;
  readonly showDevStatus = signal(isDevMode());
  readonly apiStatus = signal<'checking' | 'online' | 'offline'>('checking');
  readonly health = signal<HealthStatus | null>(null);

  readonly branchTrees = buildBranchTrees({});
  readonly synergyGuide = buildSynergyGuide({}, []);
  readonly synergies = this.synergyGuide;
  readonly branchCount = this.branchTrees.length;
  readonly synergyCount = this.synergyGuide.length;

  readonly rulesSummary: readonly string[] = [
    'WASD PARA MOVERTE · CLICK IZQUIERDO PARA APUNTAR Y DISPARAR 360°',
    'DASH CON [ESPACIO / SHIFT] PARA ESQUIVAR · SOPORTE NATIVO DE GAMEPAD',
    'RECARGÁ MANUALMENTE CON [R] O ACTIVÁ EL AUTO-DISPARO CON [F]',
    'SOBREVIVÍ LA CUENTA REGRESIVA DE 20:00 HASTA EL AMANECER CON CORAZONES DE VIDA',
    'PAUSÁ EN PARTIDA [ESC / II] PARA VER TU BUILD, RAMAS T1→T3 Y COMBINACIONES'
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
