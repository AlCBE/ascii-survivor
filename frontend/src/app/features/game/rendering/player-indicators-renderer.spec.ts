import { describe, expect, it, vi } from 'vitest';
import { BALANCE_LIMITS } from '../engine/combat-balance';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import { DAWN_PALETTE, GameState } from '../models/game.models';
import {
  computeDashIndicatorState,
  computeEclipseFatigueVignetteAlpha,
  drawDiegeticDashIndicator,
  drawEclipseFatigueVignette,
  interleavedGradientNoise,
  smoothstep01
} from './player-indicators-renderer';

interface RecordedStop {
  offset: number;
  color: string;
}

function createFakeCtx(withGradients = true): {
  ctx: CanvasRenderingContext2D;
  strokes: { color: string; alpha: number; start: number; end: number }[];
  fills: { x: number; y: number; w: number; h: number }[];
  gradientStops: RecordedStop[];
} {
  const strokes: { color: string; alpha: number; start: number; end: number }[] = [];
  const fills: { x: number; y: number; w: number; h: number }[] = [];
  const gradientStops: RecordedStop[] = [];
  let currentStroke = '';
  let currentAlpha = 1;
  let lastArc: { start: number; end: number } | null = null;

  const ctx: Record<string, unknown> = {
    get strokeStyle(): string {
      return currentStroke;
    },
    set strokeStyle(v: string) {
      currentStroke = v;
    },
    get globalAlpha(): number {
      return currentAlpha;
    },
    set globalAlpha(v: number) {
      currentAlpha = v;
    },
    fillStyle: '',
    lineCap: 'butt',
    lineWidth: 1,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(() => {
      lastArc = null;
    }),
    arc: vi.fn((_x: number, _y: number, _r: number, start: number, end: number) => {
      lastArc = { start, end };
    }),
    stroke: vi.fn(() => {
      if (lastArc) {
        strokes.push({ color: currentStroke, alpha: currentAlpha, start: lastArc.start, end: lastArc.end });
      }
    }),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      fills.push({ x, y, w, h });
    })
  };

  if (withGradients) {
    ctx['createRadialGradient'] = vi.fn(() => ({
      addColorStop: vi.fn((offset: number, color: string) => {
        gradientStops.push({ offset, color });
      })
    }));
  }

  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes, fills, gradientStops };
}

describe('player-indicators-renderer', () => {
  it('computeDashIndicatorState_DisponibleYRecargando_CalculaProgresoExacto', () => {
    // Arrange
    const ready = GameMother.crearPlayer({ dashCharges: 1, dashMaxCharges: 1, dashCooldown: 0 });
    const halfCharging = GameMother.crearPlayer({
      dashCharges: 0,
      dashMaxCharges: 1,
      dashCooldown: 2.0
    });
    const twoCharges = GameMother.crearPlayer({
      dashCharges: 1,
      dashMaxCharges: 2,
      dashCooldown: 1.2
    });

    // Act
    const readyState = computeDashIndicatorState(ready, 4.0);
    const halfState = computeDashIndicatorState(halfCharging, 4.0);
    const twoState = computeDashIndicatorState(twoCharges, 4.8);

    // Assert
    expect(readyState).toEqual({ charges: 1, maxCharges: 1, rechargeProgress: 1 });
    expect(halfState.charges).toBe(0);
    expect(halfState.rechargeProgress).toBeCloseTo(0.5, 4);
    expect(twoState.charges).toBe(1);
    expect(twoState.maxCharges).toBe(2);
    expect(twoState.rechargeProgress).toBeCloseTo(0.75, 4);
  });

  it('drawDiegeticDashIndicator_ListoVsRecargando_DibujaArcosCreamEnPies', () => {
    // Arrange
    const readyCtx = createFakeCtx();
    const chargingCtx = createFakeCtx();
    const readyPlayer = GameMother.crearPlayer({
      dashCharges: 2,
      dashMaxCharges: 2,
      dashCooldown: 0
    });
    const chargingPlayer = GameMother.crearPlayer({
      dashCharges: 0,
      dashMaxCharges: 1,
      dashCooldown: 2.25
    });

    // Act
    drawDiegeticDashIndicator(readyCtx.ctx, 100, 100, readyPlayer, 4.8);
    drawDiegeticDashIndicator(chargingCtx.ctx, 100, 100, chargingPlayer, 4.5);

    // Assert: 2 cargas listas => 2 pistas + 2 arcos sólidos crema
    const readyCream = readyCtx.strokes.filter((s) => s.color === DAWN_PALETTE.cream);
    expect(readyCream.length).toBe(2);
    expect(readyCream.every((s) => s.alpha >= 0.85)).toBe(true);

    // 0 cargas a mitad de recarga => pista + arco parcial en crema translúcido
    const chargingCream = chargingCtx.strokes.filter((s) => s.color === DAWN_PALETTE.cream);
    const track = chargingCtx.strokes.find((s) => s.color.includes('87, 112, 93'));
    expect(track).toBeDefined();
    expect(chargingCream.length).toBe(1);
    expect(chargingCream[0].alpha).toBeLessThan(0.7);
    expect(chargingCream[0].end).toBeLessThan(track!.end);
  });

  it('computeEclipseFatigueVignetteAlpha_SoloCuandoEclipseEstaCansadoSinUnion', () => {
    // Arrange
    const mageEngine = new GameEngine({}, GameMother.crearRng(), 'revolver', 'mage');
    const mageState = mageEngine.getState() as GameState;
    mageState.player.eclipseStanceTime = 12;

    const eclipseEngine = new GameEngine({}, GameMother.crearRng(), 'revolver', 'eclipse');
    const eclipseState = eclipseEngine.getState() as GameState;

    // Act 1: no-eclipse o eclipse fresco
    const mageAlpha = computeEclipseFatigueVignetteAlpha(mageState);
    eclipseState.player.eclipseStanceTime = BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS - 0.5;
    const freshAlpha = computeEclipseFatigueVignetteAlpha(eclipseState);

    // Act 2: eclipse cansado
    eclipseState.player.eclipseStanceTime = BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS + 2.0;
    const tiredAlpha = computeEclipseFatigueVignetteAlpha(eclipseState);

    // Act 3: durante Unión no muestra cansancio
    eclipseState.player.eclipseUnionTimer = 5.0;
    const unionAlpha = computeEclipseFatigueVignetteAlpha(eclipseState);

    // Assert
    expect(mageAlpha).toBe(0);
    expect(freshAlpha).toBe(0);
    expect(tiredAlpha).toBeGreaterThanOrEqual(0.13);
    expect(tiredAlpha).toBeLessThanOrEqual(0.22);
    expect(unionAlpha).toBe(0);
  });

  it('drawEclipseFatigueVignette_Cansado_DibujaVinetaCircularCreamSinRojo', () => {
    // Arrange
    const engine = new GameEngine({}, GameMother.crearRng(), 'revolver', 'eclipse');
    const state = engine.getState() as GameState;
    state.player.eclipseStanceTime = BALANCE_LIMITS.ECLIPSE_FATIGUE_START_SECONDS + 2.0;
    const fake = createFakeCtx(true);
    const noGrad = createFakeCtx(false);

    // Act
    drawEclipseFatigueVignette(fake.ctx, 960, 540, state);
    drawEclipseFatigueVignette(noGrad.ctx, 960, 540, state);

    // Assert: 1 sola pasada radial circular en crema claro (243, 215, 191) y cero carmesí (196, 60, 74)
    expect(fake.fills).toEqual([{ x: 0, y: 0, w: 960, h: 540 }]);
    expect(fake.gradientStops.length).toBe(4);
    expect(fake.gradientStops[0].color).toBe('rgba(243, 215, 191, 0)');
    expect(fake.gradientStops.every((s) => s.color.includes('243, 215, 191'))).toBe(true);
    expect(fake.gradientStops.some((s) => s.color.includes('196, 60, 74'))).toBe(false);
    expect(noGrad.fills.length).toBe(0);
  });

  it('smoothstepYNoise_RangoYMonotonia_EliminanBandingDeFormaDeterminista', () => {
    // Arrange & Act
    const n1 = interleavedGradientNoise(12, 34);
    const n2 = interleavedGradientNoise(12, 34);
    const n3 = interleavedGradientNoise(13, 34);

    // Assert
    expect(smoothstep01(-0.5)).toBe(0);
    expect(smoothstep01(0.5)).toBeCloseTo(0.5, 5);
    expect(smoothstep01(1.5)).toBe(1);
    expect(smoothstep01(0.25)).toBeLessThan(smoothstep01(0.75));
    expect(n1).toBe(n2);
    expect(n1).not.toBe(n3);
    expect(n1).toBeGreaterThanOrEqual(-0.5);
    expect(n1).toBeLessThanOrEqual(0.5);
  });
});
