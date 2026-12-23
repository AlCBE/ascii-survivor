import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  inject,
  viewChild
} from '@angular/core';
import { DAWN_PALETTE } from '../../../game/models/game.models';
import { drawGothicGround } from '../../../game/rendering/gothic-ground-renderer';

export interface MenuCameraPosition {
  readonly camX: number;
  readonly camY: number;
  readonly worldCenterX: number;
  readonly worldCenterY: number;
}

const MAX_RENDER_DIM = 1920;
const EMBER_COUNT = 18;

/**
 * Recorrido suave y continuo por el mapa gótico real (santuario, ruinas, grietas y círculos arcanos)
 * a ritmo de caminata lenta (~16–31 px/s) con un sutil vaivén de pasos.
 */
export function computeMenuCameraPosition(
  elapsedSeconds: number,
  viewWidth: number,
  viewHeight: number
): MenuCameraPosition {
  const t = Math.max(0, elapsedSeconds);
  const worldCenterX = Math.sin(t * 0.055) * 420 + Math.sin(t * 0.023) * 180;
  const worldCenterY =
    Math.sin(t * 0.041 + 0.55) * 320 +
    Math.cos(t * 0.019) * 140 -
    140 +
    Math.sin(t * 2.1) * 1.1;

  return {
    camX: worldCenterX - viewWidth * 0.5,
    camY: worldCenterY - viewHeight * 0.5,
    worldCenterX,
    worldCenterY
  };
}

/**
 * Fondo vivo del menú principal que renderiza el mapa gótico real (`drawGothicGround`)
 * desplazándose lentamente fuera de Change Detection de Angular, con luz de farol y brasas
 * en la paleta oficial de 5 colores.
 */
@Component({
  selector: 'app-home-map-backdrop',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        position: fixed;
        inset: 0;
        display: block;
        pointer-events: none;
        overflow: hidden;
        z-index: 0;
        background-color: var(--dawn-void);
      }
      canvas {
        display: block;
        width: 100%;
        height: 100%;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
      }
      .map-vignette {
        position: absolute;
        inset: 0;
        background: radial-gradient(
          ellipse at 50% 48%,
          rgba(37, 33, 48, 0.08) 0%,
          rgba(37, 33, 48, 0.42) 58%,
          rgba(37, 33, 48, 0.86) 100%
        );
      }
    `
  ],
  template: `
    <canvas #mapCanvas aria-hidden="true"></canvas>
    <div class="map-vignette" aria-hidden="true"></div>
  `
})
export class HomeMapBackdropComponent implements AfterViewInit {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('mapCanvas');
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);

  ngAfterViewInit(): void {
    const canvas = this.canvasRef().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let startMs = 0;

    const resize = (): void => {
      const nextW = Math.max(320, Math.min(MAX_RENDER_DIM, Math.round(window.innerWidth || 1280)));
      const nextH = Math.max(240, Math.min(MAX_RENDER_DIM, Math.round(window.innerHeight || 720)));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      canvas.width = width;
      canvas.height = height;
    };

    const drawFrame = (elapsedSeconds: number): void => {
      const cam = computeMenuCameraPosition(elapsedSeconds, width, height);
      drawGothicGround(ctx, width, height, cam.camX, cam.camY, elapsedSeconds);
      this.drawLanternAndEmbers(ctx, width, height, elapsedSeconds);
    };

    resize();
    drawFrame(0);

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const onResize = (): void => {
      resize();
      if (reducedMotion) {
        drawFrame(0);
      }
    };

    window.addEventListener('resize', onResize);

    if (!reducedMotion) {
      this.ngZone.runOutsideAngular(() => {
        const tick = (nowMs: number): void => {
          if (startMs === 0) startMs = nowMs;
          const elapsed = (nowMs - startMs) * 0.001;
          drawFrame(elapsed);
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
      });
    }

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('resize', onResize);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    });
  }

  private drawLanternAndEmbers(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    t: number
  ): void {
    const cx = width * 0.5;
    const cy = height * 0.48;
    const pulse = 1 + Math.sin(t * 1.9) * 0.05;
    const radius = Math.max(width, height) * 0.36 * pulse;

    // Luz de farol nocturno suave usando solo tonos de la paleta oficial
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, radius);
    glow.addColorStop(0, 'rgba(243, 215, 191, 0.14)');
    glow.addColorStop(0.42, 'rgba(87, 112, 93, 0.07)');
    glow.addColorStop(0.72, 'rgba(242, 80, 110, 0.035)');
    glow.addColorStop(1, 'rgba(37, 33, 48, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = prevOp;

    // Brasas y ceniza ascendente en paleta estricta (#F2506E, #F3D7BF, #57705D)
    for (let i = 0; i < EMBER_COUNT; i++) {
      const seedX = (i * 97.3) % 100;
      const speedY = 12 + (i % 4) * 5.5;
      const rise = ((t * speedY + i * 53) % (height + 40));
      const y = height + 20 - rise;
      const sway = Math.sin(t * (0.9 + (i % 3) * 0.35) + i * 1.7) * 18;
      const x = ((seedX / 100) * width + sway + width) % width;
      const lifeAlpha = Math.sin((rise / (height + 40)) * Math.PI);
      const size = i % 5 === 0 ? 4 : i % 2 === 0 ? 3 : 2;

      ctx.globalAlpha = lifeAlpha * (i % 3 === 0 ? 0.42 : 0.24);
      ctx.fillStyle =
        i % 3 === 0
          ? DAWN_PALETTE.crimson
          : i % 3 === 1
            ? DAWN_PALETTE.cream
            : DAWN_PALETTE.sage;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }

    ctx.globalAlpha = 1;
  }
}
