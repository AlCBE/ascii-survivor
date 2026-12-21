#!/usr/bin/env node
/**
 * ASCII SURVIVOR — Deterministic 5-Color Pixel-Art Sprite Sheet & Atlas Compiler
 *
 * Implements docs/PIXEL_ART_STYLE_GUIDE.md §6:
 *  - Decodes lossless 24/32-bit BMP inputs (converted from Nano Banana outputs)
 *  - Flood-fills pure chroma magenta (#FF00FF) + removes edge fringe -> binary alpha (0/255)
 *  - Auto-detects native pixel block pitch & phase (zero mixels)
 *  - Quantizes strictly to the 5 Dawn colors (#252130, #2B3346, #57705D, #F3D7BF, #F2506E)
 *  - Removes isolated orphan 1px noise & verifies 0 palette / alpha violations
 *  - Derives pixel-locked Hero stride frame & boosts Shadow sage rim for slate-floor readability
 *  - Composes companion hand-pixelled 1:1 grid sprites (Cultist, Brute, Boss Chest, Ghost Summon)
 *  - Packs everything with 2px bleed padding into frontend/public/assets/sprites/dawn-entities.png
 *    and emits strongly-typed frontend/src/app/features/game/rendering/sprite-atlas.ts
 *
 * Zero external npm dependencies (pure Node.js + zlib).
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// ============================================================================
// 1. Strict 5-Color Palette
// ============================================================================
const PALETTE = [
  { key: 'V', name: 'void', hex: '#252130', r: 0x25, g: 0x21, b: 0x30 },
  { key: 'S', name: 'slate', hex: '#2B3346', r: 0x2b, g: 0x33, b: 0x46 },
  { key: 'G', name: 'sage', hex: '#57705D', r: 0x57, g: 0x70, b: 0x5d },
  { key: 'C', name: 'cream', hex: '#F3D7BF', r: 0xf3, g: 0xd7, b: 0xbf },
  { key: 'R', name: 'crimson', hex: '#F2506E', r: 0xf2, g: 0x50, b: 0x6e }
];
const KEY_TO_IDX = { '.': -1, ' ': -1, V: 0, S: 1, G: 2, C: 3, R: 4 };

// ============================================================================
// 2. Pure BMP Decoder (24-bit & 32-bit BI_RGB uncompressed)
// ============================================================================
function decodeBmp(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf[0] !== 0x42 || buf[1] !== 0x4d) {
    throw new Error(`Not a valid BMP file: ${filePath}`);
  }
  const pixelOffset = buf.readUInt32LE(10);
  const width = buf.readInt32LE(18);
  const rawHeight = buf.readInt32LE(22);
  const topDown = rawHeight < 0;
  const height = Math.abs(rawHeight);
  const bpp = buf.readUInt16LE(28);
  if (bpp !== 24 && bpp !== 32) {
    throw new Error(`Unsupported BMP bit depth ${bpp} in ${filePath}`);
  }
  const bytesPerPx = bpp / 8;
  const rowStride = Math.ceil((width * bytesPerPx) / 4) * 4;
  const rgba = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y++) {
    const srcY = topDown ? y : height - 1 - y;
    const rowStart = pixelOffset + srcY * rowStride;
    for (let x = 0; x < width; x++) {
      const s = rowStart + x * bytesPerPx;
      const d = (y * width + x) * 4;
      rgba[d] = buf[s + 2];     // R
      rgba[d + 1] = buf[s + 1]; // G
      rgba[d + 2] = buf[s];     // B
      rgba[d + 3] = 255;
    }
  }
  return { width, height, rgba };
}

// ============================================================================
// 3. Pure PNG Encoder (RGBA 8-bit)
// ============================================================================
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0);
  return Buffer.concat([len, tag, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, makeChunk('IHDR', ihdr), makeChunk('IDAT', idat), makeChunk('IEND', Buffer.alloc(0))]);
}

// ============================================================================
// 4. Chroma Extraction, Native Grid Pitch Detection & 5-Color Quantization
// ============================================================================
function isChromaMagenta(r, g, b) {
  const minRB = Math.min(r, b);
  return r >= 155 && b >= 155 && g <= 115 && (minRB - g) >= 85 && Math.abs(r - b) <= 75;
}

function isMagentaFringe(r, g, b) {
  return (r - g) >= 40 && (b - g) >= 42 && b >= 115 && r >= 100;
}

function nearestPaletteIndex(r, g, b) {
  // Protect saturated crimson eyes/cores/runes from snapping to dark slate
  if (r >= 150 && (r - g) >= 52 && (r - b) >= 22 && b <= 168) return 4;
  // Protect warm cream highlights
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luma >= 170 && Math.abs(r - b) < 75 && g >= 140) return 3;

  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PALETTE.length; i++) {
    const p = PALETTE[i];
    const rmean = (r + p.r) * 0.5;
    const dr = r - p.r;
    const dg = g - p.g;
    const db = b - p.b;
    const dist =
      (((512 + rmean) * dr * dr) >> 8) +
      4 * dg * dg +
      (((767 - rmean) * db * db) >> 8);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function buildForegroundMask(img) {
  const { width: W, height: H, rgba } = img;
  const bg = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0;
  let tail = 0;

  const seed = (x, y) => {
    const idx = y * W + x;
    if (bg[idx]) return;
    const o = idx * 4;
    if (isChromaMagenta(rgba[o], rgba[o + 1], rgba[o + 2])) {
      bg[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < W; x++) { seed(x, 0); seed(x, H - 1); }
  for (let y = 0; y < H; y++) { seed(0, y); seed(W - 1, y); }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % W;
    const y = (idx - x) / W;
    const ns = [
      x > 0 ? idx - 1 : -1,
      x < W - 1 ? idx + 1 : -1,
      y > 0 ? idx - W : -1,
      y < H - 1 ? idx + W : -1
    ];
    for (const n of ns) {
      if (n < 0 || bg[n]) continue;
      const o = n * 4;
      if (isChromaMagenta(rgba[o], rgba[o + 1], rgba[o + 2]) || isMagentaFringe(rgba[o], rgba[o + 1], rgba[o + 2])) {
        bg[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  // Enclosed chroma holes (trigger guards, bow limb gaps, tentacle gaps)
  for (let i = 0; i < W * H; i++) {
    if (bg[i]) continue;
    const o = i * 4;
    if (isChromaMagenta(rgba[o], rgba[o + 1], rgba[o + 2])) bg[i] = 1;
  }

  // 1px magenta halo strip
  const clean = new Uint8Array(bg);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (bg[i]) continue;
      if (bg[i - 1] || bg[i + 1] || bg[i - W] || bg[i + W]) {
        const o = i * 4;
        if (isMagentaFringe(rgba[o], rgba[o + 1], rgba[o + 2])) clean[i] = 1;
      }
    }
  }
  return clean;
}

function detectNativePitch(img, bgMask, minP = 5.0, maxP = 18.0) {
  const { width: W, height: H, rgba } = img;
  const xGrad = new Float64Array(W);
  const yGrad = new Float64Array(H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (bgMask[i]) continue;
      const o = i * 4;
      const ox = (i - 1) * 4;
      const oy = (i - W) * 4;
      const dx = Math.abs(rgba[o] - rgba[ox]) + Math.abs(rgba[o + 1] - rgba[ox + 1]) + Math.abs(rgba[o + 2] - rgba[ox + 2]);
      const dy = Math.abs(rgba[o] - rgba[oy]) + Math.abs(rgba[o + 1] - rgba[oy + 1]) + Math.abs(rgba[o + 2] - rgba[oy + 2]);
      if (dx > 40) xGrad[x] += dx;
      if (dy > 40) yGrad[y] += dy;
    }
  }
  let bestPitch = 8;
  let bestScore = -1;
  for (let p10 = Math.round(minP * 10); p10 <= Math.round(maxP * 10); p10++) {
    const p = p10 / 10;
    let bestX = 0;
    for (let ph = 0; ph < p; ph += 0.5) {
      let s = 0;
      for (let x = ph; x < W; x += p) {
        const xi = Math.round(x);
        if (xi >= 0 && xi < W) s += xGrad[xi];
      }
      if (s > bestX) bestX = s;
    }
    let bestY = 0;
    for (let ph = 0; ph < p; ph += 0.5) {
      let s = 0;
      for (let y = ph; y < H; y += p) {
        const yi = Math.round(y);
        if (yi >= 0 && yi < H) s += yGrad[yi];
      }
      if (s > bestY) bestY = s;
    }
    const score = (bestX * p) / W + (bestY * p) / H;
    if (score > bestScore) {
      bestScore = score;
      bestPitch = p;
    }
  }
  return bestPitch;
}

function extractGridSprite(img, bgMask, cols, rows, col, row, pitch) {
  const { width: W, height: H, rgba } = img;
  const rx0 = Math.floor((col * W) / cols);
  const rx1 = Math.floor(((col + 1) * W) / cols) - 1;
  const ry0 = Math.floor((row * H) / rows);
  const ry1 = Math.floor(((row + 1) * H) / rows) - 1;

  let bx0 = rx1, bx1 = rx0, by0 = ry1, by1 = ry0;
  for (let y = ry0; y <= ry1; y++) {
    for (let x = rx0; x <= rx1; x++) {
      if (!bgMask[y * W + x]) {
        if (x < bx0) bx0 = x;
        if (x > bx1) bx1 = x;
        if (y < by0) by0 = y;
        if (y > by1) by1 = y;
      }
    }
  }

  // Optimal sub-pixel phase within bounding box
  let bestOx = bx0, bestSX = -1;
  for (let s = 0; s < Math.ceil(pitch * 2); s++) {
    const ox = bx0 + s * 0.5;
    let sc = 0;
    for (let x = ox; x <= bx1; x += pitch) {
      const xi = Math.round(x);
      if (xi <= 0 || xi >= W) continue;
      for (let y = by0; y <= by1; y++) {
        const i = y * W + xi;
        const o = i * 4, o1 = (i - 1) * 4;
        if (Math.abs(rgba[o] - rgba[o1]) + Math.abs(rgba[o + 1] - rgba[o1 + 1]) + Math.abs(rgba[o + 2] - rgba[o1 + 2]) > 45) sc++;
      }
    }
    if (sc > bestSX) { bestSX = sc; bestOx = ox; }
  }
  let bestOy = by0, bestSY = -1;
  for (let s = 0; s < Math.ceil(pitch * 2); s++) {
    const oy = by0 + s * 0.5;
    let sc = 0;
    for (let y = oy; y <= by1; y += pitch) {
      const yi = Math.round(y);
      if (yi <= 0 || yi >= H) continue;
      for (let x = bx0; x <= bx1; x++) {
        const i = yi * W + x;
        const o = i * 4, o1 = (i - W) * 4;
        if (Math.abs(rgba[o] - rgba[o1]) + Math.abs(rgba[o + 1] - rgba[o1 + 1]) + Math.abs(rgba[o + 2] - rgba[o1 + 2]) > 45) sc++;
      }
    }
    if (sc > bestSY) { bestSY = sc; bestOy = oy; }
  }
  while (bestOx > bx0) bestOx -= pitch;
  while (bestOy > by0) bestOy -= pitch;

  const gw = Math.ceil((bx1 - bestOx + 1) / pitch);
  const gh = Math.ceil((by1 - bestOy + 1) / pitch);
  const grid = new Int8Array(gw * gh).fill(-1);

  for (let gy = 0; gy < gh; gy++) {
    const sy0 = Math.max(0, Math.round(bestOy + (gy + 0.25) * pitch));
    const sy1 = Math.min(H - 1, Math.round(bestOy + (gy + 0.75) * pitch));
    for (let gx = 0; gx < gw; gx++) {
      const sx0 = Math.max(0, Math.round(bestOx + (gx + 0.25) * pitch));
      const sx1 = Math.min(W - 1, Math.round(bestOx + (gx + 0.75) * pitch));
      let bgV = 0, fgV = 0;
      const pv = [0, 0, 0, 0, 0];
      for (let sy = sy0; sy <= sy1; sy++) {
        for (let sx = sx0; sx <= sx1; sx++) {
          const idx = sy * W + sx;
          if (bgMask[idx]) bgV++;
          else {
            fgV++;
            const o = idx * 4;
            pv[nearestPaletteIndex(rgba[o], rgba[o + 1], rgba[o + 2])]++;
          }
        }
      }
      if (fgV >= bgV && fgV > 0) {
        let best = 0;
        for (let p = 1; p < 5; p++) if (pv[p] > pv[best]) best = p;
        grid[gy * gw + gx] = best;
      }
    }
  }

  // Remove 1px isolated orphan pixels
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const idx = gy * gw + gx;
      if (grid[idx] < 0) continue;
      let nb = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = gx + dx, ny = gy + dy;
          if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && grid[ny * gw + nx] >= 0) nb++;
        }
      }
      if (nb === 0) grid[idx] = -1;
    }
  }

  return trimGrid(grid, gw, gh);
}

function trimGrid(grid, gw, gh) {
  let tx0 = gw, tx1 = 0, ty0 = gh, ty1 = 0;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (grid[y * gw + x] >= 0) {
        if (x < tx0) tx0 = x;
        if (x > tx1) tx1 = x;
        if (y < ty0) ty0 = y;
        if (y > ty1) ty1 = y;
      }
    }
  }
  const w = tx1 - tx0 + 1;
  const h = ty1 - ty0 + 1;
  const out = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      out[y * w + x] = grid[(ty0 + y) * gw + (tx0 + x)];
    }
  }
  return { w, h, grid: out };
}

function downscaleNearest(sprite, targetMaxW, targetMaxH) {
  if (sprite.w <= targetMaxW && sprite.h <= targetMaxH) return sprite;
  const scale = Math.min(targetMaxW / sprite.w, targetMaxH / sprite.h);
  const nw = Math.max(1, Math.round(sprite.w * scale));
  const nh = Math.max(1, Math.round(sprite.h * scale));
  const out = new Int8Array(nw * nh).fill(-1);
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(sprite.h - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(sprite.w - 1, Math.floor((x + 0.5) / scale));
      out[y * nw + x] = sprite.grid[sy * sprite.w + sx];
    }
  }
  return trimGrid(out, nw, nh);
}

// ============================================================================
// 5. Pixel-Art Refinements (Hero Walk Stride + Shadow Sage Top-Left Rim)
// ============================================================================

/**
 * Derives TWO distinct, pixel-locked walk stride frames (`hero_1` & `hero_2`)
 * from Nano Banana's approved Hero sprite so leg movement is clearly readable in motion:
 * - Upper body (hat, head, scarf) stays 100% locked (zero face drift)
 * - `hero_1`: right foot planted forward (+2px), left foot back (-2px), cloak billows back (-2px)
 * - `hero_2`: legs crossed/swapped (left foot tucked forward, right foot lifted back), cloak sweeps tight (+1px)
 */
function deriveHeroWalkFrames(hero) {
  const cloakStart = Math.floor(hero.h * 0.60);
  const legsStart = Math.floor(hero.h * 0.80);

  // Frame 1: Wide Stride A (front boot extended +2px, back boot -2px, cloak flying back)
  const w1 = hero.w + 4;
  const h1 = hero.h;
  const g1 = new Int8Array(w1 * h1).fill(-1);
  for (let y = 0; y < hero.h; y++) {
    for (let x = 0; x < hero.w; x++) {
      const v = hero.grid[y * hero.w + x];
      if (v < 0) continue;
      let dx = x + 2;
      let dy = y;
      if (y >= legsStart) {
        if (x >= hero.w * 0.48) {
          dx = Math.min(w1 - 1, x + 4); // front leg lunges forward +2px
        } else {
          dx = Math.max(0, x); // back leg pushes back -2px
          dy = Math.max(0, y - 1); // slight heel lift
        }
      } else if (y >= cloakStart && x < hero.w * 0.46) {
        dx = Math.max(0, x + 1); // cloak hem flutters backward
      }
      g1[dy * w1 + dx] = v;
    }
  }

  // Frame 2: Stride B (opposite leg lift + forward tuck, cloak trailing upward 1px)
  const w2 = hero.w + 2;
  const h2 = hero.h;
  const g2 = new Int8Array(w2 * h2).fill(-1);
  for (let y = 0; y < hero.h; y++) {
    for (let x = 0; x < hero.w; x++) {
      const v = hero.grid[y * hero.w + x];
      if (v < 0) continue;
      let dx = x + 1;
      let dy = y;
      if (y >= legsStart) {
        if (x >= hero.w * 0.48) {
          dx = Math.max(0, x); // right leg swings inward & lifts 1px
          dy = Math.max(0, y - 1);
        } else {
          dx = Math.min(w2 - 1, x + 2); // left leg steps forward under center
        }
      } else if (y >= cloakStart && x < hero.w * 0.42) {
        dy = Math.max(0, y - 1); // trailing cloak bounce
      }
      g2[dy * w2 + dx] = v;
    }
  }

  return [trimGrid(g1, w1, h1), trimGrid(g2, w2, h2)];
}

/**
 * Adds a crisp 1px NW rim highlight in #57705D (Sage) on top-left interior slate pixels
 * of the Shadow Imp so its hunched silhouette pops cleanly over the #2B3346 slate arena floor.
 */
function enhanceShadowSageRim(shadow) {
  const out = new Int8Array(shadow.grid);
  const { w, h } = shadow;
  for (let y = 2; y < h - 3; y++) {
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (shadow.grid[i] !== 1) continue;
      const upVoid = shadow.grid[(y - 1) * w + x] === 0;
      const upOut = y >= 2 && shadow.grid[(y - 2) * w + x] < 0;
      const leftVoid = shadow.grid[y * w + (x - 1)] === 0;
      const leftOut = x >= 2 && shadow.grid[y * w + (x - 2)] < 0;
      if ((upVoid && upOut) || (leftVoid && leftOut)) {
        out[i] = 2;
      }
    }
  }
  return { w, h, grid: out };
}

/**
 * Derives scuttling walk frame (`shadow_1`) and claw-lunge attack frame (`shadow_atk`)
 * from Nano Banana's Shadow Imp while preserving exact 5-color pixel cohesion.
 */
function deriveShadowAnimFrames(shadow) {
  const { w, h, grid } = shadow;
  const legsY = Math.floor(h * 0.68);
  const clawX = Math.floor(w * 0.65);

  // Walk Frame 1: alternate legs scuttling (front foot pulls back, back foot kicks forward + hunched lean)
  const w1 = w + 2;
  const g1 = new Int8Array(w1 * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = grid[y * w + x];
      if (v < 0) continue;
      let dx = x + 1;
      let dy = y;
      if (y >= legsY) {
        if (x < w * 0.5) {
          dx = Math.min(w1 - 1, x + 3); // back leg pushes forward
          dy = Math.max(0, y - 1);
        } else {
          dx = Math.max(0, x - 1); // front leg pulls back
        }
      } else if (x >= clawX && y >= Math.floor(h * 0.42)) {
        dy = Math.max(0, y - 1); // claws reach slightly higher
      }
      g1[dy * w1 + dx] = v;
    }
  }

  // Attack Frame: lunging forward low with crimson-tipped slashing claws!
  const wa = w + 4;
  const ga = new Int8Array(wa * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = grid[y * w + x];
      if (v < 0) continue;
      let dx = x + (y < legsY ? 2 : 0); // upper body lunges forward +2px
      let dy = y < Math.floor(h * 0.45) ? Math.min(h - 1, y + 1) : y; // crouches predatory
      if (x >= clawX && y >= Math.floor(h * 0.35) && y < legsY + 2) {
        dx = Math.min(wa - 1, x + 4); // front claws extend aggressively forward
      }
      ga[dy * wa + dx] = v;
    }
  }
  // Add bright crimson slash tips strictly on the foremost lower claw pixels (never snout/face)
  for (let y = Math.floor(h * 0.56); y < legsY + 1; y++) {
    for (let x = wa - 1; x >= Math.floor(wa * 0.78); x--) {
      if (ga[y * wa + x] >= 0) {
        ga[y * wa + x] = 4; // Crimson (#F2506E) claw flash
        break;
      }
    }
  }

  return {
    walk1: trimGrid(g1, w1, h),
    attack: trimGrid(ga, wa, h)
  };
}

/**
 * Derives flying wing-flap DOWN frame (`eyebat_1`) and glaring crimson attack frame (`eyebat_atk`)
 * from Nano Banana's Eyebat so it genuinely flaps its wings while flying!
 */
function deriveEyebatAnimFrames(eyebat) {
  const { w, h, grid } = eyebat;
  const eyeCenterY = Math.floor(h * 0.62);
  const eyeTopY = Math.floor(h * 0.40);
  const leftWingEnd = Math.floor(w * 0.44);
  const rightWingStart = Math.floor(w * 0.64);

  // Frame 1 (Wings Flapped DOWN): mirror all upper wing pixels cleanly downward around wing hinge
  const h1 = h + 6;
  const g1 = new Int8Array(w * h1).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = grid[y * w + x];
      if (v < 0) continue;
      const isOuterWing = x < leftWingEnd || x > rightWingStart || y < eyeTopY;
      if (isOuterWing && y < eyeCenterY) {
        const distFromHinge = eyeCenterY - y;
        const ny = Math.min(h1 - 1, eyeCenterY + Math.round(distFromHinge * 0.65) - 2);
        g1[ny * w + x] = v;
      } else {
        const ny = Math.max(0, y - 1);
        g1[ny * w + x] = v;
      }
    }
  }

  // Attack Frame: wings swept tightly back/up + central crimson eye dilated with cream glint!
  const ga = new Int8Array(grid);
  for (let y = 1; y < h - 1; y++) {
    for (let x = leftWingEnd; x <= rightWingStart; x++) {
      const i = y * w + x;
      if (grid[i] === 4) {
        // Dilate crimson eye by 1px into adjacent dark inner ring for unmistakable firing glare
        const ns = [i - 1, i + 1, i - w, i + w];
        for (const n of ns) {
          if (grid[n] === 1 || grid[n] === 2) ga[n] = 4;
        }
      }
    }
  }

  return {
    flap1: trimGrid(g1, w, h1),
    attack: trimGrid(ga, w, h)
  };
}

/**
 * Derives undulating floating tentacle frame (`boss_1`) and enraged crimson attack frame (`boss_atk`)
 * from Nano Banana's El Vigia Abisal Boss!
 */
function deriveBossAnimFrames(boss) {
  const { w, h, grid } = boss;
  const tentacleStartY = Math.floor(h * 0.56);

  // Frame 1 (Floating Tentacle Wave): sinusoidal horizontal sway on lower tentacles while crown stays regal
  const w1 = w + 4;
  const g1 = new Int8Array(w1 * h).fill(-1);
  for (let y = 0; y < h; y++) {
    const wave =
      y >= tentacleStartY
        ? Math.round(Math.sin(((y - tentacleStartY) / Math.max(1, h - tentacleStartY)) * Math.PI * 1.6) * 2)
        : 0;
    for (let x = 0; x < w; x++) {
      const v = grid[y * w + x];
      if (v < 0) continue;
      const nx = Math.max(0, Math.min(w1 - 1, x + 2 + wave));
      g1[y * w1 + nx] = v;
    }
  }

  // Attack Frame: enlarged blazing central crimson eye + intensified runic fissures + flared lower tentacles!
  const wa = w + 4;
  const ga = new Int8Array(wa * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = grid[y * w + x];
      if (v < 0) continue;
      let nx = x + 2;
      if (y >= tentacleStartY) {
        // Flare outer tentacles outward menacingly during dash/charge
        nx += x < w * 0.5 ? -1 : 1;
      }
      nx = Math.max(0, Math.min(wa - 1, nx));
      ga[y * wa + nx] = v;
    }
  }
  // Dilate central crimson eye & runic marks by 1px for unmistakable boss charge/dash rage
  const gaCopy = new Int8Array(ga);
  for (let y = Math.floor(h * 0.25); y < Math.floor(h * 0.72); y++) {
    for (let x = Math.floor(wa * 0.22); x < Math.floor(wa * 0.78); x++) {
      const i = y * wa + x;
      if (gaCopy[i] === 4) {
        if (gaCopy[i - 1] === 1 || gaCopy[i - 1] === 2) ga[i - 1] = 4;
        if (gaCopy[i + 1] === 1 || gaCopy[i + 1] === 2) ga[i + 1] = 4;
        if (gaCopy[i - wa] === 1 || gaCopy[i - wa] === 2) ga[i - wa] = 4;
      }
    }
  }

  return {
    float1: trimGrid(g1, w1, h),
    attack: trimGrid(ga, wa, h)
  };
}

// ============================================================================
// 6. Hand-Crafted 1:1 Grid Companion Sprites (Strict 5 Colors + 1px #252130 Outline)
//    Legend: '.' = transparent, V = #252130, S = #2B3346, G = #57705D, C = #F3D7BF, R = #F2506E
// ============================================================================
function parseAsciiSprite(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const grid = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      grid[y * w + x] = KEY_TO_IDX[rows[y][x]] ?? -1;
    }
  }
  return trimGrid(grid, w, h);
}

// Cultist Walk Frame 0: grounded step A (left boot forward, staff vertical)
const CULTIST_SPRITE_0 = parseAsciiSprite([
  '.......VVV...............',
  '......VGGV...............',
  '.....VGSGV...............',
  '.....VGSGV...............',
  '....VGGSSVV..............',
  '....VGVSSVV.........VVV..',
  '...VGGVVVVVV.......VRCRV.',
  '...VGVVVVRVRV......VRRRV.',
  '...VSVVVVVVV.......VVRVV.',
  '..VGGVSSSSSVV.......VCV..',
  '..VGGGSSSSSSVV......VGV..',
  '.VGGGSSVVSSSSVV.....VGV..',
  '.VGGSSVRRVSSSSVV....VGV..',
  '.VGSSSVRRVSSGGSVVV..VGV..',
  '.VSSSSVVVVSSGGSSVVVVVGV..',
  '.VSSSSVVVVSSSSSSSVV.VSV..',
  '.VSVSSVVVVSSSSSSSV..VSV..',
  '.V.VGGSVVVSSSSSSSV..VSV..',
  '...VGGSSVVVSSSSSSV..VSV..',
  '..VGGSSSVVVSSSSSSV..VSV..',
  '..VGSSSSVVVSSSSSSSV.VSV..',
  '.VGGSSSSVVVSSSSSSSV.VSV..',
  '.VGSSSSSVVVVSSSSSSV.VSV..',
  '.VSSSSSSVVVVSSSSSV..VSV..',
  '..VGV..VVV..VVGGV...VSV..',
  '..VVV........VVVV...VVV..',
  '.........................'
]);

// Cultist Walk Frame 1: opposite step B (robe swings, boots swap, staff bobbed up 1px)
const CULTIST_SPRITE_1 = parseAsciiSprite([
  '.......VVV..........VVV..',
  '......VGGV.........VRCRV.',
  '.....VGSGV.........VRRRV.',
  '.....VGSGV.........VVRVV.',
  '....VGGSSVV.........VCV..',
  '....VGVSSVV.........VGV..',
  '...VGGVVVVVV........VGV..',
  '...VGVVVVRVRV.......VGV..',
  '...VSVVVVVVV........VGV..',
  '..VGGVSSSSSVV.......VGV..',
  '..VGGGSSSSSSVV......VGV..',
  '.VGGGSSVVSSSSVV.....VGV..',
  '.VGGSSVRRVSSSSVV....VGV..',
  '.VGSSSVRRVSSGGSVVVVVVGV..',
  '.VSSSSVVVVSSGGSSVVV.VSV..',
  '.VSSSSVVVVSSSSSSSV..VSV..',
  '..VGSSVVVVSSSSSSSV..VSV..',
  '..VGGSSVVVSSSSSSSV..VSV..',
  '..VGGSSSVVVSSSSSSV..VSV..',
  '..VGSSSSVVVSSSSSSV..VSV..',
  '..VGSSSSSVVVSSSSSSV.VSV..',
  '..VSSSSSSVVVSSSSSSV.VSV..',
  '...VSSSSSVVVVSSSSV..VSV..',
  '.....VVGGV..VGV.....VSV..',
  '.....VVVV...VVV.....VVV..',
  '.........................'
]);

// Cultist Attack Frame: raises glowing crimson ritual orb staff high, hood eyes blazing, arms raised!
const CULTIST_SPRITE_ATK = parseAsciiSprite([
  '...................VVVV..',
  '..................VRCRRV.',
  '.......VVV.......VRRRRRV.',
  '......VGGV.......VRRRRRV.',
  '.....VGSGV........VRRRV..',
  '.....VGSGV.........VCV...',
  '....VGGSSVV........VGV...',
  '....VGVSSVV........VGV...',
  '...VGGVVVVVV......VVGV...',
  '...VGVVVRRVRRV...VGGSV...',
  '...VSVVVVVVVV...VGGSSV...',
  '..VGGVSSSSSVVV.VGGSSV....',
  '..VGGGSSSSSSVVVGGSSV.....',
  '.VGGGSSVRRVSSSSSSSV......',
  '.VGGSSVRRRRVSSSSSV.......',
  '.VGSSSVVRRVVSSSSSV.......',
  '.VSSSSVVVVVVSSSSSV.......',
  '..VGGSVVVVVSSSSSSV.......',
  '..VGGSSVVVVSSSSSSV.......',
  '..VGSSSSVVVSSSSSSSV......',
  '.VGGSSSSVVVVSSSSSSV......',
  '.VGSSSSSVVVVSSSSSSV......',
  '.VSSSSSSVVVVSSSSSV.......',
  '..VGV..VVV..VVGGV........',
  '..VVV........VVVV........'
]);

// Brute Walk Frame 0: right foot planted forward, left foot back
const BRUTE_SPRITE_0 = parseAsciiSprite([
  '.......VV.........................',
  '......VCCV......VV................',
  '......VCSV.....VCCV...............',
  '....VVGGSV....VVCSV...............',
  '...VGGGGSSVVVVGGSSVV..............',
  '..VGGSSSSSSSSGGGSSSVV.............',
  '.VGGSSGGGGSSSSGGSSSSVV............',
  '.VGSSGGGGGSSSSVVVVSSSVV...........',
  'VGGSSGGSSSSSVVVVVVVSSSVV..........',
  'VGSSGGSSSSSVVVRVVRVVSSSV..........',
  'VGSSGSSSSSSVVVVVVVVVSSSVV.........',
  'VGSSSSSVVVSSSSVVVVSSSSGGVV........',
  'VSSSSSVVVVSSSSSCCVSSSGGGSVV.......',
  'VSSSSVVVVSSSSSVVVVSSSGGGSSVV......',
  'VSVSSVVVVSSSSGGGGGSSSGGSSSSVV.....',
  '.VVSSVVVVSSSGGSSSSSSSGSSSSSSVV....',
  '..VSSVV.VVSSGSSSSSSSSGSSSSSSSV....',
  '..VVVV..VVSSGSSSSSSSSVSSSSSSSV....',
  '........VVSSSSSSSSSSSVVSSSSSSV....',
  '.......VVGGSSSSSSSSSV.VVSSSVVV....',
  '.......VGGSSSSSSSSSV...VVSVVV.....',
  '.......VGSSSVVVSSSSV....VVVV......',
  '.....VVGGSSV..VVSSSVV.............',
  '....VVGSSSV....VGSSSVV............',
  '....VGSSSV......VGSSSV............',
  '...VGGSSSV......VGGSSSV...........',
  '...VGSSSSV.......VGSSSV...........',
  '...VSSSSVV.......VSSSSVV..........',
  '...VVVVVV........VVVVVV...........'
]);

// Brute Walk Frame 1: heavy stomp stride (left foot steps forward, right leg lifted 2px, shoulders rocked!)
const BRUTE_SPRITE_1 = parseAsciiSprite([
  '........VV........................',
  '.......VCCV......VV...............',
  '.......VCSV.....VCCV..............',
  '.....VVGGSV....VVCSV..............',
  '....VGGGGSSVVVVGGSSVV.............',
  '...VGGSSSSSSSSGGGSSSVV............',
  '..VGGSSGGGGSSSSGGSSSSVV...........',
  '..VGSSGGGGGSSSSVVVVSSSVV..........',
  '.VGGSSGGSSSSSVVVVVVVSSSVV.........',
  '.VGSSGGSSSSSVVVRVVRVVSSSV.........',
  '.VGSSGSSSSSSVVVVVVVVVSSSVV........',
  '.VGSSSSSVVVSSSSVVVVSSSSGGVV.......',
  '.VSSSSSVVVVSSSSSCCVSSSGGGSVV......',
  '.VSSSSVVVVSSSSSVVVVSSSGGGSSVV.....',
  '.VSVSSVVVVSSSSGGGGGSSSGGSSSSVV....',
  '..VVSSVVVVSSSGGSSSSSSSGSSSSSSVV...',
  '...VSSVV.VVSSGSSSSSSSSGSSSSSSSV...',
  '...VVVV..VVSSGSSSSSSSSVSSSSSSSV...',
  '.........VVSSSSSSSSSSSVVSSSSSSV...',
  '........VVGGSSSSSSSSSV.VVSSSVVV...',
  '........VGGSSSSSSSSSV...VVSVVV....',
  '........VGSSSVVVSSSSV....VVVV.....',
  '........VVGSSVVVVSSSV.............',
  '.........VGSSSV.VGSSSV............',
  '.........VGSSSV..VVSSVV...........',
  '........VGGSSSV...VVVV............',
  '........VGSSSSV...................',
  '........VSSSSVV...................',
  '........VVVVVV....................'
]);

// Brute Attack Frame: massive overhead double-arm slam pose + blazing crimson eyes!
const BRUTE_SPRITE_ATK = parseAsciiSprite([
  '....................VVVVVV........',
  '.......VV..........VVGGGGSV.......',
  '......VCCV......VV.VGGSSSSV.......',
  '......VCSV.....VCCVVGGSSSSSV......',
  '....VVGGSV....VVCSVVGSSSSSSV......',
  '...VGGGGSSVVVVGGSSVVGSSSSSSV......',
  '..VGGSSSSSSSSGGGSSSVVSSSSSSV......',
  '.VGGSSGGGGSSSSGGSSSSVVSSSSV.......',
  '.VGSSGGGGGSSSSVVVVSSSVVSSV........',
  'VGGSSGGSSSSSVVVVVVVSSSVVV.........',
  'VGSSGGSSSSSVVRRRVRVVSSSV..........',
  'VGSSGSSSSSSVVVVVVVVVSSSVV.........',
  'VGSSSSSVVVSSSSVVVVSSSSGGVV........',
  'VSSSSSVVVVSSSSSCCVSSSGGGSVV.......',
  'VSSSSVVVVSSSSSVVVVSSSGGGSSVV......',
  'VSVSSVVVVSSSSGGGGGSSSGGSSSSVV.....',
  '.VVSSVVVVSSSGGSSSSSSSGSSSSSSVV....',
  '..VSSVV.VVSSGSSSSSSSSGSSSSSSSV....',
  '..VVVV..VVSSGSSSSSSSSVSSSSSSSV....',
  '........VVSSSSSSSSSSSVVSSSSSSV....',
  '.......VVGGSSSSSSSSSV.VVSSSVVV....',
  '.......VGGSSSSSSSSSV...VVSVVV.....',
  '.......VGSSSVVVSSSSV....VVVV......',
  '.....VVGGSSV..VVSSSVV.............',
  '....VGGSSSV....VGGSSSV............',
  '....VGSSSSV.....VGSSSV............',
  '....VSSSSVV.....VSSSSVV...........',
  '....VVVVVV......VVVVVV............'
]);

// Boss Chest / Occult Coffer (22x18): Dark wood/iron coffer, ivory clasps, glowing crimson seal
const CHEST_SPRITE = parseAsciiSprite([
  '....VVVVVVVVVVVVVV....',
  '..VVCCGGSSSSSSGGCCVV..',
  '.VCCGGGSSSSSSSSGGGCCV.',
  '.VCCVGGGGGGGGGGGGVCCV.',
  'VVCCVSSSSSSSSSSSSVCCVV',
  'VCSVVVVVVVVVVVVVVVVSCV',
  'VCCVVVVVVCRRCVVVVVVCCV',
  'VVVVVVVVVRRRRVVVVVVVVV',
  'VCSVVVVVVCRRCVVVVVVSCV',
  'VCSGGVVVVVVVVVVVVGGSCV',
  'VCSGGSSSSVCCVSSSSGGSCV',
  'VCSGGSSSSVCCVSSSSGGSCV',
  'VCSSSGGGGVCCVGGGGSSSCV',
  'VCSSSSSSSSVVSSSSSSSSCV',
  'VCCSSSSSSSSSSSSSSSSCCV',
  'VVCCGGGGGGGGGGGGGGCCVV',
  '.VVCCCCCCCCCCCCCCCCVV.',
  '..VVVVVVVVVVVVVVVVVV..'
]);

// Ghost Summon Frame 0 (floating wisp tail left)
const GHOST_SUMMON_0 = parseAsciiSprite([
  '.....VVVVVV.......',
  '...VVCCCCCCVV.....',
  '..VCCCCCCCCCCV....',
  '.VCCCCGGGGCCCCV...',
  '.VCCGGCCCCCCGGCV..',
  'VCCGGCCCCCCCCGGCV.',
  'VCCGCCCCVVCCVVGCV.',
  'VCCGCCCCVVCCVVGCV.',
  'VCCGGCCCCCCCCGGCV.',
  '.VSCGGCCCCCCGGSCV.',
  '.VSCGGGGGGGGGGSCV.',
  '..VSCGGGGGGGGSCV..',
  '.VVSSCGGGGGGSSV...',
  'VVSVVSGGGGGGSSV...',
  'VV..VVVSGGGSVV....',
  '......VV.VVVV.....',
  '..........VV......'
]);

// Ghost Summon Frame 1 (floating wisp tail fluttering right/curled)
const GHOST_SUMMON_1 = parseAsciiSprite([
  '.....VVVVVV.......',
  '...VVCCCCCCVV.....',
  '..VCCCCCCCCCCV....',
  '.VCCCCGGGGCCCCV...',
  '.VCCGGCCCCCCGGCV..',
  'VCCGGCCCCCCCCGGCV.',
  'VCCGCCCCVVCCVVGCV.',
  'VCCGCCCCVVCCVVGCV.',
  'VCCGGCCCCCCCCGGCV.',
  '.VSCGGCCCCCCGGSCV.',
  '.VSCGGGGGGGGGGSCV.',
  '..VSCGGGGGGGGSCV..',
  '..VSSCGGGGGGSSCV..',
  '...VSSGGGGGGSSCV..',
  '..VVSVVSGGGGSVVV..',
  '..VV..VVVGGGGSV...',
  '........VVVVVV....'
]);

// ============================================================================
// 7. Build All Sprites, Pack into Single Sprite Sheet + Emit TypeScript Atlas
// ============================================================================
const repoRoot = process.argv[2];
const pilotBmpPath = process.argv[3];
const weaponsBmpPath = process.argv[4];
const previewOutPath = process.argv[5];

const pilotImg = decodeBmp(pilotBmpPath);
const pilotMask = buildForegroundMask(pilotImg);
const pilotPitch = detectNativePitch(pilotImg, pilotMask, 5.0, 14.0);
console.log(`Pilot BMP: ${pilotImg.width}x${pilotImg.height}, pitch=${pilotPitch.toFixed(2)}`);

const weaponsImg = decodeBmp(weaponsBmpPath);
const weaponsMask = buildForegroundMask(weaponsImg);
// Weapons 1024x1024 sheet has crisp ~8px native pixel blocks (never pick harmonic 16px!)
const weaponsPitch = detectNativePitch(weaponsImg, weaponsMask, 6.0, 10.5);
console.log(`Weapons BMP: ${weaponsImg.width}x${weaponsImg.height}, pitch=${weaponsPitch.toFixed(2)}`);

const hero0 = extractGridSprite(pilotImg, pilotMask, 3, 2, 0, 0, pilotPitch);
const [hero1, hero2] = deriveHeroWalkFrames(hero0);
const shadowRaw = extractGridSprite(pilotImg, pilotMask, 3, 2, 1, 0, pilotPitch);
const shadow0 = enhanceShadowSageRim(shadowRaw);
const { walk1: shadow1, attack: shadowAtk } = deriveShadowAnimFrames(shadow0);
const eyebat0 = extractGridSprite(pilotImg, pilotMask, 3, 2, 2, 0, pilotPitch);
const { flap1: eyebat1, attack: eyebatAtk } = deriveEyebatAnimFrames(eyebat0);
const boss0 = extractGridSprite(pilotImg, pilotMask, 3, 2, 0, 1, pilotPitch);
const { float1: boss1, attack: bossAtk } = deriveBossAnimFrames(boss0);

// Full-detail native pixel-art weapon icons (~42-48px) for Home cards & Codex
const revFull = extractGridSprite(weaponsImg, weaponsMask, 2, 2, 0, 0, weaponsPitch);
const shgFull = extractGridSprite(weaponsImg, weaponsMask, 2, 2, 1, 0, weaponsPitch);
const xbwFull = extractGridSprite(weaponsImg, weaponsMask, 2, 2, 0, 1, weaponsPitch);
const smgFull = extractGridSprite(weaponsImg, weaponsMask, 2, 2, 1, 1, weaponsPitch);

// Compact in-hand weapons (~18-22px wide) rendered at EXACT 2x integer scale (ZERO mixels next to 2x Hero!)
function downscaleWeaponHand(full, targetW) {
  const scale = targetW / full.w;
  const nw = Math.max(10, Math.round(full.w * scale));
  const nh = Math.max(6, Math.round(full.h * scale));
  const out = new Int8Array(nw * nh).fill(-1);
  const priority = [1, 2, 3, 4, 5];
  for (let y = 0; y < nh; y++) {
    const sy0 = Math.floor((y * full.h) / nh);
    const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * full.h) / nh));
    for (let x = 0; x < nw; x++) {
      const sx0 = Math.floor((x * full.w) / nw);
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * full.w) / nw));
      let fg = 0, tot = 0;
      const votes = [0, 0, 0, 0, 0];
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          tot++;
          const v = full.grid[sy * full.w + sx];
          if (v >= 0) { fg++; votes[v]++; }
        }
      }
      if (fg * 2 >= tot && fg > 0) {
        let best = 0, bestScore = -1;
        for (let p = 0; p < 5; p++) {
          if (votes[p] === 0) continue;
          const sc = votes[p] * 10 + priority[p];
          if (sc > bestScore) { bestScore = sc; best = p; }
        }
        out[y * nw + x] = best;
      }
    }
  }
  const padW = nw + 2, padH = nh + 2;
  const outlined = new Int8Array(padW * padH).fill(-1);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      outlined[(y + 1) * padW + (x + 1)] = out[y * nw + x];
    }
  }
  const finalGrid = new Int8Array(outlined);
  for (let y = 0; y < padH; y++) {
    for (let x = 0; x < padW; x++) {
      const i = y * padW + x;
      if (outlined[i] >= 0) continue;
      const touch =
        (x > 0 && outlined[i - 1] >= 0) ||
        (x < padW - 1 && outlined[i + 1] >= 0) ||
        (y > 0 && outlined[i - padW] >= 0) ||
        (y < padH - 1 && outlined[i + padW] >= 0);
      if (touch) finalGrid[i] = 0;
    }
  }
  return trimGrid(finalGrid, padW, padH);
}

const revolverHand = downscaleWeaponHand(revFull, 16);
const shotgunHand = downscaleWeaponHand(shgFull, 20);
const crossbowHand = downscaleWeaponHand(xbwFull, 20);
const smgHand = downscaleWeaponHand(smgFull, 19);

console.log(
  `Weapons full -> hand: rev ${revFull.w}x${revFull.h}/${revolverHand.w}x${revolverHand.h}, shg ${shgFull.w}x${shgFull.h}/${shotgunHand.w}x${shotgunHand.h}, xbw ${xbwFull.w}x${xbwFull.h}/${crossbowHand.w}x${crossbowHand.h}, smg ${smgFull.w}x${smgFull.h}/${smgHand.w}x${smgHand.h}`
);

// Canonical entity catalog to pack into dawn-entities.png
// ALL in-game sprites share exact 2x integer texel scale (ZERO mixels!)
const ENTRIES = [
  // Hero: idle + 2 alternating leg stride frames
  { id: 'hero_0', sprite: hero0, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  { id: 'hero_1', sprite: hero1, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  { id: 'hero_2', sprite: hero2, scale: 2, anchorX: 0.5, anchorY: 0.62 },
  // Shadow Imp (walker): 2 walk frames + claw-lunge attack frame
  { id: 'shadow', sprite: shadow0, scale: 2, anchorX: 0.5, anchorY: 0.55 },
  { id: 'shadow_1', sprite: shadow1, scale: 2, anchorX: 0.5, anchorY: 0.55 },
  { id: 'shadow_atk', sprite: shadowAtk, scale: 2, anchorX: 0.45, anchorY: 0.55 },
  // Eyebat (flier): wings UP + wings DOWN + glaring fire attack frame
  { id: 'eyebat', sprite: eyebat0, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'eyebat_1', sprite: eyebat1, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'eyebat_atk', sprite: eyebatAtk, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  // Cultist (walker): 2 step frames + raised-staff casting attack frame
  { id: 'cultist', sprite: CULTIST_SPRITE_0, scale: 2, anchorX: 0.44, anchorY: 0.56 },
  { id: 'cultist_1', sprite: CULTIST_SPRITE_1, scale: 2, anchorX: 0.44, anchorY: 0.56 },
  { id: 'cultist_atk', sprite: CULTIST_SPRITE_ATK, scale: 2, anchorX: 0.44, anchorY: 0.58 },
  // Brute (heavy walker): 2 stomp frames + overhead double-arm slam attack frame
  { id: 'brute', sprite: BRUTE_SPRITE_0, scale: 2, anchorX: 0.48, anchorY: 0.56 },
  { id: 'brute_1', sprite: BRUTE_SPRITE_1, scale: 2, anchorX: 0.48, anchorY: 0.56 },
  { id: 'brute_atk', sprite: BRUTE_SPRITE_ATK, scale: 2, anchorX: 0.48, anchorY: 0.58 },
  // Boss El Vigia Abisal (floater): 2 undulating tentacle frames + enraged crimson attack frame
  { id: 'boss', sprite: boss0, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  { id: 'boss_1', sprite: boss1, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  { id: 'boss_atk', sprite: bossAtk, scale: 2, anchorX: 0.5, anchorY: 0.52 },
  // Boss Chest & Ghost Summon (floaters)
  { id: 'chest', sprite: CHEST_SPRITE, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'ghost_summon', sprite: GHOST_SUMMON_0, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'ghost_summon_1', sprite: GHOST_SUMMON_1, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  // Compact 2x in-hand weapons (zero mixels next to 2x Hero!)
  { id: 'weapon_revolver', sprite: revolverHand, scale: 2, anchorX: 0.28, anchorY: 0.55, muzzleX: 0.96, muzzleY: 0.25 },
  { id: 'weapon_shotgun', sprite: shotgunHand, scale: 2, anchorX: 0.26, anchorY: 0.55, muzzleX: 0.97, muzzleY: 0.32 },
  { id: 'weapon_crossbow', sprite: crossbowHand, scale: 2, anchorX: 0.34, anchorY: 0.54, muzzleX: 0.97, muzzleY: 0.48 },
  { id: 'weapon_smg', sprite: smgHand, scale: 2, anchorX: 0.28, anchorY: 0.52, muzzleX: 0.97, muzzleY: 0.36 },
  // Full crisp Nano Banana weapon illustrations for Home cards & Codex
  { id: 'icon_weapon_revolver', sprite: revFull, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'icon_weapon_shotgun', sprite: shgFull, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'icon_weapon_crossbow', sprite: xbwFull, scale: 2, anchorX: 0.5, anchorY: 0.5 },
  { id: 'icon_weapon_smg', sprite: smgFull, scale: 2, anchorX: 0.5, anchorY: 0.5 }
];

// Simple shelf packer with 2px transparent bleed padding between sprites
const PAD = 2;
const MAX_SHEET_W = 384;
let curX = PAD;
let curY = PAD;
let rowH = 0;
let sheetW = 0;

const packed = [];
for (const entry of ENTRIES) {
  const { w, h } = entry.sprite;
  if (curX + w + PAD > MAX_SHEET_W) {
    curX = PAD;
    curY += rowH + PAD;
    rowH = 0;
  }
  packed.push({ ...entry, x: curX, y: curY, w, h });
  curX += w + PAD;
  if (curX > sheetW) sheetW = curX;
  if (h > rowH) rowH = h;
}
const sheetH = curY + rowH + PAD;

const sheetRgba = Buffer.alloc(sheetW * sheetH * 4);
const validRgb = new Set(PALETTE.map((p) => `${p.r},${p.g},${p.b}`));
let violations = 0;

console.log('\n=== PHASE 1 SPRITE SHEET QA AUDIT ===');
for (const item of packed) {
  const counts = [0, 0, 0, 0, 0];
  let opaque = 0;
  const { grid, w, h } = item.sprite;
  for (let sy = 0; sy < h; sy++) {
    for (let sx = 0; sx < w; sx++) {
      const pIdx = grid[sy * w + sx];
      if (pIdx < 0) continue;
      const p = PALETTE[pIdx];
      const o = ((item.y + sy) * sheetW + (item.x + sx)) * 4;
      sheetRgba[o] = p.r;
      sheetRgba[o + 1] = p.g;
      sheetRgba[o + 2] = p.b;
      sheetRgba[o + 3] = 255;
      counts[pIdx]++;
      opaque++;
      if (!validRgb.has(`${p.r},${p.g},${p.b}`)) violations++;
    }
  }
  const pct = counts.map((c) => ((c / Math.max(1, opaque)) * 100).toFixed(1) + '%');
  console.log(
    `${item.id.padEnd(16)} | ${String(w + 'x' + h).padEnd(6)} @ (${String(item.x).padStart(3)},${String(item.y).padStart(3)}) | V:${pct[0].padStart(5)} S:${pct[1].padStart(5)} G:${pct[2].padStart(5)} C:${pct[3].padStart(5)} R:${pct[4].padStart(5)}`
  );
}

const outSpriteDir = path.join(repoRoot, 'frontend', 'public', 'assets', 'sprites');
fs.mkdirSync(outSpriteDir, { recursive: true });
const outSheetPath = path.join(outSpriteDir, 'dawn-entities.png');
const pngBytes = encodePng(sheetW, sheetH, sheetRgba);
fs.writeFileSync(outSheetPath, pngBytes);
console.log(`\nWrote Sprite Sheet: ${outSheetPath} (${sheetW}x${sheetH}, ${pngBytes.length} bytes / ${(pngBytes.length / 1024).toFixed(2)} KB)`);
console.log(`Strict Palette & Binary-Alpha Violations: ${violations}`);

// Emit typed TypeScript sprite-atlas.ts
const atlasLines = [
  "import { EnemyKind, PrimaryWeaponId } from '../models/game.models';",
  '',
  'export type DawnSpriteId =',
  ...packed.map((p, idx) => `  | '${p.id}'${idx === packed.length - 1 ? ';' : ''}`),
  '',
  'export interface DawnSpriteFrame {',
  '  readonly x: number;',
  '  readonly y: number;',
  '  readonly w: number;',
  '  readonly h: number;',
  '  readonly scale: number;',
  '  readonly anchorX: number;',
  '  readonly anchorY: number;',
  '  readonly muzzleX?: number;',
  '  readonly muzzleY?: number;',
  '}',
  '',
  `export const DAWN_SPRITE_SHEET_URL = '/assets/sprites/dawn-entities.png';`,
  `export const DAWN_SPRITE_SHEET_WIDTH = ${sheetW};`,
  `export const DAWN_SPRITE_SHEET_HEIGHT = ${sheetH};`,
  '',
  'export const DAWN_SPRITE_ATLAS: Readonly<Record<DawnSpriteId, DawnSpriteFrame>> = {',
  ...packed.map((p, idx) => {
    const extra =
      p.muzzleX !== undefined
        ? `, muzzleX: ${p.muzzleX}, muzzleY: ${p.muzzleY}`
        : '';
    return `  ${p.id}: { x: ${p.x}, y: ${p.y}, w: ${p.w}, h: ${p.h}, scale: ${p.scale}, anchorX: ${p.anchorX}, anchorY: ${p.anchorY}${extra} }${idx === packed.length - 1 ? '' : ','}`;
  }),
  '};',
  '',
  'export interface EnemyAnimationSet {',
  '  readonly locMode: \'walk\' | \'float\';',
  '  readonly frame0: DawnSpriteId;',
  '  readonly frame1: DawnSpriteId;',
  '  readonly attack: DawnSpriteId;',
  '}',
  '',
  'export const ENEMY_SPRITE_MAP: Readonly<Record<EnemyKind, DawnSpriteId>> = {',
  "  shadow: 'shadow',",
  "  eyebat: 'eyebat',",
  "  cultist: 'cultist',",
  "  brute: 'brute',",
  "  boss: 'boss'",
  '};',
  '',
  'export const ENEMY_ANIMATION_MAP: Readonly<Record<EnemyKind, EnemyAnimationSet>> = {',
  "  shadow: { locMode: 'walk', frame0: 'shadow', frame1: 'shadow_1', attack: 'shadow_atk' },",
  "  eyebat: { locMode: 'float', frame0: 'eyebat', frame1: 'eyebat_1', attack: 'eyebat_atk' },",
  "  cultist: { locMode: 'walk', frame0: 'cultist', frame1: 'cultist_1', attack: 'cultist_atk' },",
  "  brute: { locMode: 'walk', frame0: 'brute', frame1: 'brute_1', attack: 'brute_atk' },",
  "  boss: { locMode: 'float', frame0: 'boss', frame1: 'boss_1', attack: 'boss_atk' }",
  '};',
  '',
  'export const WEAPON_SPRITE_MAP: Readonly<Record<PrimaryWeaponId, DawnSpriteId>> = {',
  "  revolver: 'weapon_revolver',",
  "  shotgun: 'weapon_shotgun',",
  "  crossbow: 'weapon_crossbow',",
  "  smg: 'weapon_smg'",
  '};',
  '',
  'export const WEAPON_ICON_SPRITE_MAP: Readonly<Record<PrimaryWeaponId, DawnSpriteId>> = {',
  "  revolver: 'icon_weapon_revolver',",
  "  shotgun: 'icon_weapon_shotgun',",
  "  crossbow: 'icon_weapon_crossbow',",
  "  smg: 'icon_weapon_smg'",
  '};',
  ''
];
const atlasOutPath = path.join(repoRoot, 'frontend', 'src', 'app', 'features', 'game', 'rendering', 'sprite-atlas.ts');
fs.writeFileSync(atlasOutPath, atlasLines.join('\n'), 'utf8');
console.log(`Wrote TypeScript Atlas: ${atlasOutPath}`);

// Render a crisp in-game mockup preview of ALL Phase 1 sprites together on the real arena floor + Home weapon bar!
if (previewOutPath) {
  const pw = 960;
  const ph = 540;
  const pbuf = Buffer.alloc(pw * ph * 4);
  const setP = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= pw || y < 0 || y >= ph) return;
    const o = (y * pw + x) * 4;
    if (a === 255) { pbuf[o] = r; pbuf[o + 1] = g; pbuf[o + 2] = b; pbuf[o + 3] = 255; }
    else if (a > 0) {
      const af = a / 255;
      pbuf[o] = Math.round(pbuf[o] * (1 - af) + r * af);
      pbuf[o + 1] = Math.round(pbuf[o + 1] * (1 - af) + g * af);
      pbuf[o + 2] = Math.round(pbuf[o + 2] * (1 - af) + b * af);
      pbuf[o + 3] = 255;
    }
  };
  const rect = (x0, y0, w, h, pi, a = 255) => {
    const c = PALETTE[pi];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) setP(x, y, c.r, c.g, c.b, a);
  };
  const box = (x0, y0, w, h, pi, t = 2) => {
    rect(x0, y0, w, t, pi); rect(x0, y0 + h - t, w, t, pi);
    rect(x0, y0, t, h, pi); rect(x0 + w - t, y0, t, h, pi);
  };
  const blit = (item, dx, dy, sc) => {
    const { grid, w, h } = item.sprite;
    for (let sy = 0; sy < h; sy++) {
      for (let sx = 0; sx < w; sx++) {
        const pi = grid[sy * w + sx];
        if (pi < 0) continue;
        const c = PALETTE[pi];
        for (let py = 0; py < sc; py++) for (let px = 0; px < sc; px++) setP(dx + sx * sc + px, dy + sy * sc + py, c.r, c.g, c.b, 255);
      }
    }
  };
  const byId = Object.fromEntries(packed.map((p) => [p.id, p]));

  rect(0, 0, pw, ph, 0);
  // Arena surface
  rect(20, 20, 920, 320, 1);
  for (let x = 20; x < 940; x += 72) rect(x, 20, 1, 320, 0, 110);
  for (let y = 20; y < 340; y += 72) rect(20, y, 920, 1, 0, 110);
  box(20, 20, 920, 320, 3, 2);

  // Preview Strip: Walk Cycles, Float/Fly Cycles, and Enemy Attack Frames at true 2x game scale!
  const rows = [
    ['hero_0', 'hero_1', 'hero_2', 'ghost_summon', 'ghost_summon_1', 'chest'],
    ['shadow', 'shadow_1', 'shadow_atk', 'eyebat', 'eyebat_1', 'eyebat_atk'],
    ['cultist', 'cultist_1', 'cultist_atk', 'brute', 'brute_1', 'brute_atk'],
    ['boss', 'boss_1', 'boss_atk']
  ];
  const rowYs = [95, 195, 295, 480];
  for (let r = 0; r < rows.length; r++) {
    let rx = 44;
    for (const id of rows[r]) {
      const it = byId[id];
      blit(it, rx, rowYs[r] - it.h * 2, 2);
      rx += it.w * 2 + 26;
    }
  }

  fs.writeFileSync(previewOutPath, encodePng(pw, ph, pbuf));
  console.log(`Wrote Phase 1 full lineup preview: ${previewOutPath}`);
}
