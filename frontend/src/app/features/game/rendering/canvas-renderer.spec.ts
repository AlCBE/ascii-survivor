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

  it('renderDawnFrame_ConTodosLosVfxDeArmasYVeinteEnemigosQuemados_RenderizaSinErroresYRespetaTope', () => {
    // Arrange: activa los 4 VFX de armas + 20 enemigos quemándose (prueba rama detallada <=16 y fallback >16)
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'revolver');
    const state = engine.getState() as {
      elapsedSeconds: number;
      vortices: { x: number; y: number; radius: number; life: number; maxLife: number }[];
      shockwaves: {
        x: number;
        y: number;
        radius: number;
        maxRadius: number;
        color: string;
        life: number;
        maxLife: number;
        kind?: 'ring' | 'fire_hurricane' | 'vortex_collapse' | 'ace_impact';
      }[];
      lightningArcs: {
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        life: number;
        maxLife: number;
        isDivineStrike?: boolean;
      }[];
      player: { empoweredMagShots: number; aceIgnitionTimer: number };
      bullets: unknown[];
      enemies: unknown[];
    };
    state.elapsedSeconds = 1.5;
    state.player.empoweredMagShots = 5;
    state.player.aceIgnitionTimer = 0.9;
    state.vortices.push(
      { x: 140, y: -30, radius: 80, life: 0.9, maxLife: 1.75 },
      { x: -120, y: 55, radius: 80, life: 1.35, maxLife: 1.75 }
    );
    state.shockwaves.push(
      { x: 0, y: 0, radius: 55, maxRadius: 108, color: DAWN_PALETTE.crimson, life: 1.2, maxLife: 1.85, kind: 'fire_hurricane' },
      { x: 140, y: -30, radius: 12, maxRadius: 32, color: DAWN_PALETTE.cream, life: 0.14, maxLife: 0.24, kind: 'vortex_collapse' },
      { x: 80, y: 10, radius: 14, maxRadius: 30, color: DAWN_PALETTE.crimson, life: 0.18, maxLife: 0.24, kind: 'ace_impact' },
      { x: -40, y: 20, radius: 30, maxRadius: 70, color: DAWN_PALETTE.cream, life: 0.12, maxLife: 0.24, kind: 'ring' }
    );
    state.lightningArcs.push(
      { x1: 0, y1: 0, x2: 110, y2: 20, life: 0.22, maxLife: 0.28, isDivineStrike: true },
      { x1: 110, y1: 20, x2: 170, y2: -10, life: 0.16, maxLife: 0.22, isDivineStrike: false }
    );
    state.bullets.push({
      id: 9001,
      x: 50,
      y: 0,
      prevX: 35,
      prevY: 0,
      vx: 620,
      vy: 0,
      radius: 4.5,
      damage: 32,
      life: 0.9,
      pierce: 1,
      bouncesLeft: 0,
      knockback: 20,
      fromGhost: false,
      amplifiedByLens: false,
      isFireball: false,
      isFrostShard: false,
      isSplinter: false,
      isEmpowered: true,
      hitEnemyIds: []
    });
    for (let i = 0; i < 20; i++) {
      state.enemies.push(
        GameMother.crearEnemy({
          id: 9100 + i,
          x: -160 + (i % 5) * 60,
          y: -100 + Math.floor(i / 5) * 55,
          burnTimer: 2.5,
          burnStacks: 1
        })
      );
    }

    const { ctx, fillRects } = createFakeCanvasContext();

    // Act
    renderDawnFrame(
      ctx,
      { width: 800, height: 600, mouseX: 460, mouseY: 300, lightRadius: 240 },
      engine.getState()
    );

    // Assert: renderiza todos los efectos pixel-art sin arrojar errores
    expect(fillRects.length).toBeGreaterThan(300);
  });

  it('renderDawnFrame_EnModoTactilConJoystickDeApuntado_DibujaIndicadorDireccionalEstiloBrawlStars', () => {
    // Arrange
    const engine = new GameEngine(GameMother.crearConfig(), GameMother.crearRng(), 'shotgun');
    const state = engine.getState();
    const desktopRec = createFakeCanvasContext();
    const touchRec = createFakeCanvasContext();
    const touchOverlay = {
      moveStick: {
        active: false,
        originX: 110,
        originY: 480,
        currentX: 110,
        currentY: 480,
        dx: 0,
        dy: 0,
        maxRadius: 50
      },
      aimStick: {
        active: true,
        originX: 690,
        originY: 480,
        currentX: 730,
        currentY: 480,
        dx: 0.8,
        dy: 0,
        maxRadius: 50
      },
      alwaysVisible: true
    };

    // Act
    renderDawnFrame(
      desktopRec.ctx,
      { width: 800, height: 600, mouseX: 460, mouseY: 300, lightRadius: 210, isTouchMode: false },
      state
    );
    renderDawnFrame(
      touchRec.ctx,
      {
        width: 800,
        height: 600,
        mouseX: 460,
        mouseY: 300,
        lightRadius: 210,
        isTouchMode: true,
        touchOverlay,
        aimSpreadRad: 0.48
      },
      state
    );

    // Assert: el modo táctil dibuja el cono direccional + joysticks virtuales usando setLineDash
    expect((touchRec.ctx.setLineDash as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(
      (desktopRec.ctx.setLineDash as ReturnType<typeof vi.fn>).mock.calls.length
    );
    expect((touchRec.ctx.arc as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(
      (desktopRec.ctx.arc as ReturnType<typeof vi.fn>).mock.calls.length
    );
  });
});
