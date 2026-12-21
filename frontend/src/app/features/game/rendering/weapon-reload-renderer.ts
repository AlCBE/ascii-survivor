import { DAWN_PALETTE, PrimaryWeaponId } from '../models/game.models';

export interface WeaponReloadPose {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly angleDeltaRad: number;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

/**
 * Calcula la transformación cinemática local del arma durante la recarga (progress 0 -> 1).
 * Cada una de las 4 armas principales posee su propia animación mecánica reconocible:
 *  - Revolver: giro de cilindro 360° + casquillos
 *  - Shotgun: quiebre de doble cañón hacia abajo + 2 bombeos de cartuchos
 *  - Crossbow: retroceso hacia el pecho + tensado progresivo de cuerda
 *  - SMG: inclinación táctica + extracción/inserción de cargador + golpe de cerrojo
 */
export function computeWeaponReloadPose(
  weaponId: PrimaryWeaponId,
  rawProgress: number
): WeaponReloadPose {
  const p = clamp01(rawProgress);

  switch (weaponId) {
    case 'revolver': {
      if (p < 0.24) {
        const t = p / 0.24;
        return { offsetX: -t * 3, offsetY: -t * 3, angleDeltaRad: -0.58 * t };
      }
      if (p < 0.8) {
        const spin = (p - 0.24) / 0.56;
        return {
          offsetX: -3,
          offsetY: -3 - Math.sin(spin * Math.PI) * 3,
          angleDeltaRad: -0.58 + spin * Math.PI * 2
        };
      }
      const snap = (p - 0.8) / 0.2;
      return {
        offsetX: -3 * (1 - snap) + Math.sin(snap * Math.PI) * 3,
        offsetY: -3 * (1 - snap),
        angleDeltaRad: -0.58 * (1 - snap)
      };
    }

    case 'shotgun': {
      if (p < 0.26) {
        const t = p / 0.26;
        return { offsetX: -t * 2, offsetY: t * 3, angleDeltaRad: 0.72 * t };
      }
      if (p < 0.78) {
        // Dos pulsos marcados de inserción de cartuchos
        const loadT = (p - 0.26) / 0.52;
        const pulse = Math.abs(Math.sin(loadT * Math.PI * 2));
        return {
          offsetX: -2 + pulse * 3.5,
          offsetY: 3 - pulse * 1.5,
          angleDeltaRad: 0.72 - pulse * 0.14
        };
      }
      const closeT = (p - 0.78) / 0.22;
      return {
        offsetX: -2 * (1 - closeT) + Math.sin(closeT * Math.PI) * 3,
        offsetY: 3 * (1 - closeT),
        angleDeltaRad: 0.72 * (1 - closeT) - Math.sin(closeT * Math.PI) * 0.12
      };
    }

    case 'crossbow': {
      if (p < 0.2) {
        const t = p / 0.2;
        return { offsetX: -t * 6, offsetY: -t * 1, angleDeltaRad: -0.22 * t };
      }
      if (p < 0.84) {
        const pullT = (p - 0.2) / 0.64;
        return {
          offsetX: -6 - pullT * 2.5,
          offsetY: -1,
          angleDeltaRad: -0.22
        };
      }
      const lockT = (p - 0.84) / 0.16;
      return {
        offsetX: -8.5 * (1 - lockT) + Math.sin(lockT * Math.PI) * 2.5,
        offsetY: -1 * (1 - lockT),
        angleDeltaRad: -0.22 * (1 - lockT)
      };
    }

    case 'smg': {
      if (p < 0.28) {
        const t = p / 0.28;
        return { offsetX: -t * 2, offsetY: -t * 2, angleDeltaRad: -0.45 * t };
      }
      if (p < 0.74) {
        const insertT = (p - 0.28) / 0.46;
        const bump = insertT > 0.65 ? Math.sin(((insertT - 0.65) / 0.35) * Math.PI) * -3 : 0;
        return { offsetX: -2, offsetY: -2 + bump, angleDeltaRad: -0.45 };
      }
      const rackT = (p - 0.74) / 0.26;
      const kick = Math.sin(rackT * Math.PI) * -4;
      return {
        offsetX: -2 * (1 - rackT) + kick,
        offsetY: -2 * (1 - rackT),
        angleDeltaRad: -0.45 * (1 - rackT)
      };
    }
  }
}

/**
 * Dibuja los efectos pixel-art complementarios de cada recarga (casquillos, cartuchos,
 * cuerda tensada con virote carmesí o cambio de cargador) estrictamente en la paleta de 5 colores.
 * Debe llamarse dentro del espacio transformado del arma en `drawHero`.
 */
export function drawWeaponReloadOverlay(
  ctx: CanvasRenderingContext2D,
  weaponId: PrimaryWeaponId,
  rawProgress: number,
  originX: number,
  originY: number,
  drawW: number,
  drawH: number
): void {
  const p = clamp01(rawProgress);

  if (weaponId === 'revolver') {
    // Casquillos de latón crema (#F3D7BF) eyectados en arco durante el primer 45%
    if (p < 0.48) {
      const t = p / 0.48;
      for (let i = 0; i < 2; i++) {
        const st = clamp01(t - i * 0.16);
        if (st <= 0) continue;
        const cx = Math.round(originX + drawW * 0.4 - st * (10 + i * 5));
        const cy = Math.round(originY + drawH * 0.45 - Math.sin(st * Math.PI) * 9 + st * 14);
        ctx.fillStyle = DAWN_PALETTE.void;
        ctx.fillRect(cx - 1, cy - 1, 6, 4);
        ctx.fillStyle = DAWN_PALETTE.cream;
        ctx.fillRect(cx, cy, 4, 2);
      }
    }
    // Destello final de tambor bloqueado
    if (p >= 0.84) {
      const gx = Math.round(originX + drawW * 0.44);
      const gy = Math.round(originY + drawH * 0.36);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(gx - 4, gy - 1, 9, 2);
      ctx.fillRect(gx - 1, gy - 4, 2, 9);
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(gx - 1, gy - 1, 2, 2);
    }
    return;
  }

  if (weaponId === 'shotgun') {
    // 2 cartuchos carmesí (#F2506E) con base crema eyectados al quebrar cañón
    if (p < 0.44) {
      const t = p / 0.44;
      for (let i = 0; i < 2; i++) {
        const st = clamp01(t - i * 0.14);
        if (st <= 0) continue;
        const cx = Math.round(originX + drawW * 0.36 - st * (11 + i * 4));
        const cy = Math.round(originY + drawH * 0.35 - Math.sin(st * Math.PI) * 11 + st * 15);
        ctx.fillStyle = DAWN_PALETTE.void;
        ctx.fillRect(cx - 1, cy - 1, 7, 5);
        ctx.fillStyle = DAWN_PALETTE.crimson;
        ctx.fillRect(cx, cy, 4, 3);
        ctx.fillStyle = DAWN_PALETTE.cream;
        ctx.fillRect(cx + 4, cy, 1, 3);
      }
    } else if (p < 0.78) {
      // Cartucho fresco deslizándose hacia la recámara
      const slideT = ((p - 0.44) / 0.34) % 0.5 * 2;
      const sx = Math.round(originX + drawW * 0.18 + slideT * 8);
      const sy = Math.round(originY + drawH * 0.75 - slideT * 6);
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(sx - 1, sy - 1, 7, 5);
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(sx, sy, 4, 3);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(sx + 4, sy, 1, 3);
    } else {
      // Chispa de cierre (anticipa la pasiva Onda Incendiaria)
      const sx = Math.round(originX + drawW * 0.56);
      const sy = Math.round(originY + drawH * 0.25);
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(sx - 3, sy - 1, 6, 2);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(sx - 1, sy - 3, 2, 6);
    }
    return;
  }

  if (weaponId === 'crossbow') {
    // Cuerda tensándose en V (#F3D7BF) + virote carmesí (#F2506E) retrocediendo al seguro
    const drawFactor = p < 0.2 ? 0 : p < 0.84 ? (p - 0.2) / 0.64 : 1;
    const limbX = Math.round(originX + drawW * 0.72);
    const topLimbY = Math.round(originY + drawH * 0.12);
    const botLimbY = Math.round(originY + drawH * 0.88);
    const nockX = Math.round(originX + drawW * (0.68 - drawFactor * 0.42));
    const midY = Math.round(originY + drawH * 0.5);

    ctx.strokeStyle = DAWN_PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(limbX, topLimbY);
    ctx.lineTo(nockX, midY);
    ctx.lineTo(limbX, botLimbY);
    ctx.stroke();

    // Virote energético cargando sobre el riel
    const boltLen = Math.round(6 + drawFactor * 10);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(nockX, midY - 1, boltLen, 2);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(nockX + boltLen - 2, midY - 2, 4, 4);

    if (p >= 0.85) {
      const tipX = Math.round(originX + drawW * 0.94);
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(tipX - 4, midY - 1, 8, 2);
      ctx.fillRect(tipX - 1, midY - 4, 2, 8);
    }
    return;
  }

  // SMG: caída del cargador gastado (0..0.34), inserción del cargador nuevo (0.34..0.74), chispa de cerrojo (0.74..1)
  if (p < 0.34) {
    const dropT = p / 0.34;
    const mx = Math.round(originX + drawW * 0.52 - dropT * 4);
    const my = Math.round(originY + drawH * 0.72 + dropT * 18);
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(mx - 1, my - 1, 6, 11);
    ctx.fillStyle = DAWN_PALETTE.slate;
    ctx.fillRect(mx, my, 4, 9);
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.fillRect(mx, my, 2, 7);
  } else if (p < 0.74) {
    const loadT = (p - 0.34) / 0.4;
    const mx = Math.round(originX + drawW * 0.54);
    const my = Math.round(originY + drawH * 0.72 + (1 - loadT) * 16);
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(mx - 1, my - 1, 6, 11);
    ctx.fillStyle = DAWN_PALETTE.sage;
    ctx.fillRect(mx, my, 4, 9);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(mx, my, 4, 2);
  } else {
    // Chispa eléctrica del cerrojo (#F2506E / #F3D7BF)
    const sx = Math.round(originX + drawW * 0.42);
    const sy = Math.round(originY + drawH * 0.14);
    ctx.fillStyle = DAWN_PALETTE.crimson;
    ctx.fillRect(sx - 4, sy - 2, 3, 2);
    ctx.fillRect(sx - 1, sy, 3, 2);
    ctx.fillRect(sx + 2, sy - 2, 3, 2);
    ctx.fillStyle = DAWN_PALETTE.cream;
    ctx.fillRect(sx - 1, sy - 1, 2, 2);
  }
}
