#!/usr/bin/env node
/**
 * Post-procesador determinista de tiras horizontales de sprites de enemigos y jefes.
 * - Remueve fondo chroma #FF00FF via flood-fill desde los 4 bordes (protege #F2506E interno).
 * - Separa N frames horizontales (por defecto 4), mide el bounding box exacto y los alinea
 *   a la misma línea base inferior para evitar saltos entre frames.
 * - Remuestrea a grilla lógica fija mediante voto mayoritario de bloques (cero mixels / cero blur)
 *   o detección de escala nativa (`--auto-report`).
 * - Cuantiza estrictamente a la paleta oficial de 5 colores con alfa binario (0 / 255).
 *
 * Uso:
 *   node scripts/process-enemy-strip.mjs <input.png> <output.png> --frame-w 36 --frame-h 36 [--frames 4] [--margin 1] [--preserve-outline]
 *   node scripts/process-enemy-strip.mjs <input.png> --inspect
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PALETTE = [
  { key: 'V', hex: '#252130', r: 0x25, g: 0x21, b: 0x30 },
  { key: 'S', hex: '#2B3346', r: 0x2b, g: 0x33, b: 0x46 },
  { key: 'G', hex: '#57705D', r: 0x57, g: 0x70, b: 0x5d },
  { key: 'C', hex: '#F3D7BF', r: 0xf3, g: 0xd7, b: 0xbf },
  { key: 'R', hex: '#F2506E', r: 0xf2, g: 0x50, b: 0x6e },
];

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
    throw new Error(`No es un PNG válido: ${filePath}`);
  }
  let off = 8, w = 0, h = 0, colorType = 0;
  const idats = [];
  let palette = null, trns = null;

  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idats.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }

  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : 1;
  const stride = w * bpp;
  const px = new Uint8Array(h * stride);
  let pos = 0;

  for (let y = 0; y < h; y++) {
    const f = raw[pos++];
    const rs = y * stride, ps = (y - 1) * stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[pos++];
      const a = x >= bpp ? px[rs + x - bpp] : 0;
      const b = y > 0 ? px[ps + x] : 0;
      const c = y > 0 && x >= bpp ? px[ps + x - bpp] : 0;
      px[rs + x] =
        f === 1 ? (v + a) & 255 :
        f === 2 ? (v + b) & 255 :
        f === 3 ? (v + ((a + b) >> 1)) & 255 :
        f === 4 ? (v + paeth(a, b, c)) & 255 : v;
    }
  }

  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    if (colorType === 6) {
      rgba.set(px.subarray(i * 4, i * 4 + 4), i * 4);
    } else if (colorType === 2) {
      rgba[i * 4] = px[i * 3];
      rgba[i * 4 + 1] = px[i * 3 + 1];
      rgba[i * 4 + 2] = px[i * 3 + 2];
      rgba[i * 4 + 3] = 255;
    } else if (colorType === 3) {
      const idx = px[i];
      rgba[i * 4] = palette[idx * 3];
      rgba[i * 4 + 1] = palette[idx * 3 + 1];
      rgba[i * 4 + 2] = palette[idx * 3 + 2];
      rgba[i * 4 + 3] = trns && idx < trns.length ? trns[idx] : 255;
    } else if (colorType === 4) {
      rgba[i * 4] = px[i * 2];
      rgba[i * 4 + 1] = px[i * 2];
      rgba[i * 4 + 2] = px[i * 2];
      rgba[i * 4 + 3] = px[i * 2 + 1];
    }
  }
  return { w, h, rgba };
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const t = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.subarray(y * w * 4, (y + 1) * w * 4)).copy(raw, y * (w * 4 + 1) + 1);
  }
  const sig = Buffer.from('89504e470d0a1a0a', 'hex');
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function isMagentaBg(r, g, b) {
  // Generoso contra compresión JPEG del fondo #FF00FF pero seguro contra carmesí #F2506E (b <= 135)
  const magentaScore = (r + b) * 0.5 - g;
  return r >= 150 && b >= 145 && g <= 125 && magentaScore >= 75 && Math.abs(r - b) <= 95;
}

function isMagentaHalo(r, g, b) {
  const rbMin = Math.min(r, b);
  return rbMin > g + 35 && b > 105 && r > 120 && Math.abs(r - b) <= 90;
}

function buildBgMask(w, h, rgba) {
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    const idx = y * w + x;
    if (bg[idx]) return;
    const p = idx * 4;
    if (rgba[p + 3] < 128 || isMagentaBg(rgba[p], rgba[p + 1], rgba[p + 2])) {
      bg[idx] = 1;
      stack.push(idx);
    }
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length > 0) {
    const idx = stack.pop();
    const x = idx % w;
    const y = (idx / w) | 0;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  // Limpiar bolsones cerrados de chroma #FF00FF (entre brazo y torso, báculo y túnica, etc.)
  // #F2506E tiene b=110 y g=80; el chroma magenta puro tiene b>=175 y |r-b|<=65.
  for (let i = 0; i < w * h; i++) {
    if (bg[i]) continue;
    const p = i * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    if (r >= 175 && b >= 165 && g <= 110 && Math.abs(r - b) <= 65 && (r + b) * 0.5 - g >= 95) {
      bg[i] = 1;
    }
  }

  // Segunda pasada fina: limpiar halo magenta de 1-2 px contiguo al fondo (sin comerse ojos #F2506E)
  for (let pass = 0; pass < 2; pass++) {
    const mark = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (bg[idx]) continue;
        const p = idx * 4;
        const hasBg = bg[idx - 1] || bg[idx + 1] || bg[idx - w] || bg[idx + w];
        if (hasBg && isMagentaHalo(rgba[p], rgba[p + 1], rgba[p + 2])) {
          mark.push(idx);
        }
      }
    }
    for (const idx of mark) bg[idx] = 1;
  }
  return bg;
}

function quantizeColor(r, g, b) {
  // Protección explícita del carmesí #F2506E (b=110) evitando fringe rosado de #F3D7BF + #FF00FF (b>=145)
  if (r >= 175 && r - g >= 70 && b <= 132 && r >= b + 45) {
    return 4; // R (#F2506E)
  }
  // Protección sutil de crema #F3D7BF para cuernos/colmillos/reflejos pequeños
  if (r >= 180 && g >= 155 && b >= 120) {
    return 3; // C (#F3D7BF)
  }
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PALETTE.length; i++) {
    const c = PALETTE[i];
    const dr = r - c.r;
    const dg = g - c.g;
    const db = b - c.b;
    // Distancia perceptual ponderada
    const d = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

function findFramesByX(w, h, bg, expectedFrames) {
  // Proyección vertical para separar frames aunque haya 1 px separado del báculo
  const colCounts = new Int32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!bg[y * w + x]) colCounts[x]++;
    }
  }
  const minColPx = 3;
  const rawSpans = [];
  let inSpan = false;
  let start = 0;
  for (let x = 0; x < w; x++) {
    const active = colCounts[x] >= minColPx;
    if (active && !inSpan) { inSpan = true; start = x; }
    else if (!active && inSpan) {
      inSpan = false;
      if (x - start >= 12) rawSpans.push({ x0: start, x1: x - 1 });
    }
  }
  if (inSpan && w - start >= 12) rawSpans.push({ x0: start, x1: w - 1 });

  // Si hay más tramos que frames esperados (ej. báculo separado), fusionar el gap más chico
  while (rawSpans.length > expectedFrames) {
    let bestIdx = 0;
    let bestGap = Infinity;
    for (let i = 0; i < rawSpans.length - 1; i++) {
      const gap = rawSpans[i + 1].x0 - rawSpans[i].x1;
      if (gap < bestGap) { bestGap = gap; bestIdx = i; }
    }
    rawSpans.splice(bestIdx, 2, { x0: rawSpans[bestIdx].x0, x1: rawSpans[bestIdx + 1].x1 });
  }

  return rawSpans.map((sp) => {
    let y0 = h, y1 = 0, x0 = sp.x1, x1 = sp.x0, count = 0;
    for (let y = 0; y < h; y++) {
      for (let x = sp.x0; x <= sp.x1; x++) {
        if (!bg[y * w + x]) {
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          count++;
        }
      }
    }
    return { x0, x1, y0, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, count };
  });
}

function estimateNativeStep(w, h, rgba, bg, span) {
  // Mide longitudes de corridas horizontales y verticales de píxeles cuantizados dentro del frame
  const hist = new Map();
  const addRun = (len) => {
    if (len >= 3 && len <= 22) hist.set(len, (hist.get(len) ?? 0) + 1);
  };
  for (let y = span.y0; y <= span.y1; y += 2) {
    let prev = -1, run = 0;
    for (let x = span.x0; x <= span.x1; x++) {
      const idx = y * w + x;
      const cls = bg[idx] ? -1 : quantizeColor(rgba[idx * 4], rgba[idx * 4 + 1], rgba[idx * 4 + 2]);
      if (cls === prev) run++;
      else { if (prev !== -1) addRun(run); prev = cls; run = 1; }
    }
    if (prev !== -1) addRun(run);
  }
  const top = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return top;
}

function removeOrphans(w, h, grid) {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (grid[idx] === -1) continue;
      let n = 0;
      if (x > 0 && grid[idx - 1] !== -1) n++;
      if (x < w - 1 && grid[idx + 1] !== -1) n++;
      if (y > 0 && grid[idx - w] !== -1) n++;
      if (y < h - 1 && grid[idx + w] !== -1) n++;
      if (n === 0) grid[idx] = -1;
    }
  }
}

function parseArgs(argv) {
  const args = { positional: [], frames: 4, margin: 1, inspect: false, preserveScale: null, frameW: 0, frameH: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--inspect') args.inspect = true;
    else if (a === '--frames') args.frames = parseInt(argv[++i], 10);
    else if (a === '--margin') args.margin = parseInt(argv[++i], 10);
    else if (a === '--frame-w') args.frameW = parseInt(argv[++i], 10);
    else if (a === '--frame-h') args.frameH = parseInt(argv[++i], 10);
    else if (a === '--scale') args.preserveScale = parseFloat(argv[++i]);
    else args.positional.push(a);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const inputPath = args.positional[0];
if (!inputPath) {
  console.error('Falta archivo de entrada PNG.');
  process.exit(1);
}

const { w, h, rgba } = decodePng(inputPath);
const bg = buildBgMask(w, h, rgba);
const frames = findFramesByX(w, h, bg, args.frames);

console.log(`Input: ${inputPath} (${w}x${h}), detectados ${frames.length} frames:`);
for (let i = 0; i < frames.length; i++) {
  const f = frames[i];
  const runs = estimateNativeStep(w, h, rgba, bg, f);
  console.log(`  F${i}: bbox=[${f.x0},${f.y0}..${f.x1},${f.y1}] size=${f.w}x${f.h} topRuns=${runs.map(([k, v]) => `${k}:${v}`).join(',')}`);
}

if (args.inspect) {
  process.exit(0);
}

const outputPath = args.positional[1];
if (!outputPath || !args.frameW || !args.frameH) {
  console.error('Uso: process-enemy-strip.mjs <in.png> <out.png> --frame-w W --frame-h H [--frames 4]');
  process.exit(1);
}

const maxSrcW = Math.max(...frames.map((f) => f.w));
const maxSrcH = Math.max(...frames.map((f) => f.h));
const availW = args.frameW - args.margin * 2;
const availH = args.frameH - args.margin * 2;
const scale = args.preserveScale ?? Math.min(availW / maxSrcW, availH / maxSrcH);

const stripW = args.frameW * frames.length;
const stripH = args.frameH;
const outRgba = new Uint8Array(stripW * stripH * 4);
const colorCounts = [0, 0, 0, 0, 0];
let totalOpaque = 0;

for (let fi = 0; fi < frames.length; fi++) {
  const f = frames[fi];
  const drawW = Math.max(1, Math.round(f.w * scale));
  const drawH = Math.max(1, Math.round(f.h * scale));
  const padX = Math.floor((args.frameW - drawW) / 2);
  // Alinear todos los frames a la misma línea base inferior (con margen inferior fijo)
  const padY = args.frameH - args.margin - drawH;

  const grid = new Int8Array(args.frameW * args.frameH).fill(-1);

  for (let dy = 0; dy < drawH; dy++) {
    const sy0 = Math.floor(f.y0 + (dy / drawH) * f.h);
    const sy1 = Math.max(sy0 + 1, Math.floor(f.y0 + ((dy + 1) / drawH) * f.h));
    for (let dx = 0; dx < drawW; dx++) {
      const sx0 = Math.floor(f.x0 + (dx / drawW) * f.w);
      const sx1 = Math.max(sx0 + 1, Math.floor(f.x0 + ((dx + 1) / drawW) * f.w));

      let bgHits = 0;
      let fgHits = 0;
      const votes = [0, 0, 0, 0, 0];

      for (let sy = sy0; sy < sy1 && sy <= f.y1; sy++) {
        for (let sx = sx0; sx < sx1 && sx <= f.x1; sx++) {
          const idx = sy * w + sx;
          if (bg[idx]) bgHits++;
          else {
            fgHits++;
            const p = idx * 4;
            const cls = quantizeColor(rgba[p], rgba[p + 1], rgba[p + 2]);
            // Pequeño refuerzo de voto a acentos carmesí (ojos) y contorno void para no perder legibilidad
            votes[cls] += cls === 4 ? 1.5 : 1;
          }
        }
      }

      if (fgHits === 0 || fgHits * 1.15 < bgHits) continue;
      let bestCls = 0;
      for (let c = 1; c < 5; c++) {
        if (votes[c] > votes[bestCls]) bestCls = c;
      }
      grid[(padY + dy) * args.frameW + (padX + dx)] = bestCls;
    }
  }

  removeOrphans(args.frameW, args.frameH, grid);

  for (let y = 0; y < args.frameH; y++) {
    for (let x = 0; x < args.frameW; x++) {
      const cls = grid[y * args.frameW + x];
      if (cls === -1) continue;
      colorCounts[cls]++;
      totalOpaque++;
      const c = PALETTE[cls];
      const oi = (y * stripW + fi * args.frameW + x) * 4;
      outRgba[oi] = c.r;
      outRgba[oi + 1] = c.g;
      outRgba[oi + 2] = c.b;
      outRgba[oi + 3] = 255;
    }
  }
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, encodePng(stripW, stripH, outRgba));

console.log(`Output: ${outputPath} (${stripW}x${stripH} = ${frames.length}x ${args.frameW}x${args.frameH}), scale=${scale.toFixed(4)}`);
console.log(`Opaque px=${totalOpaque}, semiAlpha=0, bytes=${fs.statSync(outputPath).size}`);
for (let i = 0; i < 5; i++) {
  const pct = totalOpaque > 0 ? ((colorCounts[i] / totalOpaque) * 100).toFixed(1) : '0.0';
  console.log(`  ${PALETTE[i].hex} (${PALETTE[i].key}): ${colorCounts[i]} (${pct}%)`);
}
