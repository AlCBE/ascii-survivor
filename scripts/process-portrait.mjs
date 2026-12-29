#!/usr/bin/env node
/**
 * Post-procesador determinista de retratos para el selector de ASCII SURVIVOR.
 * - Remueve fondo chroma #FF00FF mediante flood-fill desde los 4 bordes (no toca rojos internos #F2506E).
 * - Recorta, encuadra con margen >= 4px y remuestrea nearest-neighbor (sin mixels ni blur).
 * - Cuantiza estrictamente a la paleta oficial de 5 colores con alfa binario (0 / 255).
 * - Cero dependencias externas (solo node:fs, node:path, node:zlib).
 *
 * Uso:
 *   node scripts/process-portrait.mjs <input.png> <output.png> [--width 128] [--height 148] [--margin 4] [--chroma-tol 95]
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
    throw new Error(`El archivo no es un PNG valido: ${filePath}`);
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
      const g = px[i * 2];
      rgba[i * 4] = g;
      rgba[i * 4 + 1] = g;
      rgba[i * 4 + 2] = g;
      rgba[i * 4 + 3] = px[i * 2 + 1];
    }
  }
  return { w, h, rgba };
}

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0;
    raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (1 + w * 4) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function isChromaMagenta(r, g, b, tol) {
  // Magenta puro (#FF00FF): R y B altos, G muy bajo; protege #F2506E (donde G=80, B=110)
  return r >= 150 && b >= 145 && g <= Math.min(115, Math.min(r, b) - 55) &&
    Math.hypot(r - 255, g, b - 255) <= tol * 1.45;
}

function floodRemoveBackground(w, h, rgba, tol, removeWhite) {
  const visited = new Uint8Array(w * h);
  const stack = [];
  const pushIfBg = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2], a = rgba[p + 3];
    const transparent = a < 128;
    const magenta = a >= 128 && isChromaMagenta(r, g, b, tol);
    const white = removeWhite && a >= 128 && r > 242 && g > 242 && b > 242;
    if (transparent || magenta || white) {
      visited[idx] = 1;
      stack.push(idx);
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (stack.length > 0) {
    const cur = stack.pop();
    const x = cur % w;
    const y = (cur - x) / w;
    rgba[cur * 4 + 3] = 0;
    if (x > 0) pushIfBg(x - 1, y);
    if (x + 1 < w) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y + 1 < h) pushIfBg(x, y + 1);
  }

  // Limpia bolsillos internos cerrados de chroma #FF00FF puro (ej. halo, rulos de pelo o punta de sombrero).
  // Condicion disjunta de #F2506E (242, 80, 110) para no perforar acentos carmesi internos.
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (rgba[p + 3] === 0) continue;
    const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
    if (r >= 190 && b >= 190 && g <= 80 && Math.abs(r - b) <= 60) {
      rgba[p + 3] = 0;
    }
  }

  // Limpia halo residual 1px pegado a transparencia con fuerte sesgo magenta
  const alphaCopy = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) alphaCopy[i] = rgba[i * 4 + 3];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (alphaCopy[i] === 0) continue;
      const touchesZero =
        alphaCopy[i - 1] === 0 || alphaCopy[i + 1] === 0 ||
        alphaCopy[i - w] === 0 || alphaCopy[i + w] === 0;
      if (!touchesZero) continue;
      const p = i * 4;
      const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      // b > 140 protege acentos #F2506E reales (b=110) mientras elimina mezcla magenta+crema en bordes
      if (b > g + 18 && r > g + 25 && b > 140) {
        rgba[p + 3] = 0;
      }
    }
  }
}

function nearestPaletteColor(r, g, b) {
  let best = PALETTE[0];
  let bestDist = Infinity;
  // Proteccion leve de saturacion carmesi para evitar que ojos/pelo #F2506E se apaguen a slate
  const sat = Math.max(r, g, b) - Math.min(r, g, b);
  for (const c of PALETTE) {
    let dr = r - c.r;
    let dg = g - c.g;
    let db = b - c.b;
    let dist = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    // Exige g < 135 y brecha r-g amplia para no teñir sombras ocre/doradas de charreteras como carmesi
    if (c.key === 'R' && g < 135 && r > g + 55 && r > b + 40 && sat > 60) {
      dist *= 0.62;
    }
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

function parseArgs(argv) {
  const opts = { input: null, output: null, width: 128, height: 148, margin: 4, chromaTol: 95, removeWhite: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--width') opts.width = Number(argv[++i]);
    else if (a === '--height') opts.height = Number(argv[++i]);
    else if (a === '--margin') opts.margin = Number(argv[++i]);
    else if (a === '--chroma-tol') opts.chromaTol = Number(argv[++i]);
    else if (a === '--remove-white') opts.removeWhite = true;
    else positional.push(a);
  }
  opts.input = positional[0];
  opts.output = positional[1];
  if (!opts.input || !opts.output) {
    throw new Error('Uso: node scripts/process-portrait.mjs <input.png> <output.png> [--width 128] [--height 148] [--margin 4] [--remove-white]');
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const src = decodePng(path.resolve(opts.input));
floodRemoveBackground(src.w, src.h, src.rgba, opts.chromaTol, opts.removeWhite);

// Bounding box de pixeles opacos
let minX = src.w, minY = src.h, maxX = -1, maxY = -1;
for (let y = 0; y < src.h; y++) {
  for (let x = 0; x < src.w; x++) {
    if (src.rgba[(y * src.w + x) * 4 + 3] >= 128) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}
if (maxX < minX || maxY < minY) {
  throw new Error('No quedaron pixeles opacos tras remover el fondo.');
}

const cropW = maxX - minX + 1;
const cropH = maxY - minY + 1;
const availW = opts.width - opts.margin * 2;
const availH = opts.height - opts.margin * 2;
const fitScale = Math.min(availW / cropW, availH / cropH);
const drawW = Math.max(1, Math.round(cropW * fitScale));
const drawH = Math.max(1, Math.round(cropH * fitScale));
const ox = Math.floor((opts.width - drawW) / 2);
// Alineado hacia la base (respetando margen inferior) para busts estables en la estela
const oy = opts.height - opts.margin - drawH;

const out = new Uint8Array(opts.width * opts.height * 4);
const counts = { V: 0, S: 0, G: 0, C: 0, R: 0 };
let opaque = 0;

for (let dy = 0; dy < drawH; dy++) {
  const sy = minY + Math.min(cropH - 1, Math.floor(((dy + 0.5) / drawH) * cropH));
  for (let dx = 0; dx < drawW; dx++) {
    const sx = minX + Math.min(cropW - 1, Math.floor(((dx + 0.5) / drawW) * cropW));
    const si = (sy * src.w + sx) * 4;
    if (src.rgba[si + 3] < 128) continue;
    const q = nearestPaletteColor(src.rgba[si], src.rgba[si + 1], src.rgba[si + 2]);
    const di = ((oy + dy) * opts.width + (ox + dx)) * 4;
    out[di] = q.r;
    out[di + 1] = q.g;
    out[di + 2] = q.b;
    out[di + 3] = 255;
    counts[q.key]++;
    opaque++;
  }
}

fs.mkdirSync(path.dirname(path.resolve(opts.output)), { recursive: true });
const pngBuf = encodePng(opts.width, opts.height, out);
fs.writeFileSync(path.resolve(opts.output), pngBuf);

const totalPx = opts.width * opts.height;
console.log(`OK ${opts.output}: ${opts.width}x${opts.height} | ${pngBuf.length} B | opaco=${((opaque / totalPx) * 100).toFixed(1)}% | colores=5 | alfa_binario=100%`);
console.log(
  'Paleta:',
  PALETTE.map((c) => `${c.key}(${c.hex})=${((counts[c.key] / Math.max(1, opaque)) * 100).toFixed(1)}%`).join(' | ')
);
