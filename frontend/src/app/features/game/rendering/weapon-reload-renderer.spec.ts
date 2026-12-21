import { describe, expect, it, vi } from 'vitest';
import { PrimaryWeaponId } from '../models/game.models';
import {
  computeWeaponReloadPose,
  drawWeaponReloadOverlay
} from './weapon-reload-renderer';

function createMockCtx() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn()
  } as unknown as CanvasRenderingContext2D;
}

describe('weapon-reload-renderer', () => {
  it('computeWeaponReloadPose_CuatroArmasEnTresFases_RetornaAnimacionesDistintasYEstables', () => {
    // Arrange
    const weapons: PrimaryWeaponId[] = ['revolver', 'shotgun', 'crossbow', 'smg'];

    // Act
    const midPoses = weapons.map((w) => computeWeaponReloadPose(w, 0.5));
    const endPoses = weapons.map((w) => computeWeaponReloadPose(w, 1));

    // Assert: cada arma tiene firma cinemática distinta a mitad de recarga
    expect(midPoses[0].angleDeltaRad).not.toBe(midPoses[1].angleDeltaRad); // revolver gira vs escopeta quiebra
    expect(midPoses[1].angleDeltaRad).toBeGreaterThan(0.5); // escopeta apunta hacia abajo al quebrar cañón
    expect(midPoses[2].offsetX).toBeLessThan(-6); // ballesta se retrae para tensar cuerda
    expect(midPoses[3].angleDeltaRad).toBeLessThan(-0.3); // SMG se inclina para cambiar cargador

    // Al finalizar (progress = 1) todas vuelven al ángulo neutro ~0
    for (const end of endPoses) {
      expect(Math.abs(end.angleDeltaRad)).toBeLessThan(0.01);
    }
  });

  it('drawWeaponReloadOverlay_TodasLasArmasYEtapas_DibujaEfectosPixelArtSinErrores', () => {
    // Arrange
    const weapons: PrimaryWeaponId[] = ['revolver', 'shotgun', 'crossbow', 'smg'];
    const phases = [0.15, 0.55, 0.92];

    // Act & Assert
    for (const weapon of weapons) {
      for (const progress of phases) {
        const ctx = createMockCtx();
        drawWeaponReloadOverlay(ctx, weapon, progress, -10, -10, 36, 22);
        const fillCalls = (ctx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length;
        const strokeCalls = (ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length;
        if (weapon === 'revolver' && progress === 0.55) {
          // Durante el giro libre de revólver el arma rota 360° sin superponer casquillos
          expect(fillCalls).toBe(0);
        } else {
          expect(fillCalls + strokeCalls).toBeGreaterThan(0);
        }
      }
    }
  });
});
