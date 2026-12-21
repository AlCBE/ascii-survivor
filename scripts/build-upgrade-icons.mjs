#!/usr/bin/env node
/**
 * ASCII SURVIVOR — Deterministic 32x32 5-Color Pixel-Art Upgrade, Branch & Synergy Icon Compiler
 *
 * Crafts all 62 narrative 32x32 pixel-art icons (10 Branch Emblems + 40 Upgrades + 12 Synergies)
 * strictly in the 5 Dawn colors (#252130, #2B3346, #57705D, #F3D7BF, #F2506E) with zero mixels,
 * verifies 0 palette / transparency violations, packs them into:
 *   - frontend/public/assets/sprites/dawn-icons-32.png (8x8 grid of 32x32 tiles = 256x256 px)
 *   - frontend/src/app/shared/components/dawn-upgrade-icon/upgrade-icon-atlas.ts
 *
 * Optionally emits 4x visual-inspection contact sheets when --inspect <dir> is passed.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PAL = {
  V: [0x25, 0x21, 0x30, 255], // #252130 void
  S: [0x2b, 0x33, 0x46, 255], // #2B3346 slate
  G: [0x57, 0x70, 0x5d, 255], // #57705D sage
  C: [0xf3, 0xd7, 0xbf, 255], // #F3D7BF cream
  R: [0xf2, 0x50, 0x6e, 255]  // #F2506E crimson
};
const IDX_TO_RGBA = [null, PAL.V, PAL.S, PAL.G, PAL.C, PAL.R];
const V = 1, S = 2, G = 3, C = 4, R = 5;

// ============================================================================
// 1. Integer 32x32 Pixel-Art Primitives
// ============================================================================
class PixelCanvas {
  constructor(w = 32, h = 32) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8Array(w * h);
  }
  px(x, y, col) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.buf[y * this.w + x] = col;
  }
  rect(x, y, w, h, col) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, col);
  }
  disc(cx, cy, r, col) {
    const r2 = r * r;
    const lim = Math.ceil(r);
    for (let dy = -lim; dy <= lim; dy++) {
      for (let dx = -lim; dx <= lim; dx++) {
        if (dx * dx + dy * dy <= r2) this.px(cx + dx, cy + dy, col);
      }
    }
  }
  ring(cx, cy, r, col, thick = 1.2) {
    const rIn = Math.max(0, r - thick * 0.5);
    const rOut = r + thick * 0.5;
    const lim = Math.ceil(rOut);
    for (let dy = -lim; dy <= lim; dy++) {
      for (let dx = -lim; dx <= lim; dx++) {
        const d = Math.hypot(dx, dy);
        if (d >= rIn && d <= rOut) this.px(cx + dx, cy + dy, col);
      }
    }
  }
  ellipse(cx, cy, rx, ry, col, rot = 0) {
    const cos = Math.cos(-rot), sin = Math.sin(-rot);
    const lim = Math.ceil(Math.max(rx, ry)) + 1;
    for (let dy = -lim; dy <= lim; dy++) {
      for (let dx = -lim; dx <= lim; dx++) {
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1.0) this.px(cx + dx, cy + dy, col);
      }
    }
  }
  line(x0, y0, x1, y1, col, thickness = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5));
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const x = x0 + (x1 - x0) * f;
      const y = y0 + (y1 - y0) * f;
      if (thickness <= 1) this.px(x, y, col);
      else this.disc(x, y, thickness * 0.5, col);
    }
  }
  poly(pts, col) {
    let minY = this.h, maxY = 0;
    for (const [, y] of pts) { minY = Math.min(minY, Math.floor(y)); maxY = Math.max(maxY, Math.ceil(y)); }
    minY = Math.max(0, minY); maxY = Math.min(this.h - 1, maxY);
    for (let y = minY; y <= maxY; y++) {
      const nodes = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi < y + 0.5 && yj >= y + 0.5) || (yj < y + 0.5 && yi >= y + 0.5)) {
          nodes.push(xi + ((y + 0.5 - yi) / (yj - yi)) * (xj - xi));
        }
      }
      nodes.sort((a, b) => a - b);
      for (let i = 0; i < nodes.length - 1; i += 2) {
        const xA = Math.max(0, Math.round(nodes[i]));
        const xB = Math.min(this.w - 1, Math.round(nodes[i + 1]));
        for (let x = xA; x <= xB; x++) this.px(x, y, col);
      }
    }
  }
  blit(other, ox = 0, oy = 0) {
    for (let y = 0; y < other.h; y++) {
      for (let x = 0; x < other.w; x++) {
        const c = other.buf[y * other.w + x];
        if (c !== 0) this.px(x + ox, y + oy, c);
      }
    }
  }
  addOutline(outlineCol = V) {
    const src = new Uint8Array(this.buf);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (src[y * this.w + x] !== 0) continue;
        const hasNeighbor =
          (x > 0 && src[y * this.w + x - 1] !== 0 && src[y * this.w + x - 1] !== outlineCol) ||
          (x < this.w - 1 && src[y * this.w + x + 1] !== 0 && src[y * this.w + x + 1] !== outlineCol) ||
          (y > 0 && src[(y - 1) * this.w + x] !== 0 && src[(y - 1) * this.w + x] !== outlineCol) ||
          (y < this.h - 1 && src[(y + 1) * this.w + x] !== 0 && src[(y + 1) * this.w + x] !== outlineCol);
        if (hasNeighbor) this.buf[y * this.w + x] = outlineCol;
      }
    }
  }
  // Reusable pixel-art motifs
  drawBullet(cx, cy, angle, len, halfW, tipLen, opts = {}) {
    const { bodyCol = C, shadeCol = G, rimCol = C, tipCol = R, glintCol = C, separator = true } = opts;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const nx = -sin, ny = cos;
    for (let t = -len / 2; t <= len / 2 + tipLen; t += 0.35) {
      let w = halfW;
      let isTip = false;
      if (t > len / 2) {
        isTip = true;
        const f = (t - len / 2) / tipLen;
        w = halfW * Math.pow(Math.max(0, 1 - f * f), 0.65);
      }
      for (let u = -w; u <= w; u += 0.35) {
        const x = cx + cos * t + nx * u;
        const y = cy + sin * t + ny * u;
        let col = bodyCol;
        if (isTip) {
          col = u < -w * 0.2 && t < len / 2 + tipLen * 0.65 ? glintCol : tipCol;
        } else if (separator && Math.abs(t - len / 2) < 0.7) {
          col = V;
        } else if (t < -len / 2 + 1.8) {
          col = u > 0.5 ? S : rimCol;
        } else if (t < -len / 2 + 2.9) {
          col = V;
        } else {
          col = u > w * 0.38 ? shadeCol : u < -w * 0.35 ? C : bodyCol;
        }
        this.px(x, y, col);
      }
    }
  }
  drawFlame(bx, by, height, baseW, curlAmp = 2.2, phase = 0) {
    for (let r = 0; r < height; r++) {
      const f = r / height;
      const belly = Math.sin(Math.min(1, f * 1.25) * Math.PI);
      const taper = 1 - Math.pow(f, 1.15);
      const half = Math.max(0.5, (baseW * 0.5) * (0.48 * belly + 0.62 * taper));
      const curl = Math.sin(phase + f * 3.8) * f * curlAmp;
      for (let dx = -Math.ceil(half); dx <= Math.ceil(half); dx++) {
        if (Math.abs(dx) <= half) {
          const inner = f < 0.6 && Math.abs(dx - curl * 0.2) <= half * (0.55 - f * 0.42);
          this.px(bx + dx + curl, by - r, inner ? C : R);
        }
      }
    }
  }
  drawSkull(cx, cy, scale = 1, opts = {}) {
    const { eyeCol = R, craniumCol = C, shadeCol = G, jaw = true } = opts;
    const rx = 5.4 * scale, ry = 4.6 * scale;
    this.ellipse(cx, cy - 1 * scale, rx, ry, shadeCol);
    this.ellipse(cx - 0.5 * scale, cy - 1.5 * scale, rx * 0.85, ry * 0.82, craniumCol);
    if (jaw) {
      this.rect(Math.round(cx - 3.0 * scale), Math.round(cy + 2.3 * scale), Math.round(6.1 * scale), Math.round(3.2 * scale), shadeCol);
      this.rect(Math.round(cx - 2.4 * scale), Math.round(cy + 2.0 * scale), Math.round(4.9 * scale), Math.round(2.4 * scale), craniumCol);
      this.px(cx - 1.4 * scale, cy + 4.1 * scale, V);
      this.px(cx, cy + 4.1 * scale, V);
      this.px(cx + 1.4 * scale, cy + 4.1 * scale, V);
    }
    this.disc(cx - 2.2 * scale, cy - 0.2 * scale, 1.5 * scale, V);
    this.disc(cx + 2.2 * scale, cy - 0.2 * scale, 1.5 * scale, V);
    this.px(cx - 2.1 * scale, cy - 0.2 * scale, eyeCol);
    this.px(cx + 2.1 * scale, cy - 0.2 * scale, eyeCol);
    this.px(cx, cy + 1.4 * scale, V);
  }
  drawHeart(cx, cy, scale = 1, bodyCol = R, shadeCol = S, glintCol = C) {
    this.disc(cx - 3.8 * scale, cy - 1.5 * scale, 4.5 * scale, bodyCol);
    this.disc(cx + 3.8 * scale, cy - 1.5 * scale, 4.5 * scale, bodyCol);
    this.poly([
      [cx - 8.2 * scale, cy],
      [cx + 8.2 * scale, cy],
      [cx, cy + 9.2 * scale]
    ], bodyCol);
    this.poly([
      [cx + 3.4 * scale, cy + 1.2 * scale],
      [cx + 7.2 * scale, cy],
      [cx, cy + 8.2 * scale]
    ], shadeCol);
    this.rect(Math.round(cx - 6 * scale), Math.round(cy - 4 * scale), Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)), glintCol);
    this.px(cx - 4 * scale, cy - 4 * scale, glintCol);
    this.px(cx - 6 * scale, cy - 2 * scale, glintCol);
  }
  drawGhost(cx, cy, scale = 1, bodyCol = C, shadeCol = G, eyeCol = R) {
    this.ellipse(cx, cy - 2.5 * scale, 6.2 * scale, 5.8 * scale, shadeCol);
    this.ellipse(cx - 0.5 * scale, cy - 3 * scale, 5.3 * scale, 5.0 * scale, bodyCol);
    this.poly([
      [cx - 6 * scale, cy - 2 * scale],
      [cx + 6 * scale, cy - 2 * scale],
      [cx + 5.5 * scale, cy + 7.5 * scale],
      [cx + 2.5 * scale, cy + 4.5 * scale],
      [cx, cy + 8.5 * scale],
      [cx - 2.5 * scale, cy + 4.5 * scale],
      [cx - 5.5 * scale, cy + 7.5 * scale]
    ], shadeCol);
    this.poly([
      [cx - 4.8 * scale, cy - 2 * scale],
      [cx + 4.6 * scale, cy - 2 * scale],
      [cx + 4.2 * scale, cy + 5.5 * scale],
      [cx + 2 * scale, cy + 3.5 * scale],
      [cx, cy + 6.5 * scale],
      [cx - 2 * scale, cy + 3.5 * scale],
      [cx - 4.2 * scale, cy + 5.5 * scale]
    ], bodyCol);
    // Glowing crimson eyes
    this.disc(cx - 2.2 * scale, cy - 2.2 * scale, 1.4 * scale, V);
    this.disc(cx + 2.2 * scale, cy - 2.2 * scale, 1.4 * scale, V);
    this.px(cx - 2.0 * scale, cy - 2.2 * scale, eyeCol);
    this.px(cx + 2.0 * scale, cy - 2.2 * scale, eyeCol);
  }
  drawShield(cx, cy, scale = 1, trimCol = C, faceCol = S, crossCol = C, crossCenterCol = R) {
    const w = 9.5 * scale, top = -10.5 * scale, mid = 1.5 * scale, bot = 11.5 * scale;
    this.poly([
      [cx - w, cy + top], [cx + w, cy + top],
      [cx + w, cy + mid], [cx, cy + bot], [cx - w, cy + mid]
    ], trimCol);
    const iw = 7.4 * scale;
    this.poly([
      [cx - iw, cy + top + 2 * scale], [cx + iw, cy + top + 2 * scale],
      [cx + iw, cy + mid - 0.5 * scale], [cx, cy + bot - 2.4 * scale], [cx - iw, cy + mid - 0.5 * scale]
    ], faceCol);
    // Left half subtle sage metallic sheen
    this.poly([
      [cx - iw, cy + top + 2 * scale], [cx, cy + top + 2 * scale],
      [cx, cy + bot - 2.4 * scale], [cx - iw, cy + mid - 0.5 * scale]
    ], G);
    // Central heraldic cross
    const cw = Math.max(2, Math.round(2.4 * scale));
    this.rect(Math.round(cx - cw * 0.5), Math.round(cy - 6.5 * scale), cw, Math.round(13.5 * scale), crossCol);
    this.rect(Math.round(cx - 5.5 * scale), Math.round(cy - 2.2 * scale), Math.round(11 * scale), cw, crossCol);
    if (crossCenterCol) {
      this.rect(Math.round(cx - cw * 0.5), Math.round(cy - 2.2 * scale), cw, cw, crossCenterCol);
    }
  }
  drawBoot(ox, oy, scale = 1, wing = true) {
    // Gothic hunter's ankle boot pointing right
    this.poly([
      [ox, oy - 7 * scale], [ox + 6 * scale, oy - 7 * scale],
      [ox + 6.5 * scale, oy + 1 * scale], [ox + 13 * scale, oy + 3 * scale],
      [ox + 13.5 * scale, oy + 6.5 * scale], [ox - 1 * scale, oy + 6.5 * scale],
      [ox - 1 * scale, oy - 6 * scale]
    ], S);
    // Cream cuff & highlight toe
    this.rect(Math.round(ox), Math.round(oy - 7 * scale), Math.round(6 * scale), Math.round(2.5 * scale), C);
    this.poly([
      [ox + 1 * scale, oy - 4 * scale], [ox + 4.5 * scale, oy - 4 * scale],
      [ox + 5 * scale, oy + 2 * scale], [ox + 11.5 * scale, oy + 3.5 * scale],
      [ox + 11.5 * scale, oy + 5 * scale], [ox + 1 * scale, oy + 5 * scale]
    ], G);
    this.rect(Math.round(ox - 1 * scale), Math.round(oy + 5.2 * scale), Math.round(14.5 * scale), Math.round(1.8 * scale), C);
    // Crimson buckle detail
    this.rect(Math.round(ox + 3 * scale), Math.round(oy - 2 * scale), Math.round(2.5 * scale), Math.round(2 * scale), R);
    if (wing) {
      // Sweeping cream speed wing sprouting off heel!
      this.poly([
        [ox - 1 * scale, oy - 1 * scale],
        [ox - 9 * scale, oy - 7 * scale],
        [ox - 6.5 * scale, oy - 2.5 * scale],
        [ox - 9.5 * scale, oy - 2 * scale],
        [ox - 5.5 * scale, oy + 1 * scale],
        [ox - 7.5 * scale, oy + 2.5 * scale],
        [ox - 1 * scale, oy + 3 * scale]
      ], C);
      this.line(ox - 2 * scale, oy, ox - 7 * scale, oy - 4.5 * scale, R, 1);
    }
  }
  drawReloadArrows(cx, cy, r, col = C, tipCol = R) {
    const drawArc = (startA, endA) => {
      for (let a = startA; a <= endA; a += 0.04) {
        this.disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.35, col);
      }
      const ex = cx + Math.cos(endA) * r;
      const ey = cy + Math.sin(endA) * r;
      const tx = -Math.sin(endA), ty = Math.cos(endA);
      const rx = Math.cos(endA), ry = Math.sin(endA);
      this.poly([
        [ex + tx * 3.8, ey + ty * 3.8],
        [ex - tx * 1.4 + rx * 3.2, ey - ty * 1.4 + ry * 3.2],
        [ex - tx * 1.4 - rx * 3.2, ey - ty * 1.4 - ry * 3.2]
      ], tipCol);
    };
    drawArc(-Math.PI * 0.88, -Math.PI * 0.14);
    drawArc(Math.PI * 0.12, Math.PI * 0.86);
  }
  drawSnowflake(cx, cy, r, mainCol = G, hiCol = C, coreCol = C) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const ex = cx + Math.cos(a) * r;
      const ey = cy + Math.sin(a) * r;
      this.line(cx, cy, ex, ey, mainCol, 2.5);
      this.line(cx, cy, ex, ey, hiCol, 1.1);
      // Outer diamond barbs
      const mx = cx + Math.cos(a) * (r * 0.58);
      const my = cy + Math.sin(a) * (r * 0.58);
      this.line(mx, my, mx + Math.cos(a - 0.82) * (r * 0.36), my + Math.sin(a - 0.82) * (r * 0.36), hiCol, 1.3);
      this.line(mx, my, mx + Math.cos(a + 0.82) * (r * 0.36), my + Math.sin(a + 0.82) * (r * 0.36), hiCol, 1.3);
    }
    this.disc(cx, cy, r * 0.28, mainCol);
    this.disc(cx, cy, r * 0.16, coreCol);
  }
  drawStarBurst(sx, sy, r = 4) {
    this.line(sx - r, sy, sx + r, sy, R, 1.2);
    this.line(sx, sy - r, sx, sy + r, R, 1.2);
    this.line(sx - r * 0.72, sy - r * 0.72, sx + r * 0.72, sy + r * 0.72, C, 1);
    this.line(sx - r * 0.72, sy + r * 0.72, sx + r * 0.72, sy - r * 0.72, C, 1);
    this.disc(sx, sy, 1.5, C);
  }
  drawLightningBolt(pts, coreCol = C, glowCol = R, thick = 2.4) {
    if (glowCol) {
      for (let i = 0; i < pts.length - 1; i++) {
        this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], glowCol, thick + 1.8);
      }
    }
    for (let i = 0; i < pts.length - 1; i++) {
      this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], coreCol, thick);
    }
  }
  drawCannon(ox, oy, ang = -0.68) {
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const nx = -sin, ny = cos;
    for (let t = -8; t <= 5; t += 0.38) {
      const halfW = t > 3.5 ? 5.2 : 4.2 - (t + 8) * 0.06;
      for (let u = -halfW; u <= halfW; u += 0.38) {
        const x = ox + cos * t + nx * u;
        const y = oy + sin * t + ny * u;
        let col = S;
        if (t > 3.4 || (t > -3 && t < -1.5)) col = u < 0 ? C : G;
        else if (u < -halfW * 0.4) col = G;
        this.px(x, y, col);
      }
    }
    this.disc(ox + 1, oy + 4.5, 4.2, G);
    this.disc(ox + 1, oy + 4.5, 2.2, S);
    this.px(ox + 1, oy + 4.5, C);
  }
}

// ============================================================================
// 2. ALL 62 HANDCRAFTED 32x32 ICONS
// ============================================================================
const ICONS = {};

// ── RAMA 1: BALÍSTICA (4 — APPROVED PILOT) ───────────────────────────────────
{
  const g = new PixelCanvas();
  const noseX = 20, noseY = 12;
  for (let a = -1.42; a <= -0.14; a += 0.05) {
    g.px(noseX + Math.cos(a) * 5.8, noseY + Math.sin(a) * 5.8, R);
    g.px(noseX + Math.cos(a) * 6.8, noseY + Math.sin(a) * 6.8, C);
  }
  for (let a = -1.25; a <= -0.32; a += 0.05) {
    g.px(noseX + Math.cos(a) * 10.2, noseY + Math.sin(a) * 10.2, C);
  }
  g.line(3, 24, 7, 20, G, 1);
  g.line(7, 28, 11, 24, G, 1);
  const b = new PixelCanvas();
  b.drawBullet(13.5, 18.5, -Math.PI * 0.25, 11.5, 4.3, 7.5, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.heavy_caliber = g;
}
{
  const g = new PixelCanvas();
  g.disc(16, 16, 4.2, R);
  g.disc(16, 16, 2.2, C);
  const leftSkull = new PixelCanvas();
  leftSkull.drawSkull(14, 16.5, 0.9, { eyeCol: R, craniumCol: G, shadeCol: S, jaw: true });
  for (let y = 0; y < 32; y++) for (let x = 15; x < 32; x++) leftSkull.px(x, y, 0);
  leftSkull.addOutline(V);
  const rightSkull = new PixelCanvas();
  rightSkull.drawSkull(18, 16.5, 0.9, { eyeCol: R, craniumCol: G, shadeCol: S, jaw: true });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 17; x++) rightSkull.px(x, y, 0);
  rightSkull.addOutline(V);
  g.blit(leftSkull, -1, 0);
  g.blit(rightSkull, 1, 0);
  for (const ang of [-Math.PI / 2, Math.PI * 0.82, Math.PI * 0.18]) {
    const s = new PixelCanvas();
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const nx = -sin, ny = cos;
    g.px(16 + cos * 7.5, 16 + sin * 7.5, R);
    const cx = 16 + cos * 11.8, cy = 16 + sin * 11.8;
    s.poly([
      [cx + cos * 3.8, cy + sin * 3.8],
      [cx + nx * 2.1, cy + ny * 2.1],
      [cx - cos * 2.5, cy - sin * 2.5],
      [cx - nx * 2.1, cy - ny * 2.1]
    ], C);
    s.px(cx + cos * 2, cy + sin * 2, R);
    s.addOutline(V);
    g.blit(s);
  }
  g.addOutline(V);
  ICONS.splinter = g;
}
{
  const g = new PixelCanvas();
  for (const px0 of [9, 18]) {
    const p = new PixelCanvas();
    p.poly([[px0 - 2, 7], [px0 + 4, 7], [px0 + 4, 19], [px0 + 1, 25], [px0 - 2, 19]], S);
    p.poly([[px0 - 1, 8], [px0 + 2, 8], [px0 + 2, 18], [px0, 23], [px0 - 1, 18]], G);
    p.line(px0 - 1, 8, px0 - 1, 18, C, 1);
    p.addOutline(V);
    g.blit(p);
  }
  g.line(2, 16, 25, 16, R, 3.2);
  g.line(2, 16, 24, 16, C, 1.4);
  g.px(12, 12, C); g.px(13, 20, R);
  g.px(21, 12, C); g.px(22, 20, R);
  g.px(24, 10, G); g.px(25, 22, G);
  const tip = new PixelCanvas();
  tip.poly([[30, 16], [25, 13.2], [22, 13.2], [22, 18.8], [25, 18.8]], C);
  tip.poly([[30, 16], [26, 14.3], [26, 17.7]], R);
  tip.px(28, 16, C);
  tip.addOutline(V);
  g.blit(tip);
  g.addOutline(V);
  ICONS.lethal_pierce = g;
}
{
  const g = new PixelCanvas();
  g.line(5, 27, 25, 6, S, 2.4);
  g.line(5, 26, 24, 6, G, 1.1);
  for (let i = 0; i <= 40; i++) {
    const f = i / 40;
    const ang = -Math.PI * 0.24 - f * Math.PI * 0.85;
    const outerR = 13.6;
    const innerR = 9.0 + Math.pow(f, 1.3) * 4.5;
    for (let r = innerR; r <= outerR; r += 0.4) {
      let col = r > outerR - 1.4 ? C : r > innerR + 1.4 ? G : S;
      if (f > 0.72 && r > outerR - 1.8) col = R;
      g.px(17 + Math.cos(ang) * r, 16 + Math.sin(ang) * r, col);
    }
  }
  const sk = new PixelCanvas();
  sk.drawSkull(19.5, 18.5, 1.15, { eyeCol: R, craniumCol: C, shadeCol: G, jaw: true });
  sk.line(18, 25, 18, 28, R, 1);
  sk.line(22, 24, 22, 29, R, 1);
  sk.addOutline(V);
  g.blit(sk);
  g.addOutline(V);
  ICONS.reaper_rounds = g;
}

// ── RAMA 2: MULTIPLICACIÓN (4) ───────────────────────────────────────────────
// 5. Doble Disparo: Dos balas gemelas paralelas volando juntas con estelas de velocidad
{
  const g = new PixelCanvas();
  g.line(2, 18, 7, 13, G, 1.2);
  g.line(12, 28, 17, 23, G, 1.2);
  g.line(6, 25, 11, 20, R, 1.2);
  const b1 = new PixelCanvas();
  b1.drawBullet(12, 11.5, -Math.PI * 0.25, 10, 3.1, 5.8, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b1.addOutline(V);
  const b2 = new PixelCanvas();
  b2.drawBullet(20, 19.5, -Math.PI * 0.25, 10, 3.1, 5.8, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b2.addOutline(V);
  g.blit(b1);
  g.blit(b2);
  g.addOutline(V);
  ICONS.double_shot = g;
}
// 6. Fuego en Abanico: Fogón de disparo abriendo 3 balas en abanico claro con líneas de cono
{
  const g = new PixelCanvas();
  // Origin muzzle burst at left-center
  g.disc(5, 16, 4.2, R);
  g.disc(5.5, 16, 2.3, C);
  // 3 diverging cone trails
  const angles = [-0.46, 0, 0.46];
  for (const a of angles) {
    g.line(7, 16, 19 * Math.cos(a) + 6, 19 * Math.sin(a) + 16, R, 1.4);
    const b = new PixelCanvas();
    b.drawBullet(6 + Math.cos(a) * 16.5, 16 + Math.sin(a) * 16.5, a, 6.2, 2.3, 4.2, {
      bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false
    });
    b.addOutline(V);
    g.blit(b);
  }
  g.addOutline(V);
  ICONS.fan_fire = g;
}
// 7. Rebote Arcano: Bala rebotando en ángulo agudo contra un bloque/pared con chispa de impacto
{
  const g = new PixelCanvas();
  // Dark armored wall slab on the right edge
  const wall = new PixelCanvas();
  wall.rect(25, 4, 5, 24, S);
  wall.rect(25, 4, 2, 24, G);
  wall.line(25, 10, 29, 10, V, 1);
  wall.line(25, 22, 29, 22, V, 1);
  wall.addOutline(V);
  g.blit(wall);
  // Incoming dashed trajectory from top-left to wall center
  g.line(4, 7, 23, 15, G, 2.2);
  g.line(4, 7, 23, 15, C, 1);
  // Outgoing blazing ricochet beam bouncing sharply down-left!
  g.line(23, 15, 7, 25, R, 2.6);
  g.line(23, 15, 8, 24.5, C, 1.2);
  // Bright impact starburst on the wall
  g.drawStarBurst(24, 15, 4.5);
  // Rebounding bullet flying off to bottom-left!
  const b = new PixelCanvas();
  b.drawBullet(9, 23.8, Math.PI - 0.52, 6.5, 2.4, 4.2, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false });
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.ricochet = g;
}
// 8. Descarga Total: Lluvia densa de 5 proyectiles escalonados barriendo en diagonal
{
  const g = new PixelCanvas();
  const shots = [
    [9, 8], [21, 7], [15, 15.5], [8, 22], [22, 21]
  ];
  for (const [bx, by] of shots) {
    g.line(bx - 6.5, by + 6.5, bx - 2, by + 2, R, 1.6);
    g.line(bx - 5, by + 5, bx - 2, by + 2, C, 1);
  }
  for (const [bx, by] of shots) {
    const b = new PixelCanvas();
    b.drawBullet(bx, by, -Math.PI * 0.25, 5.2, 2.1, 3.6, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false });
    b.addOutline(V);
    g.blit(b);
  }
  g.px(4, 13, C); g.px(27, 14, R); g.px(16, 27, C);
  g.addOutline(V);
  ICONS.full_barrage = g;
}

// ── RAMA 3: RECARGA (4) ──────────────────────────────────────────────────────
// 9. Manos Rápidas: Cargador rodeado de 2 flechas circulares rápidas de recarga
{
  const g = new PixelCanvas();
  g.drawReloadArrows(16, 16, 11.5, C, R);
  // Central sleek gun magazine
  const mag = new PixelCanvas();
  mag.rect(12, 9, 8, 14, S);
  mag.rect(13, 10, 4, 12, G);
  mag.rect(13, 8, 6, 2, R); // top bullet visible!
  mag.rect(14, 8, 2, 1, C);
  mag.rect(11, 22, 10, 2, C); // mag baseplate
  mag.rect(14, 13, 4, 2, C);
  mag.rect(14, 17, 4, 2, C);
  mag.addOutline(V);
  g.blit(mag);
  g.addOutline(V);
  ICONS.quick_hands = g;
}
// 10. Cargador Fresco: Cargador reluciente con balas carmesí + destellos de poder fresco
{
  const g = new PixelCanvas();
  // Radiant aura behind magazine
  g.disc(16, 15, 9.5, R);
  g.disc(16, 15, 7.2, C);
  const mag = new PixelCanvas();
  mag.poly([[11, 8], [21, 8], [20, 25], [10, 25]], S);
  mag.poly([[12, 9], [18, 9], [17, 24], [11, 24]], G);
  // Loaded gleaming top round
  mag.poly([[13, 5], [19, 5], [20, 8], [12, 8]], R);
  mag.rect(14, 5, 2, 2, C);
  // Shine stripes & baseplate
  mag.rect(13, 12, 4, 2, C);
  mag.rect(13, 16, 4, 2, C);
  mag.rect(13, 20, 4, 2, C);
  mag.rect(9, 25, 13, 3, C);
  mag.addOutline(V);
  g.blit(mag);
  // Crisp 4-point fresh sparkles top-left & top-right
  g.line(5, 8, 9, 8, C, 1); g.line(7, 6, 7, 10, C, 1);
  g.line(23, 7, 27, 7, C, 1); g.line(25, 5, 25, 9, C, 1);
  g.px(26, 18, R); g.px(5, 20, C);
  g.addOutline(V);
  ICONS.fresh_clip = g;
}
// 11. Cargador Expandido: Gran cargador curvo extendido con ventana lateral llena de 5 balas + signo "+"
{
  const g = new PixelCanvas();
  // Curved banana extended magazine body
  const mag = new PixelCanvas();
  for (let i = 0; i <= 22; i++) {
    const f = i / 22;
    const cx = 13.5 + Math.pow(f, 1.65) * 6.5;
    const cy = 5 + f * 22;
    mag.rect(cx - 5, cy, 10, 2, S);
    mag.rect(cx - 4, cy, 3, 2, G);
    // Side ammo window showing stacked golden-cream & crimson cartridges!
    if (i % 4 === 1 && i < 19) {
      mag.rect(cx - 2, cy, 5, 2, C);
      mag.rect(cx + 2, cy, 2, 2, R);
    }
  }
  // Top feed lips + bottom extended baseplate
  mag.rect(9, 3, 9, 2, C);
  mag.rect(15, 26, 12, 3, C);
  mag.addOutline(V);
  g.blit(mag);
  // Bold "+" expansion badge at top-right
  const plus = new PixelCanvas();
  plus.rect(25, 5, 2, 8, R);
  plus.rect(22, 8, 8, 2, R);
  plus.rect(25, 8, 2, 2, C);
  plus.addOutline(V);
  g.blit(plus);
  g.addOutline(V);
  ICONS.extended_mag = g;
}
// 12. Último Aliento: Última bala vertical incandescente en un estallido radial + 2 fragmentos laterales
{
  const g = new PixelCanvas();
  // Dramatic starburst aura behind the final lone bullet
  const rays = [
    [16, 2], [25, 6], [29, 16], [25, 26], [16, 29], [7, 26], [3, 16], [7, 6]
  ];
  for (const [rx, ry] of rays) {
    g.line(16, 16, rx, ry, R, 1.5);
  }
  g.disc(16, 16, 6.2, R);
  g.disc(16, 16, 3.8, C);
  // Heroic lone vertical final cartridge right in center!
  const b = new PixelCanvas();
  b.drawBullet(16, 18.5, -Math.PI / 2, 11, 3.5, 7, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b.addOutline(V);
  g.blit(b);
  // 2 sharp piercing fragments shooting left & right
  const fL = new PixelCanvas();
  fL.poly([[3, 10], [9, 11], [8, 14]], C); fL.px(5, 11, R); fL.addOutline(V);
  const fR = new PixelCanvas();
  fR.poly([[29, 10], [23, 11], [24, 14]], C); fR.px(27, 11, R); fR.addOutline(V);
  g.blit(fL); g.blit(fR);
  g.addOutline(V);
  ICONS.last_stand = g;
}

// ── RAMA 4: RAYO (4) ─────────────────────────────────────────────────────────
// 13. Rayo en Cadena: Dos enemigos conectados por un rayo afilado saltando entre ellos
{
  const g = new PixelCanvas();
  const n1 = new PixelCanvas();
  n1.disc(8, 8.5, 5.2, S); n1.disc(7.5, 8, 3.8, G); n1.rect(6, 7.5, 2, 2, R); n1.rect(9, 7.5, 2, 2, R);
  n1.addOutline(V);
  const n2 = new PixelCanvas();
  n2.disc(24, 23.5, 5.2, S); n2.disc(23.5, 23, 3.8, G); n2.rect(22, 22.5, 2, 2, R); n2.rect(25, 22.5, 2, 2, R);
  n2.addOutline(V);
  g.blit(n1); g.blit(n2);
  // Razor-sharp polygon lightning bolt jumping between the 2 targets!
  const bolt = new PixelCanvas();
  bolt.poly([[9, 9], [19, 8], [15, 14], [24, 15], [23, 23], [18, 17], [11, 16], [14, 11]], R);
  bolt.poly([[10, 10], [17.5, 9.2], [13.8, 14.5], [22.5, 16], [22, 21.5], [18.5, 16.5], [12.5, 15.2], [15, 10.8]], C);
  bolt.line(18, 8, 24, 5, C, 1);
  bolt.line(12, 16, 6, 20, C, 1);
  bolt.addOutline(V);
  g.blit(bolt);
  g.addOutline(V);
  ICONS.chain_lightning = g;
}
// 14. Energizado: Dos balas recargadas por un rayo eléctrico envolviéndolas
{
  const g = new PixelCanvas();
  // Two standing cartridges
  const b1 = new PixelCanvas();
  b1.drawBullet(11.5, 20, -Math.PI / 2, 11, 2.9, 5.5, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b1.addOutline(V);
  const b2 = new PixelCanvas();
  b2.drawBullet(20.5, 20, -Math.PI / 2, 11, 2.9, 5.5, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b2.addOutline(V);
  g.blit(b1); g.blit(b2);
  // High-voltage lightning bolt surging from top straight into the bullets!
  const bolt = new PixelCanvas();
  bolt.drawLightningBolt([[20, 3], [12, 10], [19, 12], [10, 21], [22, 19]], C, R, 2.0);
  bolt.addOutline(V);
  g.blit(bolt);
  g.px(5, 11, C); g.px(27, 13, C); g.px(6, 24, R);
  g.addOutline(V);
  ICONS.energized = g;
}
// 15. Tormenta Pasiva: Nube de tormenta oscura arriba descargando 2 relámpagos hacia abajo
{
  const g = new PixelCanvas();
  // Twin jagged bolts striking down from the storm cloud
  g.drawLightningBolt([[11, 14], [7, 20], [12, 21], [8, 29]], C, R, 2.0);
  g.drawLightningBolt([[21, 14], [18, 19], [23, 21], [19, 28]], C, R, 1.9);
  // Brooding dark slate & sage gothic storm cloud across top half
  const cloud = new PixelCanvas();
  cloud.disc(10, 11, 5.2, S);
  cloud.disc(16, 9, 6.2, S);
  cloud.disc(22, 11, 5.0, S);
  cloud.rect(7, 10, 18, 5, S);
  // Moonlight sage top rim highlights
  cloud.disc(10, 9.5, 3.6, G);
  cloud.disc(16, 7.8, 4.6, G);
  cloud.disc(22, 9.8, 3.4, G);
  cloud.line(13, 4.5, 19, 4.5, C, 1);
  cloud.addOutline(V);
  g.blit(cloud);
  g.addOutline(V);
  ICONS.passive_storm = g;
}
// 16. Maestría Eléctrica: Orbe de alto voltaje + anillo de onda eléctrica + 4 relámpagos radiales
{
  const g = new PixelCanvas();
  // Electric shockwave ring
  g.ring(16, 16, 11.5, G, 1.4);
  // 4 jagged bolts blasting diagonally outward
  g.drawLightningBolt([[16, 16], [10, 10], [11, 6], [4, 4]], C, R, 1.8);
  g.drawLightningBolt([[16, 16], [22, 10], [21, 6], [28, 4]], C, R, 1.8);
  g.drawLightningBolt([[16, 16], [10, 22], [11, 26], [4, 28]], C, R, 1.8);
  g.drawLightningBolt([[16, 16], [22, 22], [21, 26], [28, 28]], C, R, 1.8);
  // Blazing high-voltage core orb
  const orb = new PixelCanvas();
  orb.disc(16, 16, 6.2, R);
  orb.disc(16, 16, 4.2, C);
  orb.line(14, 13, 17, 16, R, 1.2);
  orb.line(17, 16, 15, 19, R, 1.2);
  orb.addOutline(V);
  g.blit(orb);
  g.addOutline(V);
  ICONS.electro_mastery = g;
}

// ── RAMA 5: FUEGO (4 — APPROVED PILOT) ───────────────────────────────────────
{
  const g = new PixelCanvas();
  g.poly([[19, 10], [8, 12], [12, 16], [3, 22], [11, 22], [7, 29], [16, 23], [19, 27], [22, 16]], R);
  g.poly([[18, 13], [11, 16], [13, 18], [7, 23], [14, 21], [13, 25], [19, 17]], C);
  g.px(6, 15, R); g.px(9, 9, C); g.px(4, 27, R); g.px(21, 25, R); g.px(14, 7, R);
  const b = new PixelCanvas();
  b.drawBullet(19.5, 12.5, -Math.PI * 0.25, 9.5, 3.3, 6.2, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R });
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.crimson_flame = g;
}
{
  const g = new PixelCanvas();
  const blastPoly = [], innerPoly = [];
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 2;
    blastPoly.push([16 + Math.cos(a1) * 14.2, 16 + Math.sin(a1) * 14.2]);
    blastPoly.push([16 + Math.cos(a2) * 7.6, 16 + Math.sin(a2) * 7.6]);
    innerPoly.push([16 + Math.cos(a1) * 10.2, 16 + Math.sin(a1) * 10.2]);
    innerPoly.push([16 + Math.cos(a2) * 5.2, 16 + Math.sin(a2) * 5.2]);
  }
  g.poly(blastPoly, R);
  g.poly(innerPoly, C);
  const sk = new PixelCanvas();
  sk.drawSkull(16, 16, 0.92, { eyeCol: R, craniumCol: S, shadeCol: V, jaw: true });
  sk.addOutline(V);
  g.blit(sk);
  g.rect(3, 8, 2, 2, R); g.rect(27, 9, 2, 2, C); g.rect(25, 27, 2, 2, R);
  g.addOutline(V);
  ICONS.combustion = g;
}
{
  const g = new PixelCanvas();
  g.poly([[16, 6], [5, 11], [11, 14], [3, 21], [10, 21], [4, 28], [13, 24], [12, 29], [20, 22], [26, 18]], R);
  g.poly([[17, 10], [9, 15], [13, 17], [7, 23], [14, 21], [14, 25], [20, 17]], C);
  g.disc(19.5, 12.5, 8.2, R);
  g.poly([[17, 5], [12, 3], [15, 8]], R);
  g.poly([[24, 15], [28, 19], [21, 19]], R);
  g.disc(20.8, 11.4, 5.2, C);
  g.disc(17.2, 14.5, 2.8, C);
  g.poly([[18, 10], [14, 13], [17, 13], [15, 17], [21, 14]], C);
  g.line(16, 15, 19, 14, R, 1.3);
  g.line(18, 17, 22, 15, R, 1.3);
  g.px(4, 16, C); g.px(8, 8, R); g.px(18, 27, R); g.px(25, 23, C);
  g.addOutline(V);
  ICONS.fireball = g;
}
{
  const g = new PixelCanvas();
  g.drawFlame(7, 28, 18, 8, -2.2, 0.2);
  g.drawFlame(25, 28, 18, 8, 2.2, 2.1);
  g.drawFlame(11, 29, 13, 7, -1.2, 1.0);
  g.drawFlame(21, 29, 13, 7, 1.2, 1.6);
  const heart = new PixelCanvas();
  heart.drawHeart(16, 18, 1.0, R, S, C);
  heart.addOutline(V);
  g.blit(heart);
  const cross = new PixelCanvas();
  cross.rect(15, 3, 2, 8, C);
  cross.rect(12, 6, 8, 2, C);
  cross.addOutline(V);
  g.blit(cross);
  g.addOutline(V);
  ICONS.soothing_heat = g;
}

// ── RAMA 6: ESCARCHA (4) ─────────────────────────────────────────────────────
// 17. Escarcha Nocturna: Copo de hielo gótico de 6 puntas súper nítido con centro cristalino
{
  const g = new PixelCanvas();
  g.drawSnowflake(16, 16, 13, G, C, C);
  g.px(16, 16, S);
  // Tiny ice glint dots in the outer niches
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2 - Math.PI / 2;
    g.px(16 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, C);
  }
  g.addOutline(V);
  ICONS.night_frost = g;
}
// 18. Mordida Glacial: Fauces curvas de colmillos de hielo mordiendo un corazón carmesí (-12% HP)
{
  const g = new PixelCanvas();
  // Crimson vitality core being crushed between the icy jaws
  const core = new PixelCanvas();
  core.drawHeart(16, 16.5, 0.56, R, S, C);
  core.addOutline(V);
  g.blit(core);
  // Curved upper icy beast jaw with 4 sharp staggered fangs biting DOWN!
  const topJaw = new PixelCanvas();
  topJaw.poly([[3, 10], [7, 4], [25, 4], [29, 10], [25, 11], [22, 8], [10, 8], [7, 11]], G);
  topJaw.poly([[7, 5], [25, 5], [27, 9], [23, 7], [9, 7], [5, 9]], C);
  // Outer long ice canines + inner sharp teeth
  topJaw.poly([[5, 9], [10.5, 8], [7.5, 17.5]], C);
  topJaw.poly([[21.5, 8], [27, 9], [24.5, 17.5]], C);
  topJaw.poly([[11, 8], [15, 8], [13, 13.5]], G);
  topJaw.poly([[17, 8], [21, 8], [19, 13.5]], G);
  topJaw.addOutline(V);
  // Curved lower icy jaw with 4 sharp fangs snapping UP!
  const botJaw = new PixelCanvas();
  botJaw.poly([[3, 22], [7, 28], [25, 28], [29, 22], [25, 21], [22, 24], [10, 24], [7, 21]], G);
  botJaw.poly([[7, 27], [25, 27], [27, 23], [23, 25], [9, 25], [5, 23]], S);
  botJaw.poly([[5, 23], [10.5, 24], [7.5, 15.5]], C);
  botJaw.poly([[21.5, 24], [27, 23], [24.5, 15.5]], C);
  botJaw.poly([[11, 24], [15, 24], [13, 19.5]], G);
  botJaw.poly([[17, 24], [21, 24], [19, 19.5]], G);
  botJaw.addOutline(V);
  g.blit(topJaw);
  g.blit(botJaw);
  g.addOutline(V);
  ICONS.frostbite = g;
}
// 19. Astillas de Hielo: 4 filos cristalinos de hielo disparados en cruz (+ cardinal)
{
  const g = new PixelCanvas();
  // Central icy burst core
  g.disc(16, 16, 4.2, G);
  g.disc(16, 16, 2.3, C);
  // 4 razor faceted icicle daggers pointing N, E, S, W
  const dirs = [
    [0, -1], [1, 0], [0, 1], [-1, 0]
  ];
  for (const [dx, dy] of dirs) {
    const sh = new PixelCanvas();
    const nx = -dy, ny = dx;
    const bx = 16 + dx * 5, by = 16 + dy * 5;
    const tipX = 16 + dx * 14.2, tipY = 16 + dy * 14.2;
    sh.poly([
      [tipX, tipY],
      [bx + dx * 3 + nx * 3.2, by + dy * 3 + ny * 3.2],
      [bx, by],
      [bx + dx * 3 - nx * 3.2, by + dy * 3 - ny * 3.2]
    ], G);
    // Bright lit half of each crystal shard
    sh.poly([
      [tipX, tipY],
      [bx + dx * 3 + nx * 3.0, by + dy * 3 + ny * 3.0],
      [bx, by]
    ], C);
    sh.addOutline(V);
    g.blit(sh);
  }
  g.px(7, 7, C); g.px(25, 7, C); g.px(7, 25, C); g.px(25, 25, C);
  g.addOutline(V);
  ICONS.ice_shards = g;
}
// 20. Estallido Helado: Bloque/cráneo congelado estallando en pedazos de hielo radiales
{
  const g = new PixelCanvas();
  // Frost nova explosion spikes (sage & cream)
  const nova = [];
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 2;
    nova.push([16 + Math.cos(a1) * 14.2, 16 + Math.sin(a1) * 14.2]);
    nova.push([16 + Math.cos(a2) * 7.2, 16 + Math.sin(a2) * 7.2]);
  }
  g.poly(nova, G);
  const innerNova = [];
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const a2 = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 2;
    innerNova.push([16 + Math.cos(a1) * 10.2, 16 + Math.sin(a1) * 10.2]);
    innerNova.push([16 + Math.cos(a2) * 5.2, 16 + Math.sin(a2) * 5.2]);
  }
  g.poly(innerNova, C);
  // Frozen cracking skull inside the ice shatter
  const sk = new PixelCanvas();
  sk.drawSkull(16, 16, 0.9, { eyeCol: C, craniumCol: S, shadeCol: V, jaw: true });
  sk.line(15, 11, 17, 19, C, 1); // frost fracture line
  sk.addOutline(V);
  g.blit(sk);
  // Floating shattered crystal diamonds around edges
  g.rect(3, 8, 2, 2, C); g.rect(27, 9, 2, 2, C); g.rect(26, 26, 2, 2, G);
  g.addOutline(V);
  ICONS.glacial_shatter = g;
}

// ── RAMA 7: INVOCACIONES (4) ─────────────────────────────────────────────────
// 21. Espíritu Nocturno: Espíritu flotante disparando un orbe mágico hacia la derecha
{
  const g = new PixelCanvas();
  const gh = new PixelCanvas();
  gh.drawGhost(11.5, 16, 1.1, C, G, R);
  gh.addOutline(V);
  g.blit(gh);
  // Spectral projectile orb fired by the ghost toward top-right!
  g.line(18, 15, 24, 12, G, 2.2);
  g.line(19, 14.5, 24, 12, C, 1);
  const orb = new PixelCanvas();
  orb.disc(26, 11, 3.3, G);
  orb.disc(26, 11, 1.8, C);
  orb.px(26, 11, R);
  orb.addOutline(V);
  g.blit(orb);
  g.px(23, 7, C); g.px(27, 17, G);
  g.addOutline(V);
  ICONS.ghost_summon = g;
}
// 22. Guadañas Orbitales: Dos cuchillas en media luna girando en órbita punteada
{
  const g = new PixelCanvas();
  // Dotted circular orbit ring
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.px(16 + Math.cos(a) * 10.5, 16 + Math.sin(a) * 10.5, G);
  }
  // Center anchor dot
  g.disc(16, 16, 2.2, R);
  g.px(16, 16, C);
  // Twin curved crescent scythe blades orbiting opposite each other!
  const drawOrbitScythe = (startA) => {
    const sc = new PixelCanvas();
    for (let i = 0; i <= 28; i++) {
      const f = i / 28;
      const a = startA + f * Math.PI * 0.72;
      const rOut = 13.8;
      const rIn = 8.4 + Math.pow(f, 1.35) * 5.2;
      for (let r = rIn; r <= rOut; r += 0.4) {
        const col = r > rOut - 1.5 ? C : r > rIn + 1.4 ? G : S;
        sc.px(16 + Math.cos(a) * r, 16 + Math.sin(a) * r, col);
      }
    }
    // Crimson hilt clasp at base of each blade
    sc.disc(16 + Math.cos(startA) * 10.5, 16 + Math.sin(startA) * 10.5, 2.1, R);
    sc.addOutline(V);
    g.blit(sc);
  };
  drawOrbitScythe(-Math.PI * 0.85);
  drawOrbitScythe(Math.PI * 0.15);
  g.addOutline(V);
  ICONS.orbital_scythes = g;
}
// 23. Lente Mágico: Prisma de cristal que recibe una bala chica izquierda y saca una ENORME carmesí derecha!
{
  const g = new PixelCanvas();
  // Small bullet entering from the left
  g.line(2, 16, 10, 16, C, 1.8);
  g.disc(9, 16, 2.0, C);
  // Huge amplified blazing crimson-cream bullet blasting out to the right!
  g.line(18, 16, 27, 16, R, 5.2);
  g.line(18, 16, 26, 16, C, 2.6);
  const big = new PixelCanvas();
  big.poly([[30.5, 16], [24, 11.5], [21, 11.5], [21, 20.5], [24, 20.5]], R);
  big.poly([[29, 16], [24, 13.2], [22, 13.2], [22, 18.8], [24, 18.8]], C);
  big.addOutline(V);
  g.blit(big);
  // Ornate gothic crystal lens diamond standing vertically at center-left
  const lens = new PixelCanvas();
  lens.poly([[14, 4], [20, 16], [14, 28], [8, 16]], C);
  lens.poly([[14, 7], [18, 16], [14, 25], [10, 16]], G);
  lens.poly([[14, 9], [16.5, 16], [14, 23], [11.5, 16]], C);
  lens.disc(14, 16, 2.2, R);
  lens.addOutline(V);
  g.blit(lens);
  g.addOutline(V);
  ICONS.magic_lens = g;
}
// 24. Vínculo Espectral: Espíritu unido por vínculo arcano carmesí a fuego/rayo/escarcha
{
  const g = new PixelCanvas();
  // Glowing crimson spirit-bond tether connecting Ghost (left) to Elemental Sigil (right)
  g.line(11, 16, 22, 16, R, 3.0);
  g.line(11, 16, 22, 16, C, 1.2);
  // Ghost companion on left
  const gh = new PixelCanvas();
  gh.drawGhost(10, 16, 0.95, C, G, R);
  gh.addOutline(V);
  g.blit(gh);
  // Floating elemental triad on right: Crimson flame (top), Cream bolt (mid), Sage ice crystal (bottom)
  const fl = new PixelCanvas();
  fl.drawFlame(24, 12, 8, 6, 1.2, 0.5);
  fl.addOutline(V);
  g.blit(fl);
  const ic = new PixelCanvas();
  ic.drawSnowflake(24, 23, 5.2, G, C, C);
  ic.addOutline(V);
  g.blit(ic);
  // Sparkle node in the middle of the bond
  g.drawStarBurst(17, 16, 3.2);
  g.addOutline(V);
  ICONS.spectral_bond = g;
}

// ── RAMA 8: SUPERVIVENCIA (4) ────────────────────────────────────────────────
// 25. Pasos de Sombra: Bota alada con líneas de velocidad
{
  const g = new PixelCanvas();
  // Speed lines sweeping behind the boot
  g.line(2, 11, 8, 11, G, 1.2);
  g.line(2, 16, 7, 16, C, 1.2);
  g.line(3, 21, 9, 21, G, 1.2);
  const boot = new PixelCanvas();
  boot.drawBoot(13, 17, 1.15, true);
  boot.addOutline(V);
  g.blit(boot);
  g.addOutline(V);
  ICONS.swift_steps = g;
}
// 26. Escudo Sagrado: Escudo heráldico brillante con cruz sagrada y destello protector
{
  const g = new PixelCanvas();
  // Subtle protective halo sparkle points at corners
  g.line(4, 7, 7, 7, C, 1); g.line(5.5, 5.5, 5.5, 8.5, C, 1);
  g.line(25, 22, 28, 22, C, 1); g.line(26.5, 20.5, 26.5, 23.5, C, 1);
  const sh = new PixelCanvas();
  sh.drawShield(16, 16, 1.1, C, S, C, R);
  sh.addOutline(V);
  g.blit(sh);
  g.addOutline(V);
  ICONS.holy_shield = g;
}
// 27. Corazón Oscuro (+2 HP máx.): Doble corazón gótico (grande carmesí/oscuro + corazón extra + "+")
{
  const g = new PixelCanvas();
  // Rear dark-crimson expanded heart
  const h1 = new PixelCanvas();
  h1.drawHeart(13, 15.5, 0.98, R, S, C);
  h1.addOutline(V);
  g.blit(h1);
  // Foreground glowing second heart overlapping bottom-right!
  const h2 = new PixelCanvas();
  h2.drawHeart(20, 19.5, 0.78, R, S, C);
  h2.addOutline(V);
  g.blit(h2);
  // Crisp "+" vitality cross at top-right
  const pl = new PixelCanvas();
  pl.rect(24, 5, 2, 7, C);
  pl.rect(21.5, 7.5, 7, 2, C);
  pl.addOutline(V);
  g.blit(pl);
  g.addOutline(V);
  ICONS.dark_heart = g;
}
// 28. Carrera sin Freno: Bota alada corriendo + revólver disparando hacia adelante sin frenar!
{
  const g = new PixelCanvas();
  // Running boot at bottom-left
  const boot = new PixelCanvas();
  boot.drawBoot(8, 21.5, 0.85, true);
  boot.addOutline(V);
  g.blit(boot);
  // Crisp pistol shooting forward at top-right with muzzle blast!
  const gun = new PixelCanvas();
  gun.rect(11, 7, 12, 4, C); // barrel
  gun.rect(11, 9, 12, 2, G);
  gun.rect(12, 11, 4, 4, S); // grip
  gun.rect(15, 8, 3, 2, R); // glowing cylinder
  gun.addOutline(V);
  g.blit(gun);
  // Blazing muzzle flash ahead of pistol
  g.poly([[24, 9], [30, 5], [27, 9], [31, 9], [27, 10], [30, 13], [24, 10]], R);
  g.poly([[24, 9], [28, 7], [28, 11]], C);
  g.addOutline(V);
  ICONS.run_and_gun = g;
}

// ── RAMA 9: PACTO DE CRISTAL (4) ─────────────────────────────────────────────
// 29. Filo de Cristal (+42% daño / -1 HP): Daga afilada de cristal carmesí/crema con grieta
{
  const g = new PixelCanvas();
  const dg = new PixelCanvas();
  // Faceted crystal sword/dagger angled up-right (-45°)
  const ang = -Math.PI * 0.25;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const nx = -sin, ny = cos;
  // Blade (bright cream upper facet, vivid crimson lower cutting edge)
  dg.poly([
    [16 + cos * 14, 16 + sin * 14],
    [16 - cos * 4 + nx * 4.2, 16 - sin * 4 + ny * 4.2],
    [16 - cos * 6, 16 - sin * 6],
    [16 - cos * 4 - nx * 4.2, 16 - sin * 4 - ny * 4.2]
  ], R);
  dg.poly([
    [16 + cos * 14, 16 + sin * 14],
    [16 - cos * 4 - nx * 4.0, 16 - sin * 4 - ny * 4.0],
    [16 - cos * 6, 16 - sin * 6]
  ], C);
  // Crisp glass fracture crack across the crystal blade
  dg.line(16, 13, 19, 17, V, 1);
  // Gothic crossguard & hilt at bottom-left
  dg.line(16 - cos * 5.5 - nx * 5.5, 16 - sin * 5.5 - ny * 5.5, 16 - cos * 5.5 + nx * 5.5, 16 - sin * 5.5 + ny * 5.5, G, 2.4);
  dg.line(16 - cos * 6, 16 - sin * 6, 16 - cos * 12, 16 - sin * 12, S, 2.8);
  dg.disc(16 - cos * 12.5, 16 - sin * 12.5, 2.1, R);
  dg.addOutline(V);
  g.blit(dg);
  // Floating glass shard glint
  g.px(8, 9, C); g.px(24, 21, R);
  g.addOutline(V);
  ICONS.crystal_edge = g;
}
// 30. Cañón Pesado (+60% daño, +45% tamaño bala): Cañón de asedio disparando bala gigante ardiente
{
  const g = new PixelCanvas();
  const cn = new PixelCanvas();
  cn.drawCannon(10.5, 21, -0.62);
  cn.addOutline(V);
  g.blit(cn);
  // Muzzle blast + giant glowing heavy cannonball!
  g.disc(17.5, 15.5, 3.8, R);
  g.disc(17.5, 15.5, 2.0, C);
  const ball = new PixelCanvas();
  ball.disc(23.5, 9.5, 5.5, S);
  ball.disc(23.0, 9.0, 4.4, R);
  ball.disc(21.8, 7.8, 2.2, C);
  ball.addOutline(V);
  g.blit(ball);
  g.px(28, 15, C); g.px(16, 6, R);
  g.addOutline(V);
  ICONS.heavy_cannon = g;
}
// 31. Sangre Fría (+32% daño y +18% vel. a vida llena): Gota de sangre carmesí con filo helado cristalino
{
  const g = new PixelCanvas();
  // Clean ice sparkles flanking well outside the blood drop
  g.line(4, 11, 8, 11, C, 1); g.line(6, 9, 6, 13, C, 1);
  g.line(25, 11, 29, 11, G, 1); g.line(27, 9, 27, 13, G, 1);
  const drop = new PixelCanvas();
  drop.disc(16, 19.5, 8.2, R);
  drop.poly([[8.1, 17.5], [16, 3.5], [23.9, 17.5]], R);
  drop.poly([[18, 12], [23.5, 18.5], [19.5, 26.5], [17, 25]], S);
  drop.poly([[11, 17], [15, 7], [14, 17], [12.5, 22]], G);
  drop.line(11.5, 18, 14.5, 10, C, 1.5);
  drop.disc(12.2, 20.5, 1.6, C);
  drop.addOutline(V);
  g.blit(drop);
  g.addOutline(V);
  ICONS.cold_blood = g;
}
// 32. Corazón de Vidrio (×1.45 daño total / 1 HP máx.): Corazón de cristal facetado con grietas y núcleo brillante
{
  const g = new PixelCanvas();
  // Radiant power shards hovering around the fragile glass heart
  g.px(4, 11, C); g.px(28, 12, R); g.px(6, 24, R); g.px(26, 23, C);
  const gh = new PixelCanvas();
  // Sharp angular geometric diamond-heart silhouette!
  gh.poly([
    [16, 10], [22, 5], [27, 11], [25, 19],
    [16, 28], [7, 19], [5, 11], [10, 5]
  ], C);
  // Right half faceted sage-slate crystal planes
  gh.poly([[16, 10], [22, 5], [27, 11], [25, 19], [16, 28]], G);
  gh.poly([[22, 5], [27, 11], [20, 14]], C);
  gh.poly([[25, 19], [16, 28], [18, 18]], S);
  // Blazing crimson glass-cannon core pulsing inside!
  gh.poly([[16, 11.5], [21, 15.5], [16, 23], [11, 15.5]], R);
  gh.disc(16, 16, 2.2, C);
  // Dramatic jagged dark fracture crack splitting the crystal heart!
  gh.line(16, 9, 14, 14, V, 1.2);
  gh.line(14, 14, 18, 18, V, 1.2);
  gh.line(18, 18, 15, 25, V, 1.2);
  gh.line(14, 14, 9, 13, V, 1);
  gh.addOutline(V);
  g.blit(gh);
  g.addOutline(V);
  ICONS.glass_heart = g;
}

// ── RAMA 10: SOBREMARCHA (4) ─────────────────────────────────────────────────
// 33. Gatillo Frenético (+42% cadencia): Guardamonte y gatillo apretado con arcos de vibración rápida y chispas
{
  const g = new PixelCanvas();
  // Rapid fire crimson click-sparks snapping to the right of the trigger
  g.line(19, 11, 25, 7, R, 1.6);
  g.line(21, 16, 28, 16, C, 1.8);
  g.line(19, 21, 25, 25, R, 1.6);
  // Receiver frame & curved trigger guard
  const gun = new PixelCanvas();
  gun.rect(4, 6, 21, 5, S);
  gun.rect(5, 6, 19, 2, C);
  gun.rect(4, 11, 5, 15, S);
  gun.rect(5, 12, 2, 13, G);
  // Rounded trigger guard loop
  gun.line(9, 22, 18, 22, G, 2.4);
  gun.line(18, 22, 21, 11, G, 2.4);
  // Curved glowing crimson/cream trigger pulled sharply back!
  gun.line(14, 11, 12, 16, C, 2.6);
  gun.line(12, 16, 15, 20, R, 2.4);
  gun.addOutline(V);
  g.blit(gun);
  g.addOutline(V);
  ICONS.frenzy_trigger = g;
}
// 34. Rebote Caótico (+2 rebotes extra): Trayectoria loca de triple rebote con 3 estrellas carmesí
{
  const g = new PixelCanvas();
  const pts = [[5, 6], [25, 7], [7, 17], [26, 25], [6, 26]];
  for (let i = 0; i < pts.length - 1; i++) {
    g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], R, 2.2);
    g.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], C, 1.1);
  }
  g.drawStarBurst(25, 7, 4.0);
  g.drawStarBurst(7, 17, 4.0);
  g.drawStarBurst(26, 25, 4.2);
  // Speeding ricochet bullet at final segment
  const b = new PixelCanvas();
  b.disc(7, 26, 2.8, C);
  b.px(6, 26, R);
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.chaos_ricochet = g;
}
// 35. Salva Corta (+1 proy., -20% rec. / -45% carg.): Cañón recortado compacto disparando 3 perdigones juntos
{
  const g = new PixelCanvas();
  // Compact sawed-off double-barrel / mini-receiver on left
  const gun = new PixelCanvas();
  gun.rect(4, 11, 12, 4, C);
  gun.rect(4, 15, 12, 4, G);
  gun.rect(3, 18, 5, 6, S); // stubby grip
  gun.rect(14, 10, 2, 10, R); // glowing muzzle band
  gun.addOutline(V);
  g.blit(gun);
  // 3 tight fiery rapid pellets bursting right out!
  g.disc(18, 15, 3.2, R);
  g.disc(18, 15, 1.6, C);
  for (const [px0, py0] of [[25, 8], [27, 15], [25, 22]]) {
    g.line(19, 15, px0 - 2, py0, R, 1.3);
    const p = new PixelCanvas();
    p.disc(px0, py0, 2.4, C);
    p.px(px0 + 1, py0, R);
    p.addOutline(V);
    g.blit(p);
  }
  g.addOutline(V);
  ICONS.short_salvo = g;
}
// 36. Lluvia Imparable (+32% cad., +1 proy., sin freno): Torrente de 6 balas cayendo en diagonal + doble chevrón turbo
{
  const g = new PixelCanvas();
  // Turbo overdrive double-chevron at bottom-left
  g.line(4, 21, 9, 25, G, 2.4); g.line(9, 25, 4, 29, G, 2.4);
  g.line(10, 21, 15, 25, C, 2.4); g.line(15, 25, 10, 29, C, 2.4);
  // Torrential storm of 6 blazing diagonal bullets!
  const bullets = [
    [8, 7], [17, 5], [26, 7],
    [13, 14], [22, 14], [26, 22]
  ];
  for (const [bx, by] of bullets) {
    g.line(bx - 5, by - 5, bx - 1, by - 1, R, 1.6);
    g.line(bx - 4, by - 4, bx - 1, by - 1, C, 0.9);
  }
  for (const [bx, by] of bullets) {
    const b = new PixelCanvas();
    b.drawBullet(bx, by, Math.PI * 0.25, 4.2, 1.8, 3.2, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false });
    b.addOutline(V);
    g.blit(b);
  }
  g.addOutline(V);
  ICONS.relentless_hail = g;
}

// ── 12 SINERGIAS / COMBINACIONES (4 APPROVED + 8 NEW VISUAL FUSIONS) ─────────
// S1. Sobrecarga (APPROVED PILOT)
{
  const g = new PixelCanvas();
  g.disc(13.5, 15, 9.0, R);
  g.disc(18.5, 17, 9.0, R);
  g.drawFlame(6, 17, 8, 5, -1.8, 0.4);
  g.drawFlame(26, 22, 8, 5, 1.8, 1.2);
  g.disc(13, 14.5, 4.8, C);
  g.disc(19, 17.5, 4.4, C);
  const bolt = new PixelCanvas();
  bolt.line(23, 3, 13.5, 14, C, 2.4);
  bolt.line(13.5, 14, 20.5, 16, C, 2.4);
  bolt.line(20.5, 16, 9, 29, C, 2.4);
  bolt.line(13.5, 14, 7.5, 11, C, 1.1);
  bolt.line(20.5, 16, 26.5, 13, C, 1.1);
  bolt.addOutline(V);
  g.blit(bolt);
  g.px(26, 6, C); g.px(6, 25, C);
  g.addOutline(V);
  ICONS.overload = g;
}
// S2. Fuego Helado (APPROVED PILOT)
{
  const g = new PixelCanvas();
  const fire = new PixelCanvas();
  fire.drawFlame(10, 28, 23, 12, -2.5, 0.4);
  fire.drawFlame(6, 25, 14, 7, -2.0, 1.4);
  for (let y = 0; y < 32; y++) for (let x = 16; x < 32; x++) fire.px(x, y, 0);
  fire.addOutline(V);
  const ice = new PixelCanvas();
  const cx = 16, cy = 16;
  ice.line(cx + 1, 4, cx + 1, 28, G, 2.5);
  ice.line(cx + 1, 5, cx + 1, 27, C, 1);
  for (const a of [-Math.PI / 3, 0, Math.PI / 3]) {
    const ex = cx + 1 + Math.cos(a) * 12, ey = cy + Math.sin(a) * 12;
    ice.line(cx + 1, cy, ex, ey, G, 2.6);
    ice.line(cx + 1, cy, ex, ey, C, 1.1);
    const mx = cx + 1 + Math.cos(a) * 7.2, my = cy + Math.sin(a) * 7.2;
    ice.line(mx, my, mx + Math.cos(a - 0.85) * 4.5, my + Math.sin(a - 0.85) * 4.5, C, 1.3);
    ice.line(mx, my, mx + Math.cos(a + 0.85) * 4.5, my + Math.sin(a + 0.85) * 4.5, C, 1.3);
  }
  ice.poly([[16, 10], [22, 16], [16, 22]], G);
  ice.poly([[17, 12], [20, 16], [17, 20]], C);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) ice.px(x, y, 0);
  ice.addOutline(V);
  g.blit(fire);
  g.blit(ice);
  g.disc(16, 16, 2.2, C);
  g.px(16, 16, R);
  g.addOutline(V);
  ICONS.frost_fire = g;
}
// S3. Lluvia de Astillas (APPROVED PILOT)
{
  const g = new PixelCanvas();
  const p0 = [4, 7], p1 = [24, 7], p2 = [8, 22], p3 = [27, 24];
  g.line(p0[0], p0[1], p1[0], p1[1], R, 2.0);
  g.line(p1[0], p1[1], p2[0], p2[1], R, 2.0);
  g.line(p2[0], p2[1], p3[0], p3[1], R, 2.4);
  g.line(p0[0], p0[1], p1[0], p1[1], C, 1);
  g.line(p1[0], p1[1], p2[0], p2[1], C, 1);
  g.line(p2[0], p2[1], p3[0], p3[1], C, 1.1);
  g.drawStarBurst(p1[0], p1[1], 4);
  g.drawStarBurst(p2[0], p2[1], 4);
  for (const [cx, cy, ang] of [[13, 7, 0], [16, 14.5, 2.38], [25, 23.8, 0.12]]) {
    const s = new PixelCanvas();
    const c = Math.cos(ang), sn = Math.sin(ang);
    const nx = -sn, ny = c;
    s.poly([
      [cx + c * 4.5, cy + sn * 4.5],
      [cx + nx * 2.1, cy + ny * 2.1],
      [cx - c * 2.5, cy - sn * 2.5],
      [cx - nx * 2.1, cy - ny * 2.1]
    ], C);
    s.px(cx + c * 2, cy + sn * 2, R);
    s.addOutline(V);
    g.blit(s);
  }
  g.px(6, 14, G); g.px(25, 14, G);
  g.addOutline(V);
  ICONS.splinter_rain = g;
}
// S4. Cañón Perforante (APPROVED PILOT)
{
  const g = new PixelCanvas();
  g.drawCannon(10, 21, -0.68);
  g.disc(16, 16, 4.2, R);
  g.disc(16.5, 15.5, 2.3, C);
  g.line(16, 16, 28.5, 5.5, R, 3.6);
  g.line(16, 16, 27.5, 6.2, C, 1.7);
  g.poly([[30, 4], [22, 6], [24.5, 8.5], [26.5, 11]], C);
  g.px(28, 6, R); g.px(27, 7, R);
  g.line(20, 8, 25, 14, C, 1);
  g.px(27, 14, R); g.px(17, 7, R);
  g.addOutline(V);
  ICONS.piercing_cannon = g;
}
// S5. Mini-Cargador (Cargador Fresco + Fuego en Abanico): Mini-cargador recortado disparando 3 balas en abanico!
{
  const g = new PixelCanvas();
  // Short stubby glowing mini-magazine on left
  const mag = new PixelCanvas();
  mag.rect(4, 11, 9, 10, S);
  mag.rect(5, 12, 5, 8, G);
  mag.rect(6, 14, 3, 2, R);
  mag.rect(6, 17, 3, 2, C);
  mag.rect(3, 21, 11, 2, C);
  mag.addOutline(V);
  g.blit(mag);
  // 3 blazing fan-spread bullets exploding out right side!
  for (const a of [-0.52, 0, 0.52]) {
    g.line(14, 16, 14 + Math.cos(a) * 10, 16 + Math.sin(a) * 10, R, 1.6);
    const b = new PixelCanvas();
    b.drawBullet(14 + Math.cos(a) * 11.5, 16 + Math.sin(a) * 11.5, a, 5.2, 2.1, 3.6, {
      bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false
    });
    b.addOutline(V);
    g.blit(b);
  }
  g.addOutline(V);
  ICONS.mini_clip = g;
}
// S6. Tormenta de Recarga (Manos Rápidas + Energizado): Flechas de recarga rodeando un relámpago afilado
{
  const g = new PixelCanvas();
  g.drawReloadArrows(16, 16, 11.5, G, C);
  const bolt = new PixelCanvas();
  bolt.poly([[20, 2], [9, 16], [16, 16], [11, 30], [23, 14], [16, 14]], R);
  bolt.poly([[19, 4], [11, 15], [17, 15], [13, 27], [21, 15], [15, 15]], C);
  bolt.addOutline(V);
  g.blit(bolt);
  g.px(6, 9, R); g.px(26, 23, R);
  g.addOutline(V);
  ICONS.reload_storm = g;
}
// S7. Paso Glacial (Astillas de Hielo + Pasos de Sombra): Bota avanzando sobre estela de picos de escarcha
{
  const g = new PixelCanvas();
  // Jagged crystalline sage/cream frost spikes erupting behind & beneath the stepping boot!
  const spikes = new PixelCanvas();
  spikes.poly([[2, 27], [6, 17], [10, 27]], G);
  spikes.poly([[4, 27], [6, 19], [7.5, 27]], C);
  spikes.poly([[8, 28], [13, 19], [17, 28]], G);
  spikes.poly([[11, 28], [13, 21], [14.5, 28]], C);
  spikes.poly([[16, 28], [21, 22], [25, 28]], G);
  spikes.poly([[19, 28], [21, 24], [22.5, 28]], C);
  spikes.addOutline(V);
  g.blit(spikes);
  // Stepping hunter's boot lifted forward cleanly above the ice trail
  const boot = new PixelCanvas();
  boot.drawBoot(13, 13, 0.96, true);
  boot.addOutline(V);
  g.blit(boot);
  g.px(4, 13, C); g.px(27, 22, C);
  g.addOutline(V);
  ICONS.glacial_stride = g;
}
// S8. Fortaleza Espectral (Escudo Sagrado + Guadañas Orbitales): Dos guadañas cruzadas en X detrás del Escudo Sagrado!
{
  const g = new PixelCanvas();
  // Crossed dark-sage scythe shafts forming a heroic X behind the shield
  g.line(5, 27, 25, 7, S, 2.4);
  g.line(5, 26, 24, 7, G, 1.0);
  g.line(27, 27, 7, 7, S, 2.4);
  g.line(27, 26, 8, 7, G, 1.0);
  // Twin unmistakable Grim Reaper crescent scythe blades jutting out left & right at the top!
  const bL = new PixelCanvas();
  bL.poly([[25, 7], [18, 2], [8, 3], [2, 9], [7, 7], [16, 6], [22, 9]], C);
  bL.poly([[24, 7], [17, 3], [9, 4], [5, 7], [16, 5]], G);
  bL.line(3, 9, 8, 5, R, 1.2);
  bL.addOutline(V);
  const bR = new PixelCanvas();
  bR.poly([[7, 7], [14, 2], [24, 3], [30, 9], [25, 7], [16, 6], [10, 9]], C);
  bR.poly([[8, 7], [15, 3], [23, 4], [27, 7], [16, 5]], G);
  bR.line(29, 9, 24, 5, R, 1.2);
  bR.addOutline(V);
  g.blit(bL);
  g.blit(bR);
  // Sacred heraldic shield centered proudly in front of the crossed scythes
  const sh = new PixelCanvas();
  sh.drawShield(16, 17.5, 0.86, C, S, C, R);
  sh.addOutline(V);
  g.blit(sh);
  g.addOutline(V);
  ICONS.spectral_fortress = g;
}
// S9. Prisma Perforante (Lente Mágico + Perforación Letal): Lente de cristal disparando rayo lanza súper-perforante
{
  const g = new PixelCanvas();
  // Thin normal round entering left
  g.line(2, 16, 10, 16, C, 1.8);
  // Massive crimson-white super-piercing lance beam shooting through & out right!
  g.line(15, 16, 29, 16, R, 5.0);
  g.line(15, 16, 28, 16, C, 2.2);
  g.poly([[30.5, 16], [24, 11], [24, 21]], C);
  g.px(28, 16, R);
  // Crystal prism lens at center-left
  const lens = new PixelCanvas();
  lens.poly([[12, 4], [18, 16], [12, 28], [6, 16]], C);
  lens.poly([[12, 7], [16, 16], [12, 25], [8, 16]], G);
  lens.poly([[12, 10], [14.5, 16], [12, 22], [9.5, 16]], C);
  lens.disc(12, 16, 2.2, R);
  lens.addOutline(V);
  g.blit(lens);
  g.px(21, 9, C); g.px(21, 23, C);
  g.addOutline(V);
  ICONS.piercing_prism = g;
}
// S10. Pinball Letal (Rebote Caótico + Rebote Arcano): Bala acelerando en rebotes crecientes dentro de 2 paredes inclinadas + estallido central!
{
  const g = new PixelCanvas();
  // Top-left & bottom-right angled metallic pinball bumper rails!
  const rail1 = new PixelCanvas();
  rail1.poly([[3, 12], [13, 3], [16, 6], [6, 15]], S);
  rail1.line(6, 14, 15, 5, C, 1.5);
  rail1.line(4, 12, 13, 3, G, 1.2);
  rail1.addOutline(V);
  const rail2 = new PixelCanvas();
  rail2.poly([[16, 26], [26, 17], [29, 20], [19, 29]], S);
  rail2.line(17, 26, 26, 17, C, 1.5);
  rail2.line(19, 29, 28, 20, G, 1.2);
  rail2.addOutline(V);
  g.blit(rail1);
  g.blit(rail2);
  // Ricochet beam growing thicker/brighter (+15% dmg per bounce!)
  g.line(4, 24, 11, 11, G, 1.8);
  g.line(11, 11, 21, 21, R, 2.6);
  g.line(11, 11, 21, 21, C, 1.1);
  g.line(21, 21, 26, 6, R, 3.6);
  g.line(21, 21, 26, 6, C, 1.8);
  // Bright impact starbursts on BOTH angled bumper rails
  g.drawStarBurst(11, 11, 3.6);
  g.drawStarBurst(21, 21, 4.2);
  // Giant supercharged speeding bullet flying out top-right!
  const b = new PixelCanvas();
  b.drawBullet(26, 7.5, -1.25, 5.2, 2.5, 4.0, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false });
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.lethal_pinball = g;
}
// S11. Escudo de Vidrio (Filo de Cristal + Escudo Sagrado): Escudo de cristal facetado carmesí rodeado de esquirlas
{
  const g = new PixelCanvas();
  // Floating orbiting crystal shards around the glass aegis
  g.poly([[3, 12], [6, 9], [6, 15]], C);
  g.poly([[29, 12], [26, 9], [26, 15]], R);
  g.poly([[5, 24], [8, 22], [7, 27]], R);
  g.poly([[27, 24], [24, 22], [25, 27]], C);
  // Faceted translucent glass-crystal heater shield
  const sh = new PixelCanvas();
  sh.poly([[7, 5], [25, 5], [25, 17], [16, 28], [7, 17]], C);
  sh.poly([[9, 7], [23, 7], [23, 16.5], [16, 25.5], [9, 16.5]], G);
  // Sharp diagonal crystal refraction planes + crimson edge power
  sh.poly([[9, 7], [18, 7], [9, 16.5]], C);
  sh.poly([[16, 10], [22, 16], [16, 24], [10, 16]], R);
  sh.poly([[16, 12], [19, 16], [16, 20], [13, 16]], C);
  // Crisp glass crack line
  sh.line(11, 9, 16, 15, V, 1);
  sh.line(16, 15, 21, 13, V, 1);
  sh.addOutline(V);
  g.blit(sh);
  g.addOutline(V);
  ICONS.glass_aegis = g;
}
// S12. Tambor Relámpago (Salva Corta + Manos Rápidas): Tambor rotativo de cargador + 3 balas + relámpago
{
  const g = new PixelCanvas();
  // Round drum magazine (revolver/SMG cylinder face) at bottom-left
  const drum = new PixelCanvas();
  drum.disc(12.5, 19, 8.6, S);
  drum.ring(12.5, 19, 7.6, C, 1.8);
  drum.disc(12.5, 19, 2.2, G);
  // 6 bullet chambers around the drum!
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    drum.disc(12.5 + Math.cos(a) * 4.7, 19 + Math.sin(a) * 4.7, 1.5, i % 2 === 0 ? R : C);
  }
  drum.addOutline(V);
  g.blit(drum);
  // Crackling lightning crown at top-left
  const bolt = new PixelCanvas();
  bolt.drawLightningBolt([[13, 2], [8, 9], [13, 10], [9, 16]], C, R, 1.9);
  bolt.addOutline(V);
  g.blit(bolt);
  // 3 free volley bullets launching out to the right!
  for (const [bx, by, a] of [[24, 9, -0.25], [26, 16, 0], [24, 23, 0.25]]) {
    const b = new PixelCanvas();
    b.drawBullet(bx, by, a, 4.5, 1.9, 3.2, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R, separator: false });
    b.addOutline(V);
    g.blit(b);
  }
  g.addOutline(V);
  ICONS.lightning_drum = g;
}

// ── 10 EMBLEMAS DE RAMA (32x32 Crests for Codex Headers) ─────────────────────
// B1. Balística: Mira de precisión rodeando una bala vertical
{
  const g = new PixelCanvas();
  g.ring(16, 16, 11, G, 2.2);
  g.line(16, 2, 16, 7, R, 2.2);
  g.line(16, 25, 16, 30, R, 2.2);
  g.line(2, 16, 7, 16, R, 2.2);
  g.line(25, 16, 30, 16, R, 2.2);
  const b = new PixelCanvas();
  b.drawBullet(16, 18.5, -Math.PI / 2, 10, 3.3, 6.2, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.branch_ballistics = g;
}
// B2. Multiplicación: 3 proyectiles paralelos en flecha ascendente
{
  const g = new PixelCanvas();
  for (const [cx, cy] of [[8, 20], [16, 14], [24, 20]]) {
    const b = new PixelCanvas();
    b.drawBullet(cx, cy, -Math.PI / 2, 8.5, 2.5, 5.0, { bodyCol: C, shadeCol: G, rimCol: S, tipCol: R });
    b.addOutline(V);
    g.blit(b);
  }
  g.addOutline(V);
  ICONS.branch_multishot = g;
}
// B3. Recarga: Flechas circulares en torno a un cartucho vertical
{
  const g = new PixelCanvas();
  g.drawReloadArrows(16, 16, 11.5, C, R);
  const b = new PixelCanvas();
  b.drawBullet(16, 18, -Math.PI / 2, 8.5, 2.8, 5.2, { bodyCol: C, shadeCol: G, rimCol: C, tipCol: R });
  b.addOutline(V);
  g.blit(b);
  g.addOutline(V);
  ICONS.branch_reload = g;
}
// B4. Rayo: Relámpago gótico icónico súper afilado (puntas poligonales filosas!)
{
  const g = new PixelCanvas();
  g.poly([[21, 2], [7, 17], [15, 17], [10, 30], [25, 14], [17, 14]], R);
  g.poly([[20, 4], [10, 16], [17, 16], [12, 27], [22, 15], [15, 15]], C);
  g.line(22, 9, 27, 7, C, 1);
  g.line(6, 23, 10, 22, R, 1);
  g.addOutline(V);
  ICONS.branch_lightning = g;
}
// B5. Fuego: Flama real multi-lengua con base curva elegante y punta rizada
{
  const g = new PixelCanvas();
  g.disc(16, 21.5, 7.5, R);
  g.drawFlame(16, 26, 22, 14, 2.8, 0.25);
  g.drawFlame(10, 24, 12, 6, -2.2, 1.6);
  g.drawFlame(22, 24, 12, 6, 2.2, 2.4);
  g.disc(16, 22, 4.4, C);
  g.px(10, 6, C); g.px(23, 8, R);
  g.addOutline(V);
  ICONS.branch_fire = g;
}
// B6. Escarcha: Medallón cristalino de 6 puntas
{
  const g = new PixelCanvas();
  g.ring(16, 16, 11.5, S, 2.4);
  g.drawSnowflake(16, 16, 12.5, G, C, R);
  g.addOutline(V);
  ICONS.branch_frost = g;
}
// B7. Invocaciones: Espíritu nocturno rodeado de runas orbitales
{
  const g = new PixelCanvas();
  g.ring(16, 16, 12.2, G, 1.2);
  const gh = new PixelCanvas();
  gh.drawGhost(16, 16, 1.15, C, G, R);
  gh.addOutline(V);
  g.blit(gh);
  g.px(6, 7, R); g.px(26, 25, R);
  g.addOutline(V);
  ICONS.branch_summons = g;
}
// B8. Supervivencia: Escudo heráldico alado con corazón central
{
  const g = new PixelCanvas();
  // Twin protective wings flanking shield
  g.poly([[9, 12], [2, 8], [5, 14], [2, 17], [9, 19]], C);
  g.poly([[23, 12], [30, 8], [27, 14], [30, 17], [23, 19]], C);
  const sh = new PixelCanvas();
  sh.drawShield(16, 16, 0.95, C, S, G, null);
  sh.drawHeart(16, 15.5, 0.52, R, S, C);
  sh.addOutline(V);
  g.blit(sh);
  g.addOutline(V);
  ICONS.branch_survival = g;
}
// B9. Pacto de Cristal: Diamante cristalino partido con núcleo carmesí
{
  const g = new PixelCanvas();
  const d = new PixelCanvas();
  d.poly([[16, 3], [27, 16], [16, 29], [5, 16]], C);
  d.poly([[16, 3], [27, 16], [16, 29]], G);
  d.poly([[16, 8], [22, 16], [16, 24], [10, 16]], R);
  d.disc(16, 16, 2.5, C);
  d.line(12, 8, 16, 15, V, 1.3);
  d.line(16, 15, 21, 22, V, 1.3);
  d.addOutline(V);
  g.blit(d);
  g.addOutline(V);
  ICONS.branch_glass_pact = g;
}
// B10. Sobremarcha: Doble chevrón turbo en llamas y chispas
{
  const g = new PixelCanvas();
  g.line(5, 8, 14, 16, G, 4.2); g.line(14, 16, 5, 24, G, 4.2);
  g.line(5, 8, 13, 16, C, 2.0); g.line(13, 16, 5, 24, C, 2.0);
  g.line(15, 6, 26, 16, R, 4.8); g.line(26, 16, 15, 26, R, 4.8);
  g.line(15, 6, 24.5, 16, C, 2.2); g.line(24.5, 16, 15, 26, C, 2.2);
  g.px(28, 10, C); g.px(28, 22, C); g.px(4, 16, R);
  g.addOutline(V);
  ICONS.branch_overdrive = g;
}

// ============================================================================
// 3. PNG ENCODER & OFFICIAL 62-ICON SPRITE SHEET PACKER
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
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0);
  return Buffer.concat([len, tag, data, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

const ALL_KEYS = [
  // 10 Branch Emblems
  'branch_ballistics', 'branch_multishot', 'branch_reload', 'branch_lightning', 'branch_fire',
  'branch_frost', 'branch_summons', 'branch_survival', 'branch_glass_pact', 'branch_overdrive',
  // 40 Upgrades (4 per branch)
  'heavy_caliber', 'splinter', 'lethal_pierce', 'reaper_rounds',
  'double_shot', 'fan_fire', 'ricochet', 'full_barrage',
  'quick_hands', 'fresh_clip', 'extended_mag', 'last_stand',
  'chain_lightning', 'energized', 'passive_storm', 'electro_mastery',
  'crimson_flame', 'combustion', 'fireball', 'soothing_heat',
  'night_frost', 'frostbite', 'ice_shards', 'glacial_shatter',
  'ghost_summon', 'orbital_scythes', 'magic_lens', 'spectral_bond',
  'swift_steps', 'holy_shield', 'dark_heart', 'run_and_gun',
  'crystal_edge', 'heavy_cannon', 'cold_blood', 'glass_heart',
  'frenzy_trigger', 'chaos_ricochet', 'short_salvo', 'relentless_hail',
  // 12 Synergies
  'mini_clip', 'reload_storm', 'overload', 'frost_fire',
  'glacial_stride', 'spectral_fortress', 'piercing_prism', 'splinter_rain',
  'lethal_pinball', 'glass_aegis', 'lightning_drum', 'piercing_cannon'
];

// Verify all 62 icons exist and strictly conform to the 5 Dawn colors
for (const key of ALL_KEYS) {
  const icon = ICONS[key];
  if (!icon || icon.w !== 32 || icon.h !== 32) {
    throw new Error(`Missing or invalid 32x32 icon: ${key}`);
  }
  for (let i = 0; i < icon.buf.length; i++) {
    if (icon.buf[i] > 5) throw new Error(`Palette violation in ${key}`);
  }
}

const COLS = 8;
const ROWS = Math.ceil(ALL_KEYS.length / COLS); // 8 rows -> 256x256 sheet
const SHEET_W = COLS * 32;
const SHEET_H = ROWS * 32;
const sheetRgba = Buffer.alloc(SHEET_W * SHEET_H * 4);
const atlasEntries = {};

ALL_KEYS.forEach((key, idx) => {
  const col = idx % COLS;
  const row = Math.floor(idx / COLS);
  const ox = col * 32;
  const oy = row * 32;
  atlasEntries[key] = { col, row };
  const icon = ICONS[key];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const ci = icon.buf[y * 32 + x];
      if (!ci) continue;
      const rgba = IDX_TO_RGBA[ci];
      const o = ((oy + y) * SHEET_W + (ox + x)) * 4;
      sheetRgba[o] = rgba[0];
      sheetRgba[o + 1] = rgba[1];
      sheetRgba[o + 2] = rgba[2];
      sheetRgba[o + 3] = rgba[3];
    }
  }
});

const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const pngOut = path.join(repoRoot, 'frontend/public/assets/sprites/dawn-icons-32.png');
const tsOut = path.join(repoRoot, 'frontend/src/app/shared/components/dawn-upgrade-icon/upgrade-icon-atlas.ts');
fs.mkdirSync(path.dirname(pngOut), { recursive: true });
fs.mkdirSync(path.dirname(tsOut), { recursive: true });

const pngBuf = encodePng(SHEET_W, SHEET_H, sheetRgba);
fs.writeFileSync(pngOut, pngBuf);

const tsLines = [
  `/** Auto-generated by scripts/build-upgrade-icons.mjs — DO NOT EDIT BY HAND. */`,
  `export const DAWN_UPGRADE_ICON_SHEET_URL = '/assets/sprites/dawn-icons-32.png';`,
  `export const DAWN_UPGRADE_ICON_TILE_PX = 32;`,
  `export const DAWN_UPGRADE_ICON_COLS = ${COLS};`,
  `export const DAWN_UPGRADE_ICON_ROWS = ${ROWS};`,
  ``,
  `export type DawnUpgradeIconId =`,
  ...ALL_KEYS.map((k, idx) => `  | '${k}'${idx === ALL_KEYS.length - 1 ? ';' : ''}`),
  ``,
  `export interface UpgradeIconAtlasCell {`,
  `  readonly col: number;`,
  `  readonly row: number;`,
  `}`,
  ``,
  `export const DAWN_UPGRADE_ICON_ATLAS: Readonly<Record<DawnUpgradeIconId, UpgradeIconAtlasCell>> = {`,
  ...ALL_KEYS.map((k, idx) => `  ${k}: { col: ${atlasEntries[k].col}, row: ${atlasEntries[k].row} }${idx === ALL_KEYS.length - 1 ? '' : ','}`),
  `};`,
  ``
];
fs.writeFileSync(tsOut, tsLines.join('\n'), 'utf8');
console.log(`Built ${ALL_KEYS.length} 32x32 icons -> ${pngOut} (${(pngBuf.length / 1024).toFixed(2)} KB, ${SHEET_W}x${SHEET_H})`);

// Optional visual inspection sheets (--inspect <dir>)
const inspectIdx = process.argv.indexOf('--inspect');
if (inspectIdx >= 0 && process.argv[inspectIdx + 1]) {
  const dir = process.argv[inspectIdx + 1];
  fs.mkdirSync(dir, { recursive: true });

  const renderContactSheet = (fileName, keys, cols, accentCrimson = false) => {
    const scale = 3; // 96x96 tiles for razor-sharp visual inspection
    const pad = 10;
    const tile = 32 * scale;
    const cell = tile + pad * 2;
    const rows = Math.ceil(keys.length / cols);
    const W = cell * cols + pad;
    const H = cell * rows + pad;
    const out = Buffer.alloc(W * H * 4);
    const fill = (x0, y0, rw, rh, rgba) => {
      for (let y = y0; y < y0 + rh; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = x0; x < x0 + rw; x++) {
          if (x < 0 || x >= W) continue;
          const o = (y * W + x) * 4;
          out[o] = rgba[0]; out[o + 1] = rgba[1]; out[o + 2] = rgba[2]; out[o + 3] = rgba[3];
        }
      }
    };
    fill(0, 0, W, H, PAL.V);
    keys.forEach((key, idx) => {
      const c = idx % cols, r = Math.floor(idx / cols);
      const bx = pad + c * cell, by = pad + r * cell;
      fill(bx, by, cell - pad, cell - pad, accentCrimson ? PAL.R : PAL.G);
      fill(bx + 2, by + 2, cell - pad - 4, cell - pad - 4, PAL.S);
      const icon = ICONS[key];
      const ix0 = bx + Math.floor((cell - pad - tile) / 2);
      const iy0 = by + Math.floor((cell - pad - tile) / 2);
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const ci = icon.buf[y * 32 + x];
          if (ci) fill(ix0 + x * scale, iy0 + y * scale, scale, scale, IDX_TO_RGBA[ci]);
        }
      }
    });
    fs.writeFileSync(path.join(dir, fileName), encodePng(W, H, out));
  };

  renderContactSheet('inspect_batch2.png', [
    'double_shot', 'fan_fire', 'ricochet', 'full_barrage',
    'quick_hands', 'fresh_clip', 'extended_mag', 'last_stand',
    'chain_lightning', 'energized', 'passive_storm', 'electro_mastery',
    'night_frost', 'frostbite', 'ice_shards', 'glacial_shatter',
    'ghost_summon', 'orbital_scythes', 'magic_lens', 'spectral_bond'
  ], 4, false);

  renderContactSheet('inspect_batch3.png', [
    'swift_steps', 'holy_shield', 'dark_heart', 'run_and_gun',
    'crystal_edge', 'heavy_cannon', 'cold_blood', 'glass_heart',
    'frenzy_trigger', 'chaos_ricochet', 'short_salvo', 'relentless_hail',
    'mini_clip', 'reload_storm', 'glacial_stride', 'spectral_fortress',
    'piercing_prism', 'lethal_pinball', 'glass_aegis', 'lightning_drum'
  ], 4, true);

  renderContactSheet('inspect_batch4_emblems.png', [
    'branch_ballistics', 'branch_multishot', 'branch_reload', 'branch_lightning', 'branch_fire',
    'branch_frost', 'branch_summons', 'branch_survival', 'branch_glass_pact', 'branch_overdrive'
  ], 5, false);

  console.log('Inspection sheets written to', dir);
}
