import { DAWN_PALETTE, GameState } from '../models/game.models';

export const MAP_CHUNK_SIZE = 512;
const MAX_CACHED_CHUNKS = 24;
const TILE_SIZE = 32;

export type GothicLandmarkKind =
  | 'sanctuary'
  | 'cathedral_ruins'
  | 'arcane_circle'
  | 'demonic_rift'
  | 'library_wreck'
  | 'forest_graveyard';

interface WindGrassTuft {
  readonly x: number;
  readonly y: number;
  readonly blades: number;
  readonly tall: boolean;
  readonly phase: number;
}

interface FloorCandleSpot {
  readonly x: number;
  readonly y: number;
  readonly phase: number;
}

interface FloorFissureSpot {
  readonly x: number;
  readonly y: number;
  readonly variant: number;
}

interface FloorArcaneSpot {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

interface FlutterPageSpot {
  readonly x: number;
  readonly y: number;
  readonly phase: number;
}

interface CachedMapChunk {
  readonly key: string;
  readonly cx: number;
  readonly cy: number;
  readonly canvas: HTMLCanvasElement;
  readonly grassTufts: readonly WindGrassTuft[];
  readonly candles: readonly FloorCandleSpot[];
  readonly fissures: readonly FloorFissureSpot[];
  readonly arcaneSpots: readonly FloorArcaneSpot[];
  readonly flutterPages: readonly FlutterPageSpot[];
}

/**
 * Hash determinista 2D (0..1) sin estado global para generar un mundo infinito consistente
 * donde cada coordenada conserva siempre sus ruinas, libros, grietas y vegetación.
 */
export function hashMap2D(ix: number, iy: number, salt = 0): number {
  let h = Math.imul(ix + salt * 131, 374761393) ^ Math.imul(iy - salt * 97, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function resolveChunkLandmark(cx: number, cy: number): GothicLandmarkKind {
  if ((cx === 0 || cx === -1) && (cy === 0 || cy === -1)) {
    return 'sanctuary';
  }
  const h = hashMap2D(cx, cy, 19);
  if (h < 0.22) return 'cathedral_ruins';
  if (h < 0.42) return 'arcane_circle';
  if (h < 0.60) return 'demonic_rift';
  if (h < 0.78) return 'library_wreck';
  return 'forest_graveyard';
}

class GothicGroundChunkCache {
  private readonly cache = new Map<string, CachedMapChunk>();

  getChunk(cx: number, cy: number): CachedMapChunk | null {
    const key = `${cx},${cy}`;
    const existing = this.cache.get(key);
    if (existing) {
      // Refrescar orden LRU
      this.cache.delete(key);
      this.cache.set(key, existing);
      return existing;
    }

    const built = buildGothicChunk(cx, cy, key);
    if (!built) {
      return null;
    }

    this.cache.set(key, built);
    if (this.cache.size > MAX_CACHED_CHUNKS) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    return built;
  }

  size(): number {
    return this.cache.size;
  }

  reset(): void {
    this.cache.clear();
  }
}

const groundCache = new GothicGroundChunkCache();

export function resetGothicGroundCacheForTesting(): void {
  groundCache.reset();
}

export function getGothicGroundCacheSizeForTesting(): number {
  return groundCache.size();
}

/**
 * Dibuja el escenario 100% plano y caminable en 360° (sin muros ni obstáculos bloqueantes):
 * - Chunks 512×512 pre-horneados con losas agrietadas en relieve, columnas partidas en el suelo,
 *   arcos derrumbados, libros/grimorios abiertos, relieves penitentes, círculos arcanos y raíces.
 * - Capa viva encima: hierba y helechos mecidos por olas de viento, hojas sueltas temblando,
 *   llamas de velas a ras de piso, pulsos arcanos y grietas demoníacas respirando.
 */
export function drawGothicGround(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camX: number,
  camY: number,
  elapsedSeconds: number
): void {
  const minCx = Math.floor(camX / MAP_CHUNK_SIZE);
  const maxCx = Math.floor((camX + width) / MAP_CHUNK_SIZE);
  const minCy = Math.floor(camY / MAP_CHUNK_SIZE);
  const maxCy = Math.floor((camY + height) / MAP_CHUNK_SIZE);

  // Verificar si existe soporte offscreen (en jsdom headless cae al fallback limpio)
  const probe = groundCache.getChunk(minCx, minCy);
  if (!probe) {
    ctx.fillStyle = DAWN_PALETTE.void;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  const visibleChunks: CachedMapChunk[] = [];
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const chunk = cx === minCx && cy === minCy ? probe : groundCache.getChunk(cx, cy);
      if (!chunk) continue;
      visibleChunks.push(chunk);
      ctx.drawImage(
        chunk.canvas,
        Math.round(cx * MAP_CHUNK_SIZE - camX),
        Math.round(cy * MAP_CHUNK_SIZE - camY)
      );
    }
  }

  // Capa viva del suelo (viento, grietas, runas, hojas sueltas y velas) — cero asignaciones
  drawLivingGroundDetails(ctx, visibleChunks, width, height, camX, camY, elapsedSeconds);
  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * Capa atmosférica nocturna sutil dibujada DESPUÉS del velo nocturno (`drawNightHaloFast`):
 * - Ceniza y esporas lentas en `#57705D` viajando con la misma dirección del viento que la hierba.
 * - Micro-brasas tenues de las velas y grietas cercanas en la penumbra (sin competir con ojos ni gemas).
 */
export function drawGothicNightAtmosphere(
  ctx: CanvasRenderingContext2D,
  state: Readonly<GameState>,
  camX: number,
  camY: number,
  width: number,
  height: number
): void {
  const t = state.elapsedSeconds;

  // 16 motas de ceniza / esporas del bosque flotando muy tenues (nunca distraen del combate)
  ctx.fillStyle = DAWN_PALETTE.sage;
  ctx.globalAlpha = 0.14;
  const parallaxX = camX * 0.65;
  const parallaxY = camY * 0.65;
  const spanW = Math.max(320, width + 40);
  const spanH = Math.max(240, height + 40);

  for (let i = 0; i < 16; i++) {
    const seedX = i * 97.3 + 19;
    const seedY = i * 61.7 + 13;
    const speedX = 11 + (i % 4) * 3.5;
    const speedY = -4.5 - (i % 3) * 1.8;
    const driftY = Math.sin(t * 1.4 + i * 1.3) * 6;
    const sx = (((seedX + t * speedX - parallaxX) % spanW) + spanW) % spanW - 20;
    const sy = (((seedY + t * speedY + driftY - parallaxY) % spanH) + spanH) % spanH - 20;
    const sz = (i & 3) === 0 ? 3 : 2;
    ctx.fillRect(Math.round(sx), Math.round(sy), sz, 2);
  }

  // 4 briznas de ceniza nocturna casi imperceptibles
  ctx.fillStyle = DAWN_PALETTE.cream;
  for (let i = 0; i < 4; i++) {
    const blink = 0.04 + 0.05 * Math.sin(t * 1.8 + i * 1.9);
    if (blink <= 0.05) continue;
    ctx.globalAlpha = blink;
    const sx = (((i * 211 + t * 14 - parallaxX) % spanW) + spanW) % spanW - 20;
    const sy = (((i * 139 - t * 6 + Math.sin(t * 1.2 + i) * 10 - parallaxY) % spanH) + spanH) % spanH - 20;
    ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
  }

  ctx.globalAlpha = 1;
}

// ============================================================================
// 1. Generación y Pre-Horneado Determinista de Chunks 512×512 (Pixel Art 2x)
// ============================================================================

function buildGothicChunk(cx: number, cy: number, key: string): CachedMapChunk | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = MAP_CHUNK_SIZE;
  canvas.height = MAP_CHUNK_SIZE;
  const g = canvas.getContext('2d');
  if (!g) return null;

  g.imageSmoothingEnabled = false;
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(0, 0, MAP_CHUNK_SIZE, MAP_CHUNK_SIZE);

  const grassTufts: WindGrassTuft[] = [];
  const candles: FloorCandleSpot[] = [];
  const fissures: FloorFissureSpot[] = [];
  const arcaneSpots: FloorArcaneSpot[] = [];
  const flutterPages: FlutterPageSpot[] = [];

  const worldX0 = cx * MAP_CHUNK_SIZE;
  const worldY0 = cy * MAP_CHUNK_SIZE;

  // Paso 1: Terreno base con profundidad 3D (losas con bisel Noroeste + tierra orgánica del bosque)
  for (let ty = 0; ty < MAP_CHUNK_SIZE; ty += TILE_SIZE) {
    for (let tx = 0; tx < MAP_CHUNK_SIZE; tx += TILE_SIZE) {
      const wx = worldX0 + tx + 16;
      const wy = worldY0 + ty + 16;
      const gx = Math.floor(wx / TILE_SIZE);
      const gy = Math.floor(wy / TILE_SIZE);
      const n = hashMap2D(gx, gy, 3);
      const n2 = hashMap2D(gx, gy, 11);

      const distCenter = Math.hypot(wx, wy);
      const onCardinalRoad =
        (Math.abs(wx) < 62 && hashMap2D(gx, gy, 5) > 0.14) ||
        (Math.abs(wy) < 62 && hashMap2D(gx, gy, 7) > 0.14);
      const inSanctuary = distCenter < 235;
      const isStoneTile = inSanctuary || onCardinalRoad || n > 0.56;

      if (isStoneTile) {
        drawDetailedFlagstoneTile(g, tx, ty, n, n2, inSanctuary);
        // Pequeños brotes de hierba colándose por juntas de losas rotas fuera del rosetón
        if (!inSanctuary && n2 > 0.84) {
          grassTufts.push({
            x: wx - 10 + Math.round(n * 18),
            y: wy - 8 + Math.round(n2 * 14),
            blades: 3,
            tall: false,
            phase: n * 6.28
          });
        }
      } else {
        drawForestEarthTile(g, tx, ty, n, n2);
        // Hierba y helechos mecidos por el viento en zonas de bosque/tierra
        if (n2 > 0.62) {
          grassTufts.push({
            x: wx - 8 + Math.round(n * 16),
            y: wy - 6 + Math.round(n2 * 14),
            blades: n > 0.35 ? 4 : 3,
            tall: n2 > 0.82,
            phase: n * 6.28 + n2 * 3.14
          });
        }
      }
    }
  }

  // Paso 2: Destrucción dispersa de bajo perfil (escombros con sombra, páginas caídas, calaveras, raíces)
  for (let i = 0; i < 6; i++) {
    const rx = Math.round(40 + hashMap2D(cx * 7 + i, cy * 13 + i, 29) * (MAP_CHUNK_SIZE - 80));
    const ry = Math.round(40 + hashMap2D(cx * 11 + i, cy * 5 + i, 37) * (MAP_CHUNK_SIZE - 80));
    const wx = worldX0 + rx;
    const wy = worldY0 + ry;
    if (Math.hypot(wx, wy) < 130) continue; // mantener despejado el corazón del rosetón

    const kind = hashMap2D(cx + i * 3, cy - i * 5, 43);
    if (kind < 0.28) {
      drawRubbleCluster(g, rx, ry, kind > 0.14);
    } else if (kind < 0.50) {
      drawBrokenColumnSegment(g, rx, ry, kind > 0.39);
    } else if (kind < 0.68) {
      drawFallenBook(g, rx, ry, kind > 0.59);
      flutterPages.push({ x: wx + 14, y: wy + 6, phase: kind * 12 });
    } else if (kind < 0.84) {
      drawFallenTombstone(g, rx, ry);
    } else {
      drawShatteredStainedGlass(g, rx, ry);
    }
  }

  // Paso 3: Landmark principal del chunk (100% plano al ras del suelo, con relieve pixel-art 2x)
  const landmark = resolveChunkLandmark(cx, cy);
  if (landmark === 'sanctuary') {
    const scx = -worldX0;
    const scy = -worldY0;
    drawSanctuaryRoseFloor(g, scx, scy);
    // 4 velas/braseros bajos en el perímetro del rosetón + libros rituales caídos
    const cornerOffsets: [number, number][] = [
      [-118, -118],
      [118, -118],
      [-118, 118],
      [118, 118]
    ];
    for (let i = 0; i < cornerOffsets.length; i++) {
      const [ox, oy] = cornerOffsets[i];
      const lx = scx + ox;
      const ly = scy + oy;
      if (lx >= -16 && lx <= MAP_CHUNK_SIZE + 16 && ly >= -16 && ly <= MAP_CHUNK_SIZE + 16) {
        drawFloorCandlePedestal(g, lx, ly);
        if (lx >= 0 && lx < MAP_CHUNK_SIZE && ly >= 0 && ly < MAP_CHUNK_SIZE) {
          candles.push({ x: ox, y: oy, phase: i * 1.4 });
        }
      }
    }
    // Grimorio abierto + escombros de catedral junto al borde del santuario
    if (cx === 0 && cy === 0) {
      drawFallenBook(g, 92, 54, true);
      flutterPages.push({ x: 108, y: 60, phase: 1.2 });
      drawBrokenArchwayDebris(g, 180, 145);
      drawDemonicFissureBed(g, 152, 22);
      fissures.push({ x: 152, y: 22, variant: 0 });
      arcaneSpots.push({ x: 0, y: 0, radius: 112 });
    } else if (cx === -1 && cy === -1) {
      drawBrokenColumnSegment(g, MAP_CHUNK_SIZE - 155, MAP_CHUNK_SIZE - 95, true);
      drawFallenBook(g, MAP_CHUNK_SIZE - 75, MAP_CHUNK_SIZE - 140, false);
      flutterPages.push({ x: -60, y: -134, phase: 2.7 });
    } else if (cx === 0 && cy === -1) {
      drawCarvedPenitentCross(g, 145, MAP_CHUNK_SIZE - 130);
    } else if (cx === -1 && cy === 0) {
      drawShatteredStainedGlass(g, MAP_CHUNK_SIZE - 140, 130);
      drawFallenTombstone(g, MAP_CHUNK_SIZE - 185, 80);
    }
  } else {
    const lx = Math.round(150 + hashMap2D(cx, cy, 61) * 212);
    const ly = Math.round(150 + hashMap2D(cx, cy, 67) * 212);
    const wx = worldX0 + lx;
    const wy = worldY0 + ly;

    if (landmark === 'cathedral_ruins') {
      drawCarvedPenitentCross(g, lx, ly);
      drawBrokenArchwayDebris(g, lx + 46, ly - 24);
      drawShatteredStainedGlass(g, lx - 38, ly + 22);
      drawFloorCandlePedestal(g, lx - 34, ly - 28);
      candles.push({ x: wx - 34, y: wy - 28, phase: lx * 0.05 });
    } else if (landmark === 'arcane_circle') {
      drawArcaneFloorCircle(g, lx, ly, 58);
      drawFallenBook(g, lx - 44, ly + 36, true);
      drawFallenBook(g, lx + 40, ly - 32, false);
      flutterPages.push({ x: wx - 28, y: wy + 42, phase: 0.9 });
      arcaneSpots.push({ x: wx, y: wy, radius: 58 });
      drawFloorCandlePedestal(g, lx, ly - 64);
      candles.push({ x: wx, y: wy - 64, phase: 2.1 });
    } else if (landmark === 'demonic_rift') {
      drawScorchedCrater(g, lx, ly);
      drawDemonicFissureBed(g, lx, ly);
      drawBrokenColumnSegment(g, lx - 54, ly + 30, false);
      fissures.push({ x: wx, y: wy, variant: Math.abs(cx + cy) % 2 });
    } else if (landmark === 'library_wreck') {
      // Ruina de biblioteca/scriptorium con varios libros, pergaminos y atril partido en el suelo
      drawBrokenLecternRubble(g, lx, ly);
      drawFallenBook(g, lx - 28, ly - 16, true);
      drawFallenBook(g, lx + 26, ly + 14, false);
      drawFallenBook(g, lx - 12, ly + 32, false);
      drawShatteredStainedGlass(g, lx + 34, ly - 22);
      flutterPages.push({ x: wx - 12, y: wy - 10, phase: 0.4 });
      flutterPages.push({ x: wx + 40, y: wy + 20, phase: 3.1 });
      drawFloorCandlePedestal(g, lx - 44, ly + 12);
      candles.push({ x: wx - 44, y: wy + 12, phase: 1.7 });
    } else {
      // Claro del cementerio del bosque: lápidas caídas, raíces gruesas y cráter de árbol muerto
      drawFlatDeadStumpAndRoots(g, lx, ly);
      drawFallenTombstone(g, lx - 48, ly - 18);
      drawFallenTombstone(g, lx + 42, ly + 26);
      drawRubbleCluster(g, lx + 24, ly - 36, true);
    }
  }

  // Velo nocturno profundo estilo 20 Minutes Till Dawn: oscurece casi por completo el suelo hacia #252130
  // para que el relieve gótico se intuya con sutileza y el 100% del foco visual quede en los enemigos.
  g.fillStyle = 'rgba(37, 33, 48, 0.80)';
  g.fillRect(0, 0, MAP_CHUNK_SIZE, MAP_CHUNK_SIZE);

  return {
    key,
    cx,
    cy,
    canvas,
    grassTufts,
    candles,
    fissures,
    arcaneSpots,
    flutterPages
  };
}

// ============================================================================
// 2. Primitivas Pixel-Art 2x de Suelo con Relieve (Luz Noroeste -> Sombra Sureste)
// ============================================================================

function drawDetailedFlagstoneTile(
  g: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  n: number,
  n2: number,
  inSanctuary: boolean
): void {
  // Junta profunda (#252130) + leve variación de tono de losa
  if (n > 0.82) {
    g.fillStyle = 'rgba(37, 33, 48, 0.22)';
    g.fillRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  // Bisel superior-izquierdo tenue (da volumen 3D real a cada baldosa)
  g.fillStyle = 'rgba(87, 112, 93, 0.26)';
  g.fillRect(tx + 2, ty + 2, TILE_SIZE - 6, 2);
  g.fillRect(tx + 2, ty + 2, 2, TILE_SIZE - 6);

  // Sombra inferior-derecha y junturas de piedra (#252130)
  g.fillStyle = 'rgba(37, 33, 48, 0.65)';
  g.fillRect(tx, ty + TILE_SIZE - 2, TILE_SIZE, 2);
  g.fillRect(tx + TILE_SIZE - 2, ty, 2, TILE_SIZE);

  // Esquina astillada / grieta de desgaste en losas
  if (n < 0.34) {
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 6, ty + 10, 6, 2);
    g.fillRect(tx + 10, ty + 12, 4, 2);
    g.fillRect(tx + 12, ty + 14, 2, 6);
    g.fillStyle = 'rgba(87, 112, 93, 0.35)';
    g.fillRect(tx + 6, ty + 8, 4, 2);
  } else if (n2 > 0.78) {
    // Piedra partida en diagonal
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 18, ty + 6, 2, 6);
    g.fillRect(tx + 16, ty + 12, 2, 4);
    g.fillRect(tx + 14, ty + 16, 4, 2);
  }

  // Musgo en las juntas fuera del santuario central
  if (!inSanctuary && n2 < 0.26) {
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 2, ty + 4, 8, 4);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(tx + 2, ty + 2, 8, 2);
    g.fillRect(tx + 2, ty + 4, 4, 2);
  }
}

function drawForestEarthTile(
  g: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  n: number,
  n2: number
): void {
  // Depresión oscura de tierra húmeda
  if (n < 0.32) {
    g.fillStyle = 'rgba(37, 33, 48, 0.34)';
    g.fillRect(tx + 4, ty + 6, 20, 12);
    g.fillRect(tx + 8, ty + 4, 12, 16);
  }

  // Raíz superficial con volumen (sombra abajo + lomo salvia arriba)
  if (n >= 0.32 && n < 0.44) {
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 4, ty + 16, 12, 4);
    g.fillRect(tx + 14, ty + 18, 12, 4);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(tx + 4, ty + 14, 10, 2);
    g.fillRect(tx + 14, ty + 16, 10, 2);
  } else if (n2 < 0.16) {
    // Guijarros y piedras chicas con sombra 3D
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 10, ty + 14, 8, 6);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(tx + 10, ty + 12, 6, 4);
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 22, ty + 22, 6, 4);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(tx + 22, ty + 20, 4, 2);
  } else if (n2 > 0.88) {
    // Hojas caídas y musgo raso
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(tx + 8, ty + 10, 4, 2);
    g.fillRect(tx + 18, ty + 20, 4, 2);
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(tx + 10, ty + 12, 4, 2);
  }
}

function drawRubbleCluster(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  withBone: boolean
): void {
  // Bloque de mampostería roto con relieve Noroeste + sombra Sureste
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 12, cy - 4, 18, 12);
  g.fillRect(cx + 4, cy + 2, 12, 10);
  g.fillRect(cx - 16, cy + 6, 8, 6);

  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 10, cy - 6, 14, 10);
  g.fillRect(cx + 6, cy, 8, 8);

  // Bisel iluminado en salvia (#57705D)
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 10, cy - 6, 12, 2);
  g.fillRect(cx - 10, cy - 6, 2, 8);
  g.fillRect(cx + 6, cy, 6, 2);
  g.fillRect(cx - 16, cy + 4, 6, 2);

  // Grieta interna
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 4, cy - 4, 2, 6);

  if (withBone) {
    // Hueso/fragmento antiguo roto a ras de piso (#F3D7BF discreto)
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(cx + 8, cy - 8, 10, 4);
    g.fillStyle = DAWN_PALETTE.cream;
    g.fillRect(cx + 9, cy - 7, 8, 2);
  }
}

function drawBrokenColumnSegment(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  horizontal: boolean
): void {
  // Tambor de columna gótica partida y acostada en el suelo (con estrías y sombra profunda)
  const w = horizontal ? 34 : 20;
  const h = horizontal ? 18 : 30;
  const x0 = cx - Math.round(w / 2);
  const y0 = cy - Math.round(h / 2);

  // Sombra proyectada Sureste
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(x0 + 4, y0 + 4, w, h);
  // Contorno del cilindro de piedra
  g.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
  // Cuerpo de piedra
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(x0, y0, w, h);
  // Borde superior iluminado y estrías góticas (#57705D)
  g.fillStyle = DAWN_PALETTE.sage;
  if (horizontal) {
    g.fillRect(x0, y0, w - 4, 4);
    g.fillRect(x0 + 2, y0 + 6, w - 8, 2);
    g.fillRect(x0 + 4, y0 + 12, w - 10, 2);
    // Corte fracturado en el extremo derecho
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(x0 + w - 4, y0 + 2, 4, 4);
    g.fillRect(x0 + w - 6, y0 + 8, 6, 4);
  } else {
    g.fillRect(x0, y0, 4, h - 4);
    g.fillRect(x0 + 6, y0 + 2, 2, h - 8);
    g.fillRect(x0 + 12, y0 + 4, 2, h - 10);
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(x0 + 2, y0 + h - 4, 6, 4);
  }
}

function drawBrokenArchwayDebris(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Restos de un arco gótico colapsado plano sobre la tierra + reja de hierro partida
  drawRubbleCluster(g, cx - 18, cy + 8, false);
  drawBrokenColumnSegment(g, cx + 10, cy - 6, true);

  // Reja de hierro forjado caída plana (#252130 con filos #57705D)
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 26, cy - 16, 26, 2);
  g.fillRect(cx - 24, cy - 8, 24, 2);
  for (let i = 0; i < 4; i++) {
    const bx = cx - 22 + i * 6;
    g.fillRect(bx, cy - 22, 2, 18);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(bx, cy - 22, 2, 2);
    g.fillStyle = DAWN_PALETTE.void;
  }
}

function drawFallenBook(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  crimsonSeal: boolean
): void {
  // Grimorio / libro sagrado abierto caído en el suelo (relieve 2x con tapas, páginas y marcador)
  // Sombra
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 11, cy - 6, 24, 16);
  // Tapas de cuero oscuro (#57705D / #252130)
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 10, cy - 6, 20, 14);
  // Lomo central hundido
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 1, cy - 6, 2, 14);
  // Páginas abiertas en crema (#F3D7BF) con líneas de escritura gótica
  g.fillStyle = DAWN_PALETTE.cream;
  g.fillRect(cx - 8, cy - 5, 7, 10);
  g.fillRect(cx + 1, cy - 5, 7, 10);
  // Renglones de tinta oscura sobre las hojas
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 7, cy - 3, 5, 1);
  g.fillRect(cx - 7, cy - 1, 4, 1);
  g.fillRect(cx - 7, cy + 1, 5, 1);
  g.fillRect(cx + 2, cy - 3, 5, 1);
  g.fillRect(cx + 2, cy - 1, 5, 1);
  g.fillRect(cx + 2, cy + 1, 4, 1);
  // Sello o cinta carmesí (#F2506E) en libros demoníacos/rituales
  if (crimsonSeal) {
    g.fillStyle = DAWN_PALETTE.crimson;
    g.fillRect(cx + 3, cy + 3, 3, 2);
    g.fillRect(cx - 1, cy + 6, 2, 4);
  }
}

function drawBrokenLecternRubble(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Atril / mesa de scriptorium astillada en el suelo
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 18, cy - 8, 36, 18);
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 16, cy - 8, 32, 14);
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 16, cy - 8, 28, 2);
  g.fillRect(cx - 10, cy - 4, 18, 2);
  // Tablas rotas
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 2, cy - 8, 4, 16);
  g.fillRect(cx + 8, cy - 4, 2, 10);
}

function drawFallenTombstone(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Lápida caída y quebrada horizontalmente con bisel 3D y musgo
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 18, cy - 8, 38, 20);
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 16, cy - 10, 32, 16);
  // Borde Noroeste iluminado + marco grabado
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 16, cy - 10, 30, 2);
  g.fillRect(cx - 16, cy - 10, 2, 14);
  // Cruz grabada en la losa
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 8, cy - 4, 10, 2);
  g.fillRect(cx - 4, cy - 7, 2, 8);
  // Fractura transversal
  g.fillRect(cx + 4, cy - 10, 2, 8);
  g.fillRect(cx + 6, cy - 2, 2, 8);
  // Musgo en la esquina
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx + 10, cy + 2, 8, 4);
}

function drawCarvedPenitentCross(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Cruz penitente estilo Blasphemous tallada en bajorrelieve sobre losa hundida (100% caminable)
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 12, cy - 40, 24, 80);
  g.fillRect(cx - 34, cy - 20, 68, 20);

  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 10, cy - 38, 20, 76);
  g.fillRect(cx - 32, cy - 18, 64, 16);

  // Relieve superior-izquierdo salvia
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 8, cy - 36, 4, 70);
  g.fillRect(cx - 30, cy - 16, 58, 4);

  // Corona de espinas grabada en el cruce
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 8, cy - 14, 16, 12);
  g.fillStyle = DAWN_PALETTE.crimson;
  g.fillRect(cx - 2, cy - 10, 4, 4);
}

function drawShatteredStainedGlass(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Fragmentos de vitral gótico roto dispersos en el suelo (guiño Castlevania / Catedral)
  const shards: [number, number, number, number, string][] = [
    [-14, -6, 6, 4, DAWN_PALETTE.crimson],
    [-4, 4, 4, 4, DAWN_PALETTE.cream],
    [6, -8, 6, 4, DAWN_PALETTE.sage],
    [12, 4, 4, 6, DAWN_PALETTE.crimson],
    [-10, 10, 6, 2, DAWN_PALETTE.sage],
    [2, -2, 4, 2, DAWN_PALETTE.cream]
  ];
  for (const [ox, oy, w, h, col] of shards) {
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(cx + ox - 1, cy + oy - 1, w + 2, h + 2);
    g.fillStyle = col;
    g.fillRect(cx + ox, cy + oy, w, h);
  }
}

function drawScorchedCrater(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Cráter plano en capas concéntricas con borde de tierra levantada (relieve 3D)
  g.fillStyle = 'rgba(37, 33, 48, 0.58)';
  g.beginPath();
  g.arc(cx, cy, 48, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = DAWN_PALETTE.sage;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx - 1, cy - 1, 46, Math.PI * 0.85, Math.PI * 1.85);
  g.stroke();

  g.fillStyle = DAWN_PALETTE.void;
  g.beginPath();
  g.arc(cx, cy, 24, 0, Math.PI * 2);
  g.fill();
}

function drawDemonicFissureBed(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Grieta profunda tallada en la piedra (el latido carmesí se dibuja vivo encima)
  g.strokeStyle = DAWN_PALETTE.void;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(cx - 38, cy + 12);
  g.lineTo(cx - 14, cy + 2);
  g.lineTo(cx + 4, cy);
  g.lineTo(cx + 34, cy - 14);
  g.moveTo(cx + 4, cy);
  g.lineTo(cx + 22, cy + 20);
  g.moveTo(cx - 14, cy + 2);
  g.lineTo(cx - 26, cy - 18);
  g.stroke();

  // Bordes astillados salvia
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 18, cy - 4, 6, 2);
  g.fillRect(cx + 10, cy - 8, 6, 2);
  g.fillRect(cx + 12, cy + 12, 4, 2);
}

function drawFlatDeadStumpAndRoots(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Tocón bajo cortado al ras y raíces retorcidas extendidas por la tierra (100% caminable)
  const roots: [number, number, number, number][] = [
    [-34, -8, 22, 4],
    [12, -12, 24, 4],
    [-28, 12, 20, 4],
    [10, 14, 26, 4],
    [-8, -28, 4, 18],
    [4, 12, 4, 20]
  ];
  for (const [rx, ry, rw, rh] of roots) {
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(cx + rx, cy + ry + 2, rw, rh);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(cx + rx, cy + ry, Math.max(2, rw - 2), Math.max(2, rh - 2));
  }

  // Anillo del tocón cortado con anillos concéntricos
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 14, cy - 10, 28, 22);
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 12, cy - 10, 24, 18);
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 10, cy - 8, 20, 14);
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 6, cy - 4, 12, 6);
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 4, cy - 2, 8, 2);
}

function drawSanctuaryRoseFloor(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Gran Rosetón Gótico incrustado al ras del suelo con anillos en relieve 3D
  g.save();
  g.translate(cx, cy);

  // Sombra exterior del anillo tallado
  g.strokeStyle = DAWN_PALETTE.void;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(2, 2, 132, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = DAWN_PALETTE.sage;
  g.lineWidth = 2.4;
  for (const r of [132, 112, 68, 28]) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }

  // 8 radios góticos + tréboles/pétalos de vitral tallados en piedra
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.beginPath();
    g.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
    g.lineTo(Math.cos(a) * 132, Math.sin(a) * 132);
    g.stroke();

    const pa = a + Math.PI / 8;
    g.beginPath();
    g.arc(Math.cos(pa) * 90, Math.sin(pa) * 90, 17, 0, Math.PI * 2);
    g.stroke();

    // Pequeño relieve de piedra en los 8 nodos exteriores
    const nx = Math.round(Math.cos(a) * 122);
    const ny = Math.round(Math.sin(a) * 122);
    g.fillStyle = DAWN_PALETTE.void;
    g.fillRect(nx - 3, ny - 3, 6, 6);
    g.fillStyle = DAWN_PALETTE.sage;
    g.fillRect(nx - 2, ny - 2, 4, 4);
  }
  g.restore();
}

function drawArcaneFloorCircle(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = DAWN_PALETTE.void;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(1, 1, radius, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = DAWN_PALETTE.sage;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, radius, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(0, 0, radius - 10, 0, Math.PI * 2);
  g.stroke();

  // Pentagrama / estrella arcana tallada
  g.beginPath();
  for (let i = 0; i <= 5; i++) {
    const idx = (i * 2) % 5;
    const a = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
    const x = Math.cos(a) * (radius - 10);
    const y = Math.sin(a) * (radius - 10);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  g.restore();
}

function drawFloorCandlePedestal(g: CanvasRenderingContext2D, cx: number, cy: number): void {
  // Pequeña base circular de velas en el suelo (bajo perfil, nunca estorba)
  g.fillStyle = DAWN_PALETTE.void;
  g.fillRect(cx - 8, cy - 5, 16, 12);
  g.fillStyle = DAWN_PALETTE.slate;
  g.fillRect(cx - 6, cy - 5, 12, 9);
  g.fillStyle = DAWN_PALETTE.sage;
  g.fillRect(cx - 6, cy - 5, 10, 2);
  // 2 velitas de cera crema
  g.fillStyle = DAWN_PALETTE.cream;
  g.fillRect(cx - 3, cy - 4, 2, 5);
  g.fillRect(cx + 1, cy - 2, 2, 4);
}

// ============================================================================
// 3. Capa Viva del Suelo (Hierba con Viento, Hojas Sueltas, Velas, Grietas, Runas)
// ============================================================================

function drawLivingGroundDetails(
  ctx: CanvasRenderingContext2D,
  chunks: readonly CachedMapChunk[],
  width: number,
  height: number,
  camX: number,
  camY: number,
  t: number
): void {
  const pulse = 0.08 + 0.08 * Math.sin(t * 2.6);

  // 1. Hierba y helechos mecidos por el viento (sombra nocturna muy tenue para cero distracción)
  ctx.globalAlpha = 0.2;
  for (let c = 0; c < chunks.length; c++) {
    const tufts = chunks[c].grassTufts;
    for (let i = 0; i < tufts.length; i++) {
      const tuft = tufts[i];
      const sx = tuft.x - camX;
      const sy = tuft.y - camY;
      if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

      const gust =
        Math.sin(t * 2.2 + tuft.x * 0.011 + tuft.y * 0.007) +
        0.45 * Math.sin(t * 4.5 + tuft.phase);
      const swayTip = Math.round(gust * (tuft.tall ? 3.0 : 2.0));
      const swayMid = Math.round(swayTip * 0.5);

      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(Math.round(sx - 6), Math.round(sy + 2), tuft.blades * 4 + 2, 2);

      ctx.fillStyle = DAWN_PALETTE.sage;
      for (let b = 0; b < tuft.blades; b++) {
        const bx = Math.round(sx - 4 + b * 4);
        const hSteps = tuft.tall && (b === 1 || b === 2) ? 3 : 2;
        ctx.fillRect(bx, Math.round(sy - 2), 2, 4);
        ctx.fillRect(bx + swayMid, Math.round(sy - 5), 2, 3);
        if (hSteps === 3) {
          ctx.fillRect(bx + swayTip, Math.round(sy - 8), 2, 3);
        }
      }
    }
  }

  // 2. Páginas sueltas de libros caídos temblando casi translúcidas (nunca compiten con gemas de XP)
  ctx.globalAlpha = 0.13;
  for (let c = 0; c < chunks.length; c++) {
    const pages = chunks[c].flutterPages;
    for (let i = 0; i < pages.length; i++) {
      const pg = pages[i];
      const sx = pg.x - camX;
      const sy = pg.y - camY;
      if (sx < -16 || sx > width + 16 || sy < -16 || sy > height + 16) continue;
      const flutter = Math.sin(t * 3.1 + pg.phase) > 0.55 ? 2 : 0;
      ctx.fillStyle = DAWN_PALETTE.void;
      ctx.fillRect(Math.round(sx - 2), Math.round(sy + 1), 6, 4);
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(Math.round(sx - 2 + flutter), Math.round(sy - flutter * 0.5), 5, 3);
      ctx.fillStyle = DAWN_PALETTE.slate;
      ctx.fillRect(Math.round(sx - 1 + flutter), Math.round(sy + 1 - flutter * 0.5), 3, 1);
    }
  }

  // 3. Grietas demoníacas con latido carmesí muy apagado bajo la piedra
  for (let c = 0; c < chunks.length; c++) {
    const fissures = chunks[c].fissures;
    for (let i = 0; i < fissures.length; i++) {
      const f = fissures[i];
      const sx = f.x - camX;
      const sy = f.y - camY;
      if (sx < -48 || sx > width + 48 || sy < -48 || sy > height + 48) continue;

      ctx.globalAlpha = pulse;
      ctx.strokeStyle = DAWN_PALETTE.crimson;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - 34, sy + 11);
      ctx.lineTo(sx - 14, sy + 2);
      ctx.lineTo(sx + 4, sy);
      ctx.lineTo(sx + 30, sy - 12);
      ctx.moveTo(sx + 4, sy);
      ctx.lineTo(sx + 20, sy + 17);
      ctx.stroke();

      const emberT = (t * 0.5 + f.variant * 0.4) % 1;
      if (emberT < 0.7) {
        ctx.fillStyle = DAWN_PALETTE.crimson;
        ctx.fillRect(
          Math.round(sx + Math.sin(emberT * 7) * 6),
          Math.round(sy - 3 - emberT * 12),
          2,
          2
        );
      }
    }
  }

  // 4. Destellos arcanos tenues viajando por círculos mágicos y el rosetón central
  ctx.fillStyle = DAWN_PALETTE.sage;
  for (let c = 0; c < chunks.length; c++) {
    const spots = chunks[c].arcaneSpots;
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const sx = sp.x - camX;
      const sy = sp.y - camY;
      if (sx < -140 || sx > width + 140 || sy < -140 || sy > height + 140) continue;

      const angle = t * 0.65 + i;
      ctx.globalAlpha = 0.12 + 0.08 * Math.sin(t * 3 + i);
      ctx.fillRect(
        Math.round(sx + Math.cos(angle) * sp.radius) - 1,
        Math.round(sy + Math.sin(angle) * sp.radius) - 1,
        2,
        2
      );
      ctx.fillRect(
        Math.round(sx + Math.cos(angle + Math.PI) * sp.radius) - 1,
        Math.round(sy + Math.sin(angle + Math.PI) * sp.radius) - 1,
        2,
        2
      );
    }
  }

  // 5. Llamas tenues en las velitas bajas del santuario y ruinas (nunca distraen de balas/ojos)
  for (let c = 0; c < chunks.length; c++) {
    const candles = chunks[c].candles;
    for (let i = 0; i < candles.length; i++) {
      const cd = candles[i];
      const sx = cd.x - camX;
      const sy = cd.y - camY;
      if (sx < -20 || sx > width + 20 || sy < -20 || sy > height + 20) continue;

      const f = Math.floor(t * 7 + cd.phase) % 3;
      const sway = f === 1 ? -1 : f === 2 ? 1 : 0;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = DAWN_PALETTE.crimson;
      ctx.fillRect(Math.round(sx - 4 + sway), Math.round(sy - 9), 4, 5);
      ctx.fillRect(Math.round(sx + sway), Math.round(sy - 7), 4, 4);
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = DAWN_PALETTE.cream;
      ctx.fillRect(Math.round(sx - 3 + sway), Math.round(sy - 8), 2, 3);
      ctx.fillRect(Math.round(sx + 1 + sway), Math.round(sy - 6), 2, 2);
    }
  }

  ctx.globalAlpha = 1;
}
