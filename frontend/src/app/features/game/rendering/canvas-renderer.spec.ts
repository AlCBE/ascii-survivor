import { describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import { DAWN_PALETTE } from '../models/game.models';
import { renderDawnFrame, XP_GEM_FILL_COLOR } from './canvas-renderer';

interface RecordedFillRect {
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function createFakeCanvasContext(): {
  ctx: CanvasRenderingContext2D;
  fillRects: RecordedFillRect[];
} {
  const fillRects: RecordedFillRect[] = [];
  let currentFillStyle = '';

  const ctx = {
    get fillStyle(): string {
      return currentFillStyle;
    },
    set fillStyle(value: string) {
      currentFillStyle = value;
    },
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    strokeRect: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    createPattern: vi.fn(() => null),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => {
      fillRects.push({ color: currentFillStyle, x, y, w, h });
    })
  } as unknown as CanvasRenderingContext2D;

  return { ctx, fillRects };
}

describe('canvas-renderer (Gemas de XP)', () => {
  it('XP_GEM_FILL_COLOR_PaletaEstricta_UsaElColorMasClaroCream', () => {
    // Arrange & Act
    const color = XP_GEM_FILL_COLOR;

    // Assert
    expect(color).toBe(DAWN_PALETTE.cream);
    expect(color).toBe('#F3D7BF');
  });

  it('renderDawnFrame_ConGemasPequenaYGrande_DibujaAmbasConColorCreamYNuncaSage', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState();
    state.gems.push(
      GameMother.crearXpGem({ id: 101, x: 40, y: 0, large: false }),
      GameMother.crearXpGem({ id: 102, x: -40, y: 0, large: true })
    );
    const { ctx, fillRects } = createFakeCanvasContext();

    // Act
    renderDawnFrame(
      ctx,
      { width: 800, height: 600, mouseX: 400, mouseY: 300, lightRadius: 210 },
      state
    );

    // Assert: gema pequeña (7x7) y gema grande (10x10) usan #F3D7BF (cream), nunca #57705D (sage)
    const smallCreamGem = fillRects.find((r) => r.w === 7 && r.h === 7 && r.color === DAWN_PALETTE.cream);
    const largeCreamGem = fillRects.find((r) => r.w === 10 && r.h === 10 && r.color === DAWN_PALETTE.cream);
    const sageGem = fillRects.find((r) => (r.w === 7 || r.w === 10) && r.color === DAWN_PALETTE.sage);

    expect(smallCreamGem).toBeDefined();
    expect(largeCreamGem).toBeDefined();
    expect(sageGem).toBeUndefined();
  });
});
