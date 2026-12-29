import { ScreenOrientationMode } from '../../../data-access/settings/touch-config.models';

export type { ScreenOrientationMode };

export interface ViewportMetrics {
  logicalWidth: number;
  logicalHeight: number;
  virtualLandscape: boolean;
  effectiveOrientation: ScreenOrientationMode;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ScreenOrientationAdapter {
  getPhysicalSize(): { width: number; height: number };
  tryLockNative(target: ScreenOrientationMode): Promise<boolean>;
  tryUnlockNative(): void;
}

export function createBrowserOrientationAdapter(): ScreenOrientationAdapter {
  return {
    getPhysicalSize: () => ({
      width: typeof window !== 'undefined' ? window.innerWidth || 960 : 960,
      height: typeof window !== 'undefined' ? window.innerHeight || 600 : 600
    }),
    tryLockNative: async (target: ScreenOrientationMode): Promise<boolean> => {
      if (typeof document === 'undefined' || typeof screen === 'undefined') {
        return false;
      }

      try {
        const docEl = document.documentElement;
        if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
          await docEl.requestFullscreen();
        }

        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        if (orientation && typeof orientation.lock === 'function') {
          await orientation.lock(target);
          return true;
        }
      } catch {
        // Navegadores como iOS Safari o políticas sin fullscreen rechazan lock(); se usa fallback virtual
      }

      return false;
    },
    tryUnlockNative: (): void => {
      if (typeof screen === 'undefined') return;
      try {
        const orientation = screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        if (orientation && typeof orientation.unlock === 'function') {
          orientation.unlock();
        }
      } catch {
        // Ignorar si no está soportado
      }
    }
  };
}

/**
 * Transforma coordenadas táctiles/puntero físicas al espacio lógico del Canvas.
 * Cuando virtualLandscape está activo (rotación CSS 90° horaria con translateX(100vw)),
 * mapea (clientX, clientY) -> (clientY, physWidth - clientX).
 */
export function mapPhysicalToLogicalPoint(
  clientX: number,
  clientY: number,
  physWidth: number,
  virtualLandscape: boolean
): Point2D {
  if (!virtualLandscape) {
    return { x: clientX, y: clientY };
  }
  return {
    x: clientY,
    y: physWidth - clientX
  };
}

/**
 * Controla la orientación de juego en dispositivos móviles:
 * - Al entrar intenta modo horizontal (nativo o virtual).
 * - Permite alternar manualmente horizontal/vertical con un botón.
 * - Si el dispositivo se gira físicamente, sincroniza automáticamente sin quedar invertido.
 */
export class OrientationController {
  private virtualLandscape = false;
  private lastPhysicalOrientation: ScreenOrientationMode;

  constructor(private readonly adapter: ScreenOrientationAdapter = createBrowserOrientationAdapter()) {
    const { width, height } = this.adapter.getPhysicalSize();
    this.lastPhysicalOrientation = width >= height ? 'landscape' : 'portrait';
  }

  getMetrics(): ViewportMetrics {
    const { width, height } = this.adapter.getPhysicalSize();
    const physicallyLandscape = width >= height;

    // Si físicamente ya está horizontal, nunca aplicamos rotación CSS virtual
    const useVirtual = this.virtualLandscape && !physicallyLandscape;

    return {
      logicalWidth: Math.max(320, useVirtual ? height : width),
      logicalHeight: Math.max(240, useVirtual ? width : height),
      virtualLandscape: useVirtual,
      effectiveOrientation: physicallyLandscape || useVirtual ? 'landscape' : 'portrait'
    };
  }

  async enterPreferredLandscape(): Promise<ViewportMetrics> {
    const { width, height } = this.adapter.getPhysicalSize();
    if (width >= height) {
      this.virtualLandscape = false;
      return this.getMetrics();
    }

    const lockedNative = await this.adapter.tryLockNative('landscape');
    this.virtualLandscape = !lockedNative;
    return this.getMetrics();
  }

  async toggleOrientation(): Promise<ViewportMetrics> {
    const current = this.getMetrics();
    const target: ScreenOrientationMode =
      current.effectiveOrientation === 'landscape' ? 'portrait' : 'landscape';

    if (target === 'landscape') {
      const lockedNative = await this.adapter.tryLockNative('landscape');
      const { width, height } = this.adapter.getPhysicalSize();
      this.virtualLandscape = !lockedNative && width < height;
    } else {
      this.virtualLandscape = false;
      this.adapter.tryUnlockNative();
      await this.adapter.tryLockNative('portrait');
    }

    return this.getMetrics();
  }

  /**
   * Llamado en resize / orientationchange: si el usuario giró físicamente el teléfono,
   * respeta inmediatamente la orientación física y desactiva la rotación virtual.
   */
  onPhysicalResize(): ViewportMetrics {
    const { width, height } = this.adapter.getPhysicalSize();
    const physicalNow: ScreenOrientationMode = width >= height ? 'landscape' : 'portrait';

    if (physicalNow !== this.lastPhysicalOrientation) {
      this.lastPhysicalOrientation = physicalNow;
      this.virtualLandscape = false;
      this.adapter.tryUnlockNative();
    }

    return this.getMetrics();
  }

  mapPoint(clientX: number, clientY: number): Point2D {
    const { width } = this.adapter.getPhysicalSize();
    const { virtualLandscape } = this.getMetrics();
    return mapPhysicalToLogicalPoint(clientX, clientY, width, virtualLandscape);
  }

  release(): void {
    this.virtualLandscape = false;
    this.adapter.tryUnlockNative();
  }
}
