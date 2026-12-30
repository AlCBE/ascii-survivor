import { describe, expect, it } from 'vitest';
import {
  resolveAtlasEnemyMotion,
  resolveStripEnemyMotion
} from './enemy-motion-renderer';

describe('enemy-motion-renderer', () => {
  it('resolveStripEnemyMotion_TodosLosNuevos_MantienenEscalaSutilYFramesValidos', () => {
    // Arrange
    const kinds = ['hound', 'abyssal_leech', 'bastion', 'cultist', 'brute'] as const;
    const phases = [0, 0.7, 1.5, 2.3, 3.1, 4.4, 5.5];

    // Act & Assert
    for (const kind of kinds) {
      for (const animPhase of phases) {
        const pose = resolveStripEnemyMotion(
          { id: 7, kind, animPhase, attackAnimTimer: 0, hitFlashTimer: 0 },
          false
        );
        expect([0, 1, 2]).toContain(pose.frameIndex);
        expect(pose.groundPivot).toBe(true);
        expect(pose.scaleX).toBeGreaterThanOrEqual(0.86);
        expect(pose.scaleX).toBeLessThanOrEqual(1.15);
        expect(pose.scaleY).toBeGreaterThanOrEqual(0.86);
        expect(pose.scaleY).toBeLessThanOrEqual(1.15);
      }
    }
  });

  it('resolveStripEnemyMotion_SabuesoAtaque_TieneAnticipacionYEmboscada', () => {
    // Arrange & Act
    const windup = resolveStripEnemyMotion(
      { id: 1, kind: 'hound', animPhase: 0, attackAnimTimer: 0.2, hitFlashTimer: 0 },
      false
    );
    const lunge = resolveStripEnemyMotion(
      { id: 1, kind: 'hound', animPhase: 0, attackAnimTimer: 0.08, hitFlashTimer: 0 },
      false
    );

    // Assert
    expect(windup.frameIndex).toBe(3);
    expect(lunge.frameIndex).toBe(3);
    expect(windup.offsetX).toBeLessThan(0);
    expect(lunge.offsetX).toBeGreaterThan(0);
    expect(lunge.scaleX).toBeGreaterThan(windup.scaleX);
  });

  it('resolveStripEnemyMotion_AlRecibirGolpe_AplicaRetrocesoYCompresionEnTodos', () => {
    // Arrange & Act
    const calm = resolveStripEnemyMotion(
      { id: 3, kind: 'bastion', animPhase: 1.0, attackAnimTimer: 0, hitFlashTimer: 0 },
      false
    );
    const hit = resolveStripEnemyMotion(
      { id: 3, kind: 'bastion', animPhase: 1.0, attackAnimTimer: 0, hitFlashTimer: 0.085 },
      false
    );

    // Assert: mirando a la derecha, el retroceso empuja hacia la izquierda (offsetX negativo)
    expect(hit.offsetX).toBeLessThan(calm.offsetX);
    expect(hit.scaleX).toBeGreaterThan(calm.scaleX);
    expect(hit.scaleY).toBeLessThan(calm.scaleY);
  });

  it('resolveAtlasEnemyMotion_BrutoGolpeYFaseDeImpacto_AplicaSquashStretchYSombra', () => {
    // Arrange & Act
    const windup = resolveAtlasEnemyMotion(
      {
        id: 2,
        kind: 'brute',
        isBoss: false,
        animPhase: 0.5,
        attackAnimTimer: 0.3,
        shootTelegraphTimer: 0,
        telegraphTimer: 0,
        hitFlashTimer: 0
      },
      false,
      { locMode: 'walk', isBossDashing: false, isAttacking: true }
    );
    const slam = resolveAtlasEnemyMotion(
      {
        id: 2,
        kind: 'brute',
        isBoss: false,
        animPhase: 0.5,
        attackAnimTimer: 0.1,
        shootTelegraphTimer: 0,
        telegraphTimer: 0,
        hitFlashTimer: 0
      },
      false,
      { locMode: 'walk', isBossDashing: false, isAttacking: true }
    );

    // Assert
    expect(windup.offsetY).toBeLessThan(0);
    expect(windup.scaleY).toBeGreaterThan(1);
    expect(slam.offsetY).toBeGreaterThan(0);
    expect(slam.scaleX).toBeGreaterThan(1);
    expect(slam.shadowScale).toBeGreaterThan(1);
  });

  it('resolveAtlasEnemyMotion_FlotantesYJefe_RespiranYEstiranEnEmbestida', () => {
    // Arrange & Act
    const bossFloat = resolveAtlasEnemyMotion(
      {
        id: 10,
        kind: 'boss',
        isBoss: true,
        animPhase: 1.0,
        attackAnimTimer: 0,
        shootTelegraphTimer: 0,
        telegraphTimer: 0,
        hitFlashTimer: 0
      },
      false,
      { locMode: 'float', isBossDashing: false, isAttacking: false }
    );
    const bossDash = resolveAtlasEnemyMotion(
      {
        id: 10,
        kind: 'boss',
        isBoss: true,
        animPhase: 1.0,
        attackAnimTimer: 0,
        shootTelegraphTimer: 0,
        telegraphTimer: 0,
        hitFlashTimer: 0
      },
      false,
      { locMode: 'float', isBossDashing: true, isAttacking: true }
    );

    // Assert
    expect(bossFloat.groundPivot).toBe(false);
    expect(bossDash.scaleX).toBeGreaterThan(1.05);
    expect(bossDash.scaleY).toBeLessThan(0.95);
    expect(bossDash.tiltRad).toBeGreaterThan(0);
  });

  it('resolveStripEnemyMotion_CultistaEnAvisoDeDisparo_UsaFrameTresYElevacion', () => {
    // Arrange & Act
    const castPose = resolveStripEnemyMotion(
      {
        id: 5,
        kind: 'cultist',
        animPhase: 0.4,
        attackAnimTimer: 0,
        shootTelegraphTimer: 0.5,
        hitFlashTimer: 0
      },
      false
    );

    // Assert
    expect(castPose.frameIndex).toBe(3);
    expect(castPose.isAttacking).toBe(true);
    expect(castPose.scaleY).toBeGreaterThan(1);
  });
});
