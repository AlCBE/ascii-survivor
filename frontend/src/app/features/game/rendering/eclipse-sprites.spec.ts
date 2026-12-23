import { GameMother } from '../game.mother';
import {
  ANGEL_MARK_GRID,
  ANGEL_SPRITE_FRAMES,
  COIN_SPRITE_FRAMES,
  DEMON_MARK_GRID,
  DEMON_SPRITE_FRAMES,
  ECLIPSE_ALL_GRIDS,
  ECLIPSE_PORTRAIT_GRID,
  VOW_SEAL_FRAMES,
  computeEclipseUnionLayout,
  drawEclipseEnemyMarks,
  drawEclipseHeroSprite
} from './eclipse-sprites';

function makeMockCtx(): CanvasRenderingContext2D {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    imageSmoothingEnabled: false,
    fillRect: vi.fn(),
    fill: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    stroke: vi.fn()
  } as unknown as CanvasRenderingContext2D;
}

describe('eclipse-sprites (Voto del Eclipse)', () => {
  it('spritesEclipse_SoloUsanLosCincoColoresOficiales', () => {
    // Arrange
    const allowed = new Set(['.', 'V', 'S', 'G', 'C', 'R']);

    // Act & Assert
    expect(ANGEL_SPRITE_FRAMES.length).toBe(6);
    expect(DEMON_SPRITE_FRAMES.length).toBe(6);
    expect(COIN_SPRITE_FRAMES.length).toBe(4);
    expect(VOW_SEAL_FRAMES.length).toBe(2);
    expect(ANGEL_MARK_GRID.length).toBe(24);
    expect(DEMON_MARK_GRID.length).toBe(17);
    expect(ECLIPSE_PORTRAIT_GRID.length).toBe(44);
    for (const grid of ECLIPSE_ALL_GRIDS) {
      const width = grid[0].length;
      for (const row of grid) {
        expect(row.length).toBe(width);
        for (const ch of row) {
          expect(allowed.has(ch)).toBe(true);
        }
      }
    }

    // Regresión: rostro y barbilla de Véspera sin parpadeo salvia (G) en frames de caminata
    for (let y = 14; y <= 21; y++) {
      expect(DEMON_SPRITE_FRAMES[0][y]).not.toContain('G');
      expect(DEMON_SPRITE_FRAMES[1][y - 1]).not.toContain('G');
      expect(DEMON_SPRITE_FRAMES[2][y]).not.toContain('G');
    }

    // Regresión: Véspera solo tiene 1 píxel rojo R (el broche en el pecho) y cero G en manga izquierda (x<=13)
    for (const frame of DEMON_SPRITE_FRAMES) {
      const redCount = frame.join('').replace(/[^R]/g, '').length;
      expect(redCount).toBe(1);
      for (const row of frame) {
        expect(row.slice(0, 14)).not.toContain('G');
      }
    }

    // Regresión: retrato del menú también libre de puntos G en manga izquierda y huecos en el chaleco de Véspera
    for (const row of ECLIPSE_PORTRAIT_GRID) {
      expect(row.slice(0, 13)).not.toContain('G');
    }
    expect(ECLIPSE_PORTRAIT_GRID[27].slice(16, 20)).toBe('GGGG');
    expect(ECLIPSE_PORTRAIT_GRID[31].slice(16, 20)).toBe('GGGG');
  });

  it('drawEclipseHeroSprite_TodasLasFasesYMarcas_DibujaSinErrores', () => {
    // Arrange
    const ctx = makeMockCtx();

    // Act: intro moneda 3.35s (t=0.5s giro, t=1.75s estática 1s, t=2.5s encogiendo, t=3.1s impacto), fatigado, armado, unión 180°, recargando y marcas
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseIntroTimer: 2.85, eclipseCoinStarter: 'demon' }),
      100,
      100,
      0,
      false,
      false,
      0,
      false,
      0.2
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseIntroTimer: 1.6, eclipseCoinStarter: 'angel' }),
      100,
      100,
      1,
      true,
      true,
      0.05,
      false,
      0.7
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseIntroTimer: 0.85, eclipseCoinStarter: 'demon' }),
      100,
      100,
      0,
      false,
      false,
      0,
      false,
      1.3
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseIntroTimer: 0.25, eclipseCoinStarter: 'angel' }),
      100,
      100,
      0,
      false,
      false,
      0,
      false,
      1.6
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseStanceTime: 10, isReloading: true }),
      100,
      100,
      0,
      false,
      false,
      0,
      true,
      10
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseVowArmed: true }),
      100,
      100,
      0,
      false,
      false,
      0,
      false,
      12
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseUnionTimer: 2.5, aimAngle: -Math.PI / 2 }),
      100,
      100,
      1,
      true,
      false,
      0,
      false,
      15
    );
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseUnionTimer: 2.5, aimAngle: 0 }),
      100,
      100,
      1,
      true,
      false,
      0,
      false,
      15.2
    );
    drawEclipseEnemyMarks(ctx, 120, 120, 16, 1.2, 1.5);

    // Assert
    expect((ctx.fillRect as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(5);
    expect((ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(4);
  });

  it('drawEclipseHeroSprite_UnionVertical_OrdenaPorProfundidadY', () => {
    // Arrange
    const ctx = makeMockCtx();
    const translateCalls: Array<[number, number]> = [];
    (ctx.translate as ReturnType<typeof vi.fn>).mockImplementation((x: number, y: number) => {
      translateCalls.push([x, y]);
    });

    // Act: apuntar hacia ARRIBA (-PI/2) -> activo está arriba (menor Y) y debe dibujarse primero (detrás)
    drawEclipseHeroSprite(
      ctx,
      GameMother.crearPlayer({ heroId: 'eclipse', eclipseForm: 'angel', eclipseUnionTimer: 2, aimAngle: -Math.PI / 2 }),
      100,
      100,
      1,
      false,
      false,
      0,
      false,
      1
    );

    // Assert: los dos sprites tienen distinto X (>= 16 px) y el primero tiene Y menor que el segundo
    expect(translateCalls.length).toBeGreaterThanOrEqual(3);
    const first = translateCalls[0];
    const second = translateCalls[1];
    expect(Math.abs(first[0] - second[0])).toBeGreaterThanOrEqual(16);
    expect(first[1]).toBeLessThan(second[1]);
    expect((ctx.ellipse as ReturnType<typeof vi.fn>).mock.calls.length).toBe(2);
  });

  it('computeEclipseUnionLayout_HorizontalYVertical_SeparaYInvierteAngulo', () => {
    // Act
    const right = computeEclipseUnionLayout(0, 100, 100);
    const up = computeEclipseUnionLayout(-Math.PI / 2, 100, 100);

    // Assert
    expect(right.activeX - right.partnerX).toBeCloseTo(44, 5);
    expect(right.partnerAimAngle).toBeCloseTo(Math.PI, 5);
    expect(right.activeFacingLeft).toBe(false);
    expect(right.partnerFacingLeft).toBe(true);
    expect(up.activeY).toBeLessThan(up.partnerY);
    expect(Math.abs(up.activeX - up.partnerX)).toBeCloseTo(22, 5);
  });
});
