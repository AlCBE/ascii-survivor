import { describe, expect, it, vi } from 'vitest';
import { GameEngine } from '../engine/game-engine';
import { GameMother } from '../game.mother';
import { DAWN_PALETTE } from '../models/game.models';
import { renderDawnFrame, XP_GEM_FILL_COLOR } from './canvas-renderer';
import { pixelSpriteStore } from './pixel-sprite-store';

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
    scale: vi.fn(),
    imageSmoothingEnabled: true,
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

  it('renderDawnFrame_AlDispararConMuzzleFlashYShake_MantieneHaloDeLuzTotalmenteEstable', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState() as {
      elapsedSeconds: number;
      shakeIntensity: number;
      player: { muzzleFlashTimer: number };
    };
    const idleCtx = createFakeCanvasContext();
    const firingCtx = createFakeCanvasContext();

    // Act 1: frame en reposo
    renderDawnFrame(
      idleCtx.ctx,
      { width: 800, height: 600, mouseX: 400, mouseY: 300, lightRadius: 250 },
      engine.getState()
    );

    // Act 2: frame disparando (muzzleFlashTimer > 0 + shakeIntensity > 0)
    state.elapsedSeconds = 0.25;
    state.shakeIntensity = 6;
    state.player.muzzleFlashTimer = 0.05;
    renderDawnFrame(
      firingCtx.ctx,
      { width: 800, height: 600, mouseX: 400, mouseY: 300, lightRadius: 250 },
      engine.getState()
    );

    // Assert: los rectángulos del velo nocturno (rgba(37, 33, 48, 0.86)) son idénticos (sin pulso ni temblor)
    const idleNightRects = idleCtx.fillRects.filter((r) => r.color === 'rgba(37, 33, 48, 0.86)');
    const firingNightRects = firingCtx.fillRects.filter((r) => r.color === 'rgba(37, 33, 48, 0.86)');
    expect(firingNightRects).toEqual(idleNightRects);
  });

  it('renderDawnFrame_ConSuperGema_DibujaContornoCrimsonYNucleoCream', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState();
    state.gems.push(
      GameMother.crearXpGem({ id: 103, x: 50, y: 0, value: 120, large: true, superGem: true })
    );
    const { ctx, fillRects } = createFakeCanvasContext();

    // Act
    renderDawnFrame(
      ctx,
      { width: 800, height: 600, mouseX: 400, mouseY: 300, lightRadius: 210 },
      state
    );

    // Assert: la Super-Gema usa exclusivamente la paleta oficial (#F2506E exterior + #F3D7BF núcleo)
    const crimsonOuter = fillRects.find((r) => r.w === 14 && r.h === 14 && r.color === DAWN_PALETTE.crimson);
    const creamCore = fillRects.find((r) => r.w === 8 && r.h === 8 && r.color === DAWN_PALETTE.cream);
    expect(crimsonOuter).toBeDefined();
    expect(creamCore).toBeDefined();
  });

  it('renderDawnFrame_ConTreintaBalasDeTresColores_AgrupaStrokesEnBatchesPorColor', () => {
    // Arrange: regresión de FIXED-13 (batcheo de drawBullets para evitar cientos de draw calls)
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState();
    for (let i = 0; i < 30; i++) {
      state.bullets.push({
        id: 800 + i,
        x: 20 + i * 4,
        y: 0,
        prevX: 16 + i * 4,
        prevY: 0,
        vx: 400,
        vy: 0,
        radius: 4,
        damage: 10,
        life: 1,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 5,
        fromGhost: i >= 10 && i < 20,
        amplifiedByLens: false,
        isFireball: i >= 20,
        isFrostShard: false,
        isSplinter: false,
        hitEnemyIds: []
      });
    }
    const emptyCtx = createFakeCanvasContext();
    const bulletsCtx = createFakeCanvasContext();
    const emptyEngine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());

    // Act
    renderDawnFrame(
      emptyCtx.ctx,
      { width: 800, height: 600, mouseX: 400, mouseY: 300, lightRadius: 210 },
      emptyEngine.getState()
    );
    renderDawnFrame(
      bulletsCtx.ctx,
      { width: 800, height: 600, mouseX: 400, mouseY: 300, lightRadius: 210 },
      state
    );

    // Assert: 30 balas de 3 colores agregan exactamente 3 llamadas a stroke() en lugar de 30
    const baseStrokes = (emptyCtx.ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length;
    const withBulletsStrokes = (bulletsCtx.ctx.stroke as ReturnType<typeof vi.fn>).mock.calls.length;
    expect(withBulletsStrokes - baseStrokes).toBe(3);
  });

  it('renderDawnFrame_ConPixelSpriteStoreActivo_DibujaHeroeArmaEnemigosCofreYEspirituSinSuavizado', () => {
    // Arrange: simular Sprite Sheet cargado en memoria y probar rama completa de pixel art
    const fakeOffscreen = createFakeCanvasContext().ctx as unknown as Record<string, unknown>;
    fakeOffscreen['getImageData'] = vi.fn(() => ({
      data: new Uint8ClampedArray([0xf2, 0x50, 0x6e, 255])
    }) as unknown as ImageData);
    fakeOffscreen['putImageData'] = vi.fn();
    fakeOffscreen['createRadialGradient'] = vi.fn(() => ({ addColorStop: vi.fn() }));

    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => fakeOffscreen
        } as unknown as HTMLCanvasElement;
      }
      return origCreate(tag);
    });
    pixelSpriteStore.setSourceForTesting({} as CanvasImageSource);

    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng());
    const state = engine.getState();
    state.player.vx = 120;
    state.player.walkPhase = 2.5;
    state.player.aimAngle = Math.PI; // apuntando a la izquierda (voltea arma verticalmente)
    state.player.muzzleFlashTimer = 0.04;
    state.player.upgrades.ghost_summon = 1;
    state.enemies.push(
      GameMother.crearEnemy({ id: 501, kind: 'shadow', x: 60, y: 0, attackAnimTimer: 0.2 }),
      GameMother.crearEnemy({ id: 502, kind: 'eyebat', x: 90, y: -20, animPhase: 3.5 }),
      GameMother.crearEnemy({ id: 503, kind: 'cultist', x: -50, y: 30, shootTelegraphTimer: 0.4 }),
      GameMother.crearEnemy({ id: 504, kind: 'brute', x: 40, y: 50, attackAnimTimer: 0.2 }),
      GameMother.crearEnemy({
        id: 505,
        kind: 'boss',
        x: -80,
        y: 0,
        vx: 200,
        dashDirX: 1,
        isBoss: true,
        radius: 30,
        hp: 500,
        maxHp: 500
      })
    );
    state.chests.push({ id: 701, x: 40, y: 30 });
    const { ctx } = createFakeCanvasContext();

    // Act 1: caminando + disparando con ataques de todos los enemigos activos
    renderDawnFrame(
      ctx,
      { width: 800, height: 600, mouseX: 200, mouseY: 300, lightRadius: 210 },
      state
    );

    // Act 2: recargando cada una de las 4 armas
    for (const weaponId of ['revolver', 'shotgun', 'crossbow', 'smg'] as const) {
      state.player.weaponId = weaponId;
      state.player.isReloading = true;
      state.player.reloadDuration = 1.0;
      state.player.reloadTimer = 0.5;
      renderDawnFrame(
        ctx,
        { width: 800, height: 600, mouseX: 600, mouseY: 300, lightRadius: 210 },
        state
      );
    }

    // Assert: drawImage usado para sprites pixel-art y suavizado desactivado (cero mixels/blur)
    expect((ctx.drawImage as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThanOrEqual(25);
    expect(ctx.imageSmoothingEnabled).toBe(false);

    pixelSpriteStore.resetForTesting();
    vi.restoreAllMocks();
  });
});
