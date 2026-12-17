import { HealthStatus } from '../../data-access/health/health.models';

export class HomeMother {
  static crearHealthStatus(overrides: Partial<HealthStatus> = {}): HealthStatus {
    return {
      status: 'ok',
      game: 'ASCII SURVIVOR',
      style: '8-bit',
      ...overrides
    };
  }
}
