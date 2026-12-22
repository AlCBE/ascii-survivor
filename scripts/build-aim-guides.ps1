param(
    [string]$DemonSource = 'C:\Users\alexis.cubilla\.gemini\antigravity\brain\261bf35e-0a69-4ceb-8e1a-689308009e2a\demon_tribal_aim_lines_sheet_1797938697016.jpg',
    [string]$AngelSource = 'C:\Users\alexis.cubilla\.gemini\antigravity\brain\261bf35e-0a69-4ceb-8e1a-689308009e2a\angel_divine_tribal_aim_reticles_1797938655648.jpg',
    [string]$OutputAtlas = 'C:\Users\alexis.cubilla\Desktop\AsciiSurvivor\frontend\public\assets\sprites\dawn-aim-guides.png',
    [string]$PreviewOut = 'C:\Users\alexis.cubilla\.gemini\antigravity\brain\261bf35e-0a69-4ceb-8e1a-689308009e2a\aim_guides_extracted_preview.png'
)

$ErrorActionPreference = 'Stop'

$csCode = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public struct GuideSpec {
    public string Id;
    public int Sheet; // 0 = demon, 1 = angel
    public int Qx;
    public int Qy;
    public int PivotX;
    public int PivotY;
    public int EraseRadius;
    public int EraseCenterOffsetX; // optional offset if hood sits slightly left of pivot
    public int CropPad;
    public bool IsCone;
    public float NativeHalfExtent; // inner corridor halfH or cone tan(halfAngle) reference
}

public class AimGuideAtlasBuilder {
    const int CELL_W = 320;
    const int CELL_H = 180;
    const int COLS = 4;
    const int ROWS = 2;

    // 5-Color Strict Dawn Palette
    static readonly byte[] COL_VOID    = { 0x25, 0x21, 0x30 };
    static readonly byte[] COL_SLATE   = { 0x2B, 0x33, 0x46 };
    static readonly byte[] COL_SAGE    = { 0x57, 0x70, 0x5D };
    static readonly byte[] COL_CREAM   = { 0xF3, 0xD7, 0xBF };
    static readonly byte[] COL_CRIMSON = { 0xF2, 0x50, 0x6E };

    static bool IsOuterBackgroundPixel(byte r, byte g, byte b) {
        // Matches flat #2B3346 slate floor and dark #252130 dungeon brick mortar outside artwork
        int maxC = Math.Max(r, Math.Max(g, b));
        if (maxC > 84) return false;
        if (r - g >= 18) return false; // crimson glow/accent
        if (g - r >= 12 && g >= b - 3) return false; // sage interior
        return true;
    }

    static Bitmap ExtractQuadrantClean(Bitmap srcSheet, GuideSpec spec, out float outPivotX, out float outPivotY, out float outTipX) {
        int qw = srcSheet.Width / 2;
        int qh = srcSheet.Height / 2;
        int ox = spec.Qx * qw;
        int oy = spec.Qy * qh;
        int margin = 16;
        int w = qw - margin * 2;
        int h = qh - margin * 2;

        // Read raw BGR bytes fast via LockBits
        byte[] srcBuf = new byte[w * h * 3];
        using (var crop = new Bitmap(w, h, PixelFormat.Format24bppRgb)) {
            using (var g = Graphics.FromImage(crop)) {
                g.DrawImage(srcSheet, new Rectangle(0, 0, w, h), new Rectangle(ox + margin, oy + margin, w, h), GraphicsUnit.Pixel);
            }
            var bd = crop.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
            for (int y = 0; y < h; y++) {
                Marshal.Copy(IntPtr.Add(bd.Scan0, y * bd.Stride), srcBuf, y * w * 3, w * 3);
            }
            crop.UnlockBits(bd);
        }

        // 1. Flood-fill from all 4 outer borders across slate/dungeon-brick background
        bool[] bgMask = new bool[w * h];
        var queue = new Queue<int>(w * 4);
        Action<int, int> tryEnqueue = (x, y) => {
            int idx = y * w + x;
            if (bgMask[idx]) return;
            int bi = idx * 3;
            byte b = srcBuf[bi], g = srcBuf[bi + 1], r = srcBuf[bi + 2];
            if (IsOuterBackgroundPixel(r, g, b)) {
                bgMask[idx] = true;
                queue.Enqueue(idx);
            }
        };

        for (int x = 0; x < w; x++) { tryEnqueue(x, 0); tryEnqueue(x, h - 1); }
        for (int y = 0; y < h; y++) { tryEnqueue(0, y); tryEnqueue(w - 1, y); }

        while (queue.Count > 0) {
            int cur = queue.Dequeue();
            int cx = cur % w;
            int cy = cur / w;
            if (cx > 0) tryEnqueue(cx - 1, cy);
            if (cx < w - 1) tryEnqueue(cx + 1, cy);
            if (cy > 0) tryEnqueue(cx, cy - 1);
            if (cy < h - 1) tryEnqueue(cx, cy + 1);
        }

        // Also catch isolated dark slate/brick pockets not touching bright ink (e.g. inside wings/horns)
        // Only clear pure slate-blue background pixels (B > R + 12 && maxC < 80)
        for (int i = 0; i < w * h; i++) {
            if (bgMask[i]) continue;
            int bi = i * 3;
            byte b = srcBuf[bi], g = srcBuf[bi + 1], r = srcBuf[bi + 2];
            if (b >= r + 14 && b <= 86 && r <= 56 && g <= 62) {
                bgMask[i] = true;
            }
        }

        // 2. Classify remaining pixels into strict 5-color RGBA with subtle translucent interior sage
        byte[] rgba = new byte[w * h * 4]; // BGRA for Format32bppArgb
        int pvx = spec.PivotX - margin;
        int pvy = spec.PivotY - margin;
        int ecx = pvx + spec.EraseCenterOffsetX;
        int eR = spec.EraseRadius;

        // First compute local luminance average for sage filigree contrast detection
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int idx = y * w + x;
                if (bgMask[idx]) continue;

                // Cut out placeholder hooded hunter marker on the left
                float distE = (float)Math.Sqrt((x - ecx) * (x - ecx) + (y - pvy) * (y - pvy));
                if (distE < eR - 3) continue;
                float eraseFade = distE < eR ? (distE - (eR - 3)) / 3f : 1f;

                int bi = idx * 3;
                int b = srcBuf[bi], g = srcBuf[bi + 1], r = srcBuf[bi + 2];
                int maxC = Math.Max(r, Math.Max(g, b));

                byte[] pal;
                float alpha;

                int rgDiff = r - g;
                int rbDiff = r - b;
                int gbDiff = g - b;

                // True crimson has strong red-over-green AND red-over-blue separation without warm-tan green>blue shift.
                // Warm bone/tan shadows on horns & feathers have modest rgDiff and stay in COL_CREAM!
                bool isTrueCrimson = (rgDiff >= 38 && r >= 112 && gbDiff <= 18) || (rgDiff >= 48 && r >= 96);

                if (isTrueCrimson) {
                    // Crimson demonic / sacred focal accents (#F2506E)
                    pal = COL_CRIMSON;
                    float strength = Math.Min(1f, (rgDiff - 26) / 76f * 0.72f + (r - 85) / 140f * 0.48f);
                    alpha = Math.Min(255f, Math.Max(75f, strength * 255f));
                } else if (r >= 98 && g >= 86 && maxC >= 102 && (r >= b - 4)) {
                    // Warm Bone Cream ornamental tribal linework & bone/feather shading (#F3D7BF)
                    pal = COL_CREAM;
                    float strength = Math.Min(1f, (maxC - 74) / 128f);
                    alpha = Math.Min(255f, Math.Max(68f, strength * 245f));
                } else if (g >= r + 1 && g >= 58 && g >= b - 8) {
                    // Muted Sage interior fill & inner etched filigree (#57705D)
                    // Keep flat interior very subtle (~42-62 alpha), etched lines slightly crisper (~110)
                    pal = COL_SAGE;
                    float lift = Math.Max(0f, (g - 78) / 50f);
                    alpha = Math.Min(128f, 40f + lift * 76f);
                } else if (maxC < 64) {
                    // Deep Void dark outline/shadow trim (#252130)
                    pal = COL_VOID;
                    alpha = 148f;
                } else {
                    // Soft transition edge
                    if (rgDiff >= 28 && r >= 86 && gbDiff <= 12) {
                        pal = COL_CRIMSON;
                        alpha = 105f;
                    } else if (r >= 82 && g >= 74) {
                        pal = COL_CREAM;
                        alpha = Math.Min(165f, (r - 56) * 2.1f);
                    } else {
                        pal = COL_VOID;
                        alpha = 90f;
                    }
                }

                alpha *= eraseFade;
                if (alpha < 12f) continue;

                int oi = idx * 4;
                rgba[oi]     = pal[2]; // B
                rgba[oi + 1] = pal[1]; // G
                rgba[oi + 2] = pal[0]; // R
                rgba[oi + 3] = (byte)Math.Min(255, Math.Round(alpha));
            }
        }

        // Find tight bounding box of non-transparent pixels for uniform scaling into CELL_W x CELL_H
        int minX = w, maxX = 0, minY = h, maxY = 0;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                byte a = rgba[(y * w + x) * 4 + 3];
                if (a >= 32) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        // Preserve symmetry vertically around pvy
        int halfSpanY = Math.Max(pvy - minY, maxY - pvy) + 4;
        int cropTop = Math.Max(0, pvy - halfSpanY);
        int cropBot = Math.Min(h - 1, pvy + halfSpanY);
        int cropLeft = Math.Max(0, Math.Min(minX, pvx - 12) - 4);
        int cropRight = Math.Min(w - 1, maxX + 4);
        int cw = cropRight - cropLeft + 1;
        int ch = cropBot - cropTop + 1;

        var cleanFull = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        var cbd = cleanFull.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        for (int y = 0; y < h; y++) {
            Marshal.Copy(rgba, y * w * 4, IntPtr.Add(cbd.Scan0, y * cbd.Stride), w * 4);
        }
        cleanFull.UnlockBits(cbd);

        // Fit inside CELL_W x CELL_H with 4px padding, keeping exact aspect ratio and centering Y on CELL_H/2
        float scale = Math.Min((CELL_W - 8f) / cw, (CELL_H - 8f) / ch);
        int drawW = (int)Math.Round(cw * scale);
        int drawH = (int)Math.Round(ch * scale);
        int destX = 4;
        int destY = (int)Math.Round(CELL_H / 2f - (pvy - cropTop) * scale);

        outPivotX = destX + (pvx - cropLeft) * scale;
        outPivotY = CELL_H / 2f;
        outTipX = destX + (maxX - cropLeft) * scale;

        var cellBmp = new Bitmap(CELL_W, CELL_H, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(cellBmp)) {
            g.Clear(Color.Transparent);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(cleanFull, new Rectangle(destX, destY, drawW, drawH), new Rectangle(cropLeft, cropTop, cw, ch), GraphicsUnit.Pixel);
        }
        cleanFull.Dispose();

        // Final strict 5-color pass on the downsampled cell without turning warm shaded cream into crimson
        var fbd = cellBmp.LockBits(new Rectangle(0, 0, CELL_W, CELL_H), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        byte[] fbuf = new byte[CELL_W * CELL_H * 4];
        for (int y = 0; y < CELL_H; y++) Marshal.Copy(IntPtr.Add(fbd.Scan0, y * fbd.Stride), fbuf, y * CELL_W * 4, CELL_W * 4);

        byte[][] neutralPal = { COL_VOID, COL_SAGE, COL_CREAM };
        for (int i = 0; i < CELL_W * CELL_H; i++) {
            int oi = i * 4;
            byte a = fbuf[oi + 3];
            if (a < 10) {
                fbuf[oi] = fbuf[oi + 1] = fbuf[oi + 2] = fbuf[oi + 3] = 0;
                continue;
            }
            int b = fbuf[oi], g = fbuf[oi + 1], r = fbuf[oi + 2];
            byte[] best;
            if ((r - g) >= 42 && r >= 115) {
                best = COL_CRIMSON;
            } else {
                best = COL_VOID;
                int bestDist = int.MaxValue;
                foreach (var p in neutralPal) {
                    int dr = r - p[0], dg = g - p[1], db = b - p[2];
                    int d = dr * dr * 2 + dg * dg * 3 + db * db * 2;
                    if (d < bestDist) { bestDist = d; best = p; }
                }
            }
            fbuf[oi]     = best[2];
            fbuf[oi + 1] = best[1];
            fbuf[oi + 2] = best[0];
        }
        for (int y = 0; y < CELL_H; y++) Marshal.Copy(fbuf, y * CELL_W * 4, IntPtr.Add(fbd.Scan0, y * fbd.Stride), CELL_W * 4);
        cellBmp.UnlockBits(fbd);

        return cellBmp;
    }

    public static void Build(string demonPath, string angelPath, string outAtlas, string previewPath) {
        var specs = new GuideSpec[] {
            // Row 0: DEMON TRIBAL (4 variants)
            new GuideSpec { Id = "demon_lane",      Sheet = 0, Qx = 0, Qy = 0, PivotX = 106, PivotY = 200, EraseRadius = 33, EraseCenterOffsetX = 0,  IsCone = false },
            new GuideSpec { Id = "demon_empowered", Sheet = 0, Qx = 1, Qy = 0, PivotX = 116, PivotY = 200, EraseRadius = 26, EraseCenterOffsetX = 0,  IsCone = false },
            new GuideSpec { Id = "demon_cone",      Sheet = 0, Qx = 0, Qy = 1, PivotX = 154, PivotY = 185, EraseRadius = 32, EraseCenterOffsetX = 0,  IsCone = true  },
            new GuideSpec { Id = "demon_pierce",    Sheet = 0, Qx = 1, Qy = 1, PivotX = 68,  PivotY = 185, EraseRadius = 31, EraseCenterOffsetX = 0,  IsCone = false },
            // Row 1: ANGEL / DIVINE TRIBAL (4 variants)
            new GuideSpec { Id = "angel_lane",      Sheet = 1, Qx = 0, Qy = 0, PivotX = 88,  PivotY = 194, EraseRadius = 36, EraseCenterOffsetX = -2, IsCone = false },
            new GuideSpec { Id = "angel_cathedral", Sheet = 1, Qx = 1, Qy = 0, PivotX = 78,  PivotY = 194, EraseRadius = 33, EraseCenterOffsetX = -2, IsCone = false },
            new GuideSpec { Id = "angel_cone",      Sheet = 1, Qx = 0, Qy = 1, PivotX = 154, PivotY = 190, EraseRadius = 35, EraseCenterOffsetX = -2, IsCone = true  },
            new GuideSpec { Id = "angel_pierce",    Sheet = 1, Qx = 1, Qy = 1, PivotX = 78,  PivotY = 192, EraseRadius = 34, EraseCenterOffsetX = -2, IsCone = false },
        };

        Directory.CreateDirectory(Path.GetDirectoryName(outAtlas));
        Directory.CreateDirectory(Path.GetDirectoryName(previewPath));

        using (var demonBmp = new Bitmap(demonPath))
        using (var angelBmp = new Bitmap(angelPath))
        using (var atlas = new Bitmap(CELL_W * COLS, CELL_H * ROWS, PixelFormat.Format32bppArgb))
        using (var preview = new Bitmap(CELL_W * COLS, CELL_H * ROWS * 2, PixelFormat.Format32bppArgb))
        using (var ga = Graphics.FromImage(atlas))
        using (var gp = Graphics.FromImage(preview)) {
            ga.Clear(Color.Transparent);
            // Preview dark slate arena floor (#2B3346) with faint #252130 grid
            gp.Clear(Color.FromArgb(0x2B, 0x33, 0x46));
            using (var gridPen = new Pen(Color.FromArgb(90, 0x25, 0x21, 0x30), 1f)) {
                for (int x = 0; x < preview.Width; x += 36) gp.DrawLine(gridPen, x, 0, x, preview.Height);
                for (int y = 0; y < preview.Height; y += 36) gp.DrawLine(gridPen, 0, y, preview.Width, y);
            }

            Console.WriteLine("ATLAS_METRICS:");
            for (int i = 0; i < specs.Length; i++) {
                var sp = specs[i];
                int col = i % COLS;
                int row = i / COLS;
                float pvX, pvY, tipX;
                using (var cell = ExtractQuadrantClean(sp.Sheet == 0 ? demonBmp : angelBmp, sp, out pvX, out pvY, out tipX)) {
                    ga.DrawImage(cell, col * CELL_W, row * CELL_H, CELL_W, CELL_H);

                    // Preview Top Half: 100% alpha extracted sprite + pivot crosshair
                    gp.DrawImage(cell, col * CELL_W, row * CELL_H, CELL_W, CELL_H);
                    using (var pvBrush = new SolidBrush(Color.FromArgb(220, 0xF3, 0xD7, 0xBF))) {
                        gp.FillEllipse(pvBrush, col * CELL_W + pvX - 5, row * CELL_H + pvY - 5, 10, 10);
                    }

                    // Preview Bottom Half: In-game subtle opacity (0.58) with simulated Hero dot
                    int pyOff = CELL_H * ROWS + row * CELL_H;
                    var cm = new ColorMatrix { Matrix33 = 0.58f };
                    var ia = new ImageAttributes();
                    ia.SetColorMatrix(cm, ColorMatrixFlag.Default, ColorAdjustType.Bitmap);
                    gp.DrawImage(cell, new Rectangle(col * CELL_W, pyOff, CELL_W, CELL_H), 0, 0, CELL_W, CELL_H, GraphicsUnit.Pixel, ia);
                    using (var heroFill = new SolidBrush(Color.FromArgb(255, 0xF3, 0xD7, 0xBF)))
                    using (var heroPen = new Pen(Color.FromArgb(255, 0x25, 0x21, 0x30), 2f)) {
                        gp.FillEllipse(heroFill, col * CELL_W + pvX - 10, pyOff + pvY - 10, 20, 20);
                        gp.DrawEllipse(heroPen, col * CELL_W + pvX - 10, pyOff + pvY - 10, 20, 20);
                    }

                    Console.WriteLine(string.Format("  {0}: col={1} row={2} pivotX={3:F1} pivotY={4:F1} tipX={5:F1} reach={6:F1}",
                        sp.Id, col, row, pvX, pvY, tipX, tipX - pvX));
                }
            }

            atlas.Save(outAtlas, ImageFormat.Png);
            preview.Save(previewPath, ImageFormat.Png);
            var fi = new FileInfo(outAtlas);
            Console.WriteLine(string.Format("SAVED ATLAS: {0} ({1:F1} KB)", outAtlas, fi.Length / 1024.0));
        }
    }
}
'@

Add-Type -TypeDefinition $csCode -ReferencedAssemblies System.Drawing
[AimGuideAtlasBuilder]::Build($DemonSource, $AngelSource, $OutputAtlas, $PreviewOut)
