import { describe, expect, it } from 'vitest';
import { EnemyGroundVfxSystem } from './enemy-ground-vfx';

describe('EnemyGroundVfxSystem', () => {
  it('observeEnemy_SabuesoAlAterrizar_EmitePolvoYPiedritasHaciaAtras', () => {
    // Arrange
    const sys = new EnemyGroundVfxSystem();

    // Act: onda del galope pasa de positiva (>0) a negativa (<=0)
    sys.observeEnemy(1, 'hound', 100, 50, 0.5, 0, false, 1.0);
    sys.observeEnemy(1, 'hound', 108, 50, 3.3, 0, false, 1.1);

    // Assert: genera polvo pixelado y piedritas hacia atrás (-X)
    expect(sys.specks.length).toBe(5);
    expect(sys.specks.every((s) => s.vx < 0)).toBe(true);
    expect(sys.specks.some((s) => s.isDust)).toBe(true);
    expect(sys.specks.some((s) => !s.isDust)).toBe(true);
  });

  it('observeEnemy_BastionCaminaYApoyaEscudo_EmiteSalpicaduraYTierraFrontal', () => {
    // Arrange
    const sys = new EnemyGroundVfxSystem();

    // Act 1: pisada pesada
    sys.observeEnemy(2, 'bastion', 100, 60, 0.4, 0, false, 1.0);
    sys.observeEnemy(2, 'bastion', 102, 60, 3.3, 0, false, 1.1);
    const stepSpecks = sys.specks.length;

    // Act 2: apoya el escudo (entra en postura de bloqueo)
    sys.observeEnemy(2, 'bastion', 102, 60, 3.4, 0.4, false, 1.2);

    // Assert: 2 polvo + 4 tierra en paso, + 6 polvo + 12 piedras/terrones al clavar escudo
    expect(stepSpecks).toBe(6);
    expect(sys.specks.length).toBe(24);
    expect(sys.specks.slice(stepSpecks).some((s) => s.x > 102)).toBe(true);
  });

  it('observeEnemy_BrutoPisotonYSlam_EmiteCascotesYPolvoPixeladoSinAuras', () => {
    // Arrange
    const sys = new EnemyGroundVfxSystem();

    // Act 1: pisotón de caminata
    sys.observeEnemy(3, 'brute', 200, 80, 0.4, 0, false, 1.0);
    sys.observeEnemy(3, 'brute', 202, 80, 3.3, 0, false, 1.1);
    const walkSpecks = sys.specks.length;

    // Act 2: pasa de windup (> 0.18) a impacto del SLAM (<= 0.18)
    sys.observeEnemy(3, 'brute', 202, 80, 3.4, 0.3, false, 1.2);
    sys.observeEnemy(3, 'brute', 204, 80, 3.5, 0.12, false, 1.3);

    // Assert: 3 polvo + 5 terrones en paso, + 4 polvo + 10 cascotes en SLAM
    expect(walkSpecks).toBe(8);
    expect(sys.specks.length).toBe(22);
  });

  it('step_PiedritasAlCaerAlSuelo_RebotanUnaVezYExpiranAlTerminarSuVida', () => {
    // Arrange
    const sys = new EnemyGroundVfxSystem();
    sys.syncTime(1.0);
    sys.observeEnemy(1, 'hound', 100, 50, 0.5, 0, false, 1.0);
    sys.observeEnemy(1, 'hound', 108, 50, 3.3, 0, false, 1.05);

    // Act 1: avanzar lo suficiente para que las piedritas caigan y reboten
    for (let t = 1.05; t <= 1.44; t += 0.03) {
      sys.syncTime(t);
    }
    const bouncedAny = sys.specks.some((s) => !s.isDust && s.bounced);

    // Assert 1
    expect(bouncedAny).toBe(true);

    // Act 2: seguir hasta que todas expiren y probar reset por retroceso de reloj
    for (let t = 1.44; t <= 1.95; t += 0.04) {
      sys.syncTime(t);
    }
    expect(sys.specks.length).toBe(0);

    sys.observeEnemy(2, 'bastion', 50, 50, 0.5, 0, false, 1.8);
    sys.observeEnemy(2, 'bastion', 50, 50, 3.3, 0, false, 1.85);
    expect(sys.specks.length).toBe(6);
    sys.syncTime(0.1);
    expect(sys.specks.length).toBe(0);
    expect(sys.splats.length).toBe(0);
  });

  it('observeLeechBurstZones_SoloExplotaAlDetonarYNoAlLimpiarPorJefe', () => {
    // Arrange
    const sys = new EnemyGroundVfxSystem();
    sys.syncTime(1.0);

    // Act 1: zona limpiada con tiempo alto (0.5s restantes -> muerte de Jefe)
    sys.observeLeechBurstZones([
      { x: 100, y: 100, radius: 60, telegraphTimer: 0.5, maxTelegraph: 0.78, kind: 'leech_burst' }
    ]);
    sys.observeLeechBurstZones([]);
    expect(sys.specks.length).toBe(0);
    expect(sys.splats.length).toBe(0);

    // Act 2: zona expira naturalmente (<= 0.14s restantes -> detonación real)
    sys.observeLeechBurstZones([
      { x: 200, y: 120, radius: 60, telegraphTimer: 0.04, maxTelegraph: 0.78, kind: 'leech_burst' }
    ]);
    sys.observeLeechBurstZones([]);

    // Assert: 10 nubes en cruz + 24 gotas viscerales + 6 esporas = 40 partículas + charco orgánico
    expect(sys.specks.length).toBe(40);
    const initialSplats = sys.splats.length;
    expect(initialSplats).toBeGreaterThanOrEqual(8);

    // Act 3: avanzar tiempo para que gotas reboten y dejen manchas extra
    for (let t = 1.05; t <= 1.55; t += 0.04) {
      sys.syncTime(t);
    }
    expect(sys.splats.length).toBeGreaterThan(initialSplats);
  });

  it('observeThornColossus_PisadaPesadaYSlam_EmitePiedritasRebotandoYPolvo', () => {
    // Arrange
    const sys = new EnemyGroundVfxSystem();

    // Act 1: pisada pesada al caminar
    sys.observeThornColossus(9, 240, 120, 0.4, 0, false, false, 1.0);
    sys.observeThornColossus(9, 246, 120, 3.3, 0, false, false, 1.15);
    const stepSpecks = sys.specks.length;
    const stepDust = sys.specks.filter((s) => s.isDust).length;
    const stepStones = sys.specks.filter((s) => !s.isDust).length;

    // Act 2: impacto sísmico (entra en attackAnimTimer > 0)
    sys.observeThornColossus(9, 250, 120, 3.5, 0.45, false, false, 1.3);

    // Assert: 4 polvo + 8 piedritas por paso, + 8 polvo + 18 cascotes al golpear
    expect(stepSpecks).toBe(12);
    expect(stepDust).toBe(4);
    expect(stepStones).toBe(8);
    expect(sys.specks.length).toBe(38);

    // Act 3: despegue y ruptura de armadura (Fase 1 -> Fase 2 -> Fase 3)
    sys.observeThornColossus(9, 252, 120, 3.6, 0, false, false, 1.4, 2, true);
    expect(sys.specks.length).toBe(38 + 14 + 26 + 12);
  });
});
