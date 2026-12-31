import { DAWN_PALETTE, EnemyKind, HazardZoneState } from '../models/game.models';

export interface GroundSpeck {
  x: number;
  y: number;
  groundY: number;
  vx: number;
  vy: number;
  gravity: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  baseAlpha: number;
  isDust: boolean;
  bounced: boolean;
  leavesSplat?: boolean;
}

export interface GroundSplat {
  x: number;
  y: number;
  w: number;
  h: number;
  life: number;
  maxLife: number;
  color: string;
  baseAlpha: number;
}

interface BurstFlash {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface TrackedLeechZone {
  x: number;
  y: number;
  radius: number;
  lastTimer: number;
}

interface TrackedEnemyFootState {
  prevSin: number;
  prevAttacking: boolean;
  prevSlamWindup: boolean;
  lastSeenTime: number;
  lastPhase?: number;
  wasAirborne?: boolean;
}

const MAX_SPECKS = 240;
const MAX_SPLATS = 96;
const PRUNE_AFTER_SECONDS = 0.65;
const LEECH_DETONATE_THRESHOLD_SECONDS = 0.14;

const ORGANIC_PUDDLE_CELLS: readonly (readonly [number, number, number, number, string, number])[] = [
  [-10, -3, 6, 3, DAWN_PALETTE.void, 0.76],
  [-5, -5, 11, 3, DAWN_PALETTE.void, 0.78],
  [4, -2, 8, 4, DAWN_PALETTE.void, 0.76],
  [-12, 0, 8, 4, DAWN_PALETTE.void, 0.78],
  [-6, -1, 14, 5, DAWN_PALETTE.void, 0.8],
  [-4, 3, 9, 3, DAWN_PALETTE.void, 0.74],
  [-7, -2, 8, 3, DAWN_PALETTE.crimson, 0.76],
  [-2, -4, 6, 3, DAWN_PALETTE.crimson, 0.72],
  [1, 0, 7, 3, DAWN_PALETTE.crimson, 0.75],
  [-9, 1, 5, 2, DAWN_PALETTE.crimson, 0.7],
  [-2, 2, 4, 2, DAWN_PALETTE.crimson, 0.68],
  [-15, -4, 2, 2, DAWN_PALETTE.crimson, 0.72],
  [13, -5, 3, 2, DAWN_PALETTE.void, 0.7],
  [11, 4, 2, 2, DAWN_PALETTE.crimson, 0.68],
  [-13, 6, 3, 2, DAWN_PALETTE.void, 0.68],
  [-5, -1, 2, 1, DAWN_PALETTE.cream, 0.7]
];

function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Sistema visual 100% pixel-art (cero anillos ni auras vectoriales):
 * - `hound`: polvo pixelado y piedritas con rebote que quedan atrás al correr.
 * - `bastion`: salpicadura baja de tierra/polvo en cada pisada pesada y al apoyar el escudo.
 * - `brute`: cascotes de tierra y nubes rasas de polvo en cada pisotón y en el `SLAM`.
 */
export class EnemyGroundVfxSystem {
  readonly specks: GroundSpeck[] = [];
  readonly splats: GroundSplat[] = [];
  private readonly burstFlashes: BurstFlash[] = [];
  private readonly tracked = new Map<number, TrackedEnemyFootState>();
  private readonly trackedLeechZones = new Map<string, TrackedLeechZone>();
  private lastTime: number | null = null;
  private emitSeq = 1;

  syncTime(elapsedSeconds: number): void {
    if (this.lastTime === null) {
      this.lastTime = elapsedSeconds;
      return;
    }
    const dt = elapsedSeconds - this.lastTime;
    if (dt < 0 || dt > 1.2) {
      this.reset();
      this.lastTime = elapsedSeconds;
      return;
    }
    this.lastTime = elapsedSeconds;
    if (dt === 0) {
      return;
    }
    this.step(Math.min(0.05, dt), elapsedSeconds);
  }

  observeEnemy(
    id: number,
    kind: EnemyKind,
    worldX: number,
    groundY: number,
    animPhase: number,
    attackAnimTimer: number,
    facingLeft: boolean,
    elapsedSeconds: number
  ): void {
    if (kind !== 'hound' && kind !== 'bastion' && kind !== 'brute') {
      return;
    }

    const curSin = Math.sin(animPhase);
    const isAttacking = attackAnimTimer > 0;
    const isSlamWindup = kind === 'brute' && attackAnimTimer > 0.18;
    const prev = this.tracked.get(id);

    if (!prev) {
      this.tracked.set(id, {
        prevSin: curSin,
        prevAttacking: isAttacking,
        prevSlamWindup: isSlamWindup,
        lastSeenTime: elapsedSeconds
      });
      return;
    }

    const dir = facingLeft ? -1 : 1;

    if (kind === 'hound') {
      if (prev.prevSin > 0 && curSin <= 0) {
        this.emitHoundTrail(worldX - dir * 12, groundY, dir);
      }
    } else if (kind === 'bastion') {
      if (!isAttacking && prev.prevSin * curSin <= 0 && Math.abs(prev.prevSin - curSin) > 0.02) {
        this.emitHeavyStep(worldX, groundY, 2, 4, false);
      }
      if (!prev.prevAttacking && isAttacking) {
        this.emitShieldPlant(worldX + dir * 20, groundY, dir);
      }
    } else if (kind === 'brute') {
      if (!isAttacking && prev.prevSin * curSin <= 0 && Math.abs(prev.prevSin - curSin) > 0.02) {
        this.emitHeavyStep(worldX, groundY, 3, 5, true);
      }
      if (prev.prevSlamWindup && isAttacking && !isSlamWindup) {
        this.emitBruteSlam(worldX + dir * 8, groundY);
      }
    }

    prev.prevSin = curSin;
    prev.prevAttacking = isAttacking;
    prev.prevSlamWindup = isSlamWindup;
    prev.lastSeenTime = elapsedSeconds;
  }

  observeThornColossus(
    id: number,
    worldX: number,
    groundY: number,
    animPhase: number,
    attackAnimTimer: number,
    telegraphing: boolean,
    facingLeft: boolean,
    elapsedSeconds: number,
    bossPhase: 1 | 2 | 3 = 1,
    isAirborne = false
  ): void {
    const curSin = Math.sin(animPhase);
    const isAttacking = attackAnimTimer > 0;
    const prev = this.tracked.get(id);

    if (!prev) {
      this.tracked.set(id, {
        prevSin: curSin,
        prevAttacking: isAttacking,
        prevSlamWindup: telegraphing,
        lastSeenTime: elapsedSeconds,
        lastPhase: bossPhase,
        wasAirborne: isAirborne
      });
      return;
    }

    const dir = facingLeft ? -1 : 1;
    if (prev.lastPhase !== undefined && bossPhase > prev.lastPhase) {
      this.emitColossusArmorShed(worldX, groundY, bossPhase === 3);
    }
    if (!prev.wasAirborne && isAirborne) {
      this.emitColossusStep(worldX, groundY, dir);
    }
    if (
      !isAttacking &&
      !telegraphing &&
      !isAirborne &&
      prev.prevSin * curSin <= 0 &&
      Math.abs(prev.prevSin - curSin) > 0.02
    ) {
      this.emitColossusStep(worldX, groundY, dir);
    }
    if (!prev.prevAttacking && isAttacking) {
      this.emitColossusSlam(worldX + dir * 10, groundY);
    }

    prev.prevSin = curSin;
    prev.prevAttacking = isAttacking;
    prev.prevSlamWindup = telegraphing;
    prev.lastSeenTime = elapsedSeconds;
    prev.lastPhase = bossPhase;
    prev.wasAirborne = isAirborne;
  }

  observeLeechBurstZones(zones: readonly HazardZoneState[]): void {
    const seen = new Set<string>();
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (z.kind !== 'leech_burst') continue;
      const key = `${Math.round(z.x)}:${Math.round(z.y)}:${z.radius}`;
      seen.add(key);
      this.trackedLeechZones.set(key, {
        x: z.x,
        y: z.y,
        radius: z.radius,
        lastTimer: z.telegraphTimer
      });
    }

    for (const [key, prev] of this.trackedLeechZones) {
      if (seen.has(key)) continue;
      this.trackedLeechZones.delete(key);
      // Solo estalla si expiró naturalmente (no si un Jefe limpió la zona antes de detonar)
      if (prev.lastTimer <= LEECH_DETONATE_THRESHOLD_SECONDS) {
        this.emitLeechVisceralSporeBurst(prev.x, prev.y, prev.radius);
      }
    }
  }

  emitLeechVisceralSporeBurst(x: number, y: number, radius = 60): void {
    // Destello corto sobre el círculo exacto de daño (0.12s) para confirmar el área que estalló
    this.burstFlashes.push({ x, y, radius, life: 0.12, maxLife: 0.12 });
    // Charco orgánico pixel-art irregular (cero rectángulo tipo ladrillo)
    this.emitOrganicPuddle(x, y);

    // 10 nubes pixeladas en cruz cubriendo el círculo completo de 60px
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + (this.nextRand() - 0.5) * 0.25;
      const dist = radius * (i < 5 ? 0.42 : 0.74) + (this.nextRand() - 0.5) * 8;
      const isCore = i < 5;
      this.pushSpeck({
        x: x + Math.cos(a) * (dist * 0.45),
        y: y + Math.sin(a) * (dist * 0.45),
        groundY: y + radius * 0.7,
        vx: Math.cos(a) * (dist * 1.45),
        vy: Math.sin(a) * (dist * 1.45) - 10,
        gravity: 20,
        size: isCore ? 7 : 6,
        life: 0.52 + this.nextRand() * 0.22,
        maxLife: 0.74,
        color: isCore ? DAWN_PALETTE.crimson : DAWN_PALETTE.sage,
        baseAlpha: isCore ? 0.84 : 0.72,
        isDust: true,
        bounced: false
      });
    }

    // 24 gotas y fragmentos viscerales repartidos dentro del radio real de 60px
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (this.nextRand() - 0.5) * 0.24;
      const spd = 62 + this.nextRand() * (radius * 1.6);
      const isCream = i % 8 === 0;
      const isDark = i % 4 === 1;
      this.pushSpeck({
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * 6,
        groundY: y + Math.sin(a) * (radius * 0.78),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.65 - (28 + this.nextRand() * 52),
        gravity: 280,
        size: isCream ? 2 : i % 3 === 0 ? 3 : 2,
        life: 0.54 + this.nextRand() * 0.28,
        maxLife: 0.82,
        color: isCream ? DAWN_PALETTE.cream : isDark ? DAWN_PALETTE.void : DAWN_PALETTE.crimson,
        baseAlpha: isCream ? 0.96 : 0.94,
        isDust: false,
        bounced: false,
        leavesSplat: i % 2 === 0 && !isCream
      });
    }

    // 6 esporas flotantes brillantes subiendo lentamente
    for (let i = 0; i < 6; i++) {
      const a = this.nextRand() * Math.PI * 2;
      this.pushSpeck({
        x: x + Math.cos(a) * 18,
        y: y - 6,
        groundY: y + 10,
        vx: Math.cos(a) * (18 + this.nextRand() * 28),
        vy: -(24 + this.nextRand() * 34),
        gravity: 24,
        size: 2,
        life: 0.62 + this.nextRand() * 0.24,
        maxLife: 0.86,
        color: i % 2 === 0 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson,
        baseAlpha: 0.9,
        isDust: false,
        bounced: false
      });
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    if (this.splats.length === 0 && this.specks.length === 0 && this.burstFlashes.length === 0) {
      return;
    }
    ctx.save();

    // 0. Destello seco del círculo exacto de explosión al detonar (0.12s)
    for (let i = 0; i < this.burstFlashes.length; i++) {
      const bf = this.burstFlashes[i];
      const t = Math.max(0, bf.life / bf.maxLife);
      const bx = Math.round(bf.x - camX);
      const by = Math.round(bf.y - camY);
      ctx.globalAlpha = 0.42 * t;
      ctx.fillStyle = t > 0.55 ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson;
      ctx.beginPath();
      ctx.arc(bx, by, bf.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.9 * t;
      ctx.fillStyle = DAWN_PALETTE.cream;
      for (let d = 0; d < 32; d++) {
        const a = (d / 32) * Math.PI * 2;
        ctx.fillRect(
          Math.round(bx + Math.cos(a) * bf.radius) - 1,
          Math.round(by + Math.sin(a) * bf.radius) - 1,
          3,
          3
        );
      }
    }

    // 1. Manchas pixeladas de icor/vísceras que quedan en el suelo tras el estallido
    for (let i = 0; i < this.splats.length; i++) {
      const sp = this.splats[i];
      const t = Math.max(0, sp.life / sp.maxLife);
      ctx.globalAlpha = sp.baseAlpha * Math.min(1, t * 1.4);
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(sp.x - camX), Math.round(sp.y - camY), sp.w, sp.h);
    }

    // 2. Polvo/esporas en cruz y terrones/gotas pixeladas
    for (let i = 0; i < this.specks.length; i++) {
      const p = this.specks[i];
      const t = Math.max(0, p.life / p.maxLife);
      const rx = Math.round(p.x - camX);
      const ry = Math.round(p.y - camY);
      ctx.fillStyle = p.color;

      if (p.isDust) {
        // Nube pixelada en cruz (3x3 / 4x4) sin bordes suaves ni auras circulares
        ctx.globalAlpha = p.baseAlpha * t * t;
        const s = Math.max(2, Math.round(p.size * (t > 0.45 ? 1 : 0.65)));
        ctx.fillRect(rx, ry, s, s);
        if (s >= 3) {
          ctx.fillRect(rx - 1, ry + 1, s + 2, s - 2);
          ctx.fillRect(rx + 1, ry - 1, s - 2, s + 2);
        }
      } else {
        ctx.globalAlpha = p.baseAlpha * Math.min(1, t * 1.35);
        ctx.fillRect(rx, ry, p.size, p.size);
      }
    }

    ctx.restore();
  }

  step(dt: number, elapsedSeconds: number): void {
    let sw = 0;
    for (let i = 0; i < this.specks.length; i++) {
      const p = this.specks[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.isDust) {
        p.vx *= 1 - Math.min(0.65, dt * 4.2);
      } else if (p.y > p.groundY) {
        p.y = p.groundY;
        if (!p.bounced && p.vy > 18) {
          p.bounced = true;
          if (p.leavesSplat) {
            this.pushSplat({
              x: p.x - 1,
              y: p.groundY - 1,
              w: p.size >= 3 ? 5 : 3,
              h: p.size >= 3 ? 3 : 2,
              life: 1.35,
              maxLife: 1.35,
              color: p.color,
              baseAlpha: 0.78
            });
          }
          p.vy = -p.vy * 0.34;
          p.vx *= 0.62;
        } else {
          p.vy = 0;
          p.vx *= 0.72;
        }
      }
      this.specks[sw++] = p;
    }
    this.specks.length = sw;

    let spw = 0;
    for (let i = 0; i < this.splats.length; i++) {
      const sp = this.splats[i];
      sp.life -= dt;
      if (sp.life <= 0) continue;
      this.splats[spw++] = sp;
    }
    this.splats.length = spw;

    let bfw = 0;
    for (let i = 0; i < this.burstFlashes.length; i++) {
      const bf = this.burstFlashes[i];
      bf.life -= dt;
      if (bf.life <= 0) continue;
      this.burstFlashes[bfw++] = bf;
    }
    this.burstFlashes.length = bfw;

    for (const [id, st] of this.tracked) {
      if (elapsedSeconds - st.lastSeenTime > PRUNE_AFTER_SECONDS) {
        this.tracked.delete(id);
      }
    }
  }

  reset(): void {
    this.specks.length = 0;
    this.splats.length = 0;
    this.burstFlashes.length = 0;
    this.tracked.clear();
    this.trackedLeechZones.clear();
    this.lastTime = null;
  }

  private pushSplat(splat: GroundSplat): void {
    if (this.splats.length >= MAX_SPLATS) {
      this.splats.shift();
    }
    this.splats.push(splat);
  }

  private emitOrganicPuddle(x: number, y: number): void {
    for (let i = 0; i < ORGANIC_PUDDLE_CELLS.length; i++) {
      const [ox, oy, w, h, color, baseAlpha] = ORGANIC_PUDDLE_CELLS[i];
      this.pushSplat({ x: x + ox, y: y + oy, w, h, life: 1.55, maxLife: 1.55, color, baseAlpha });
    }
  }

  private nextRand(): number {
    this.emitSeq += 1;
    return hash01(this.emitSeq);
  }

  private pushSpeck(speck: GroundSpeck): void {
    if (this.specks.length >= MAX_SPECKS) {
      this.specks.shift();
    }
    this.specks.push(speck);
  }

  private emitHoundTrail(x: number, groundY: number, dir: number): void {
    // 2 nubecitas bajas de polvo pixelado que quedan atrás
    for (let i = 0; i < 2; i++) {
      const r = this.nextRand();
      this.pushSpeck({
        x: x + (r - 0.5) * 6,
        y: groundY - 2 - this.nextRand() * 2,
        groundY,
        vx: -dir * (24 + r * 30),
        vy: -(16 + this.nextRand() * 20),
        gravity: 40,
        size: i === 0 ? 3 : 2,
        life: 0.3 + this.nextRand() * 0.14,
        maxLife: 0.44,
        color: DAWN_PALETTE.sage,
        baseAlpha: 0.65,
        isDust: true,
        bounced: false
      });
    }
    // 3 piedritas/tierra que saltan hacia atrás y dan un mini rebote visible al caer
    for (let i = 0; i < 3; i++) {
      const r = this.nextRand();
      const isCream = i === 0;
      this.pushSpeck({
        x: x + (r - 0.5) * 6,
        y: groundY - 1,
        groundY,
        vx: -dir * (38 + r * 48),
        vy: -(34 + this.nextRand() * 24),
        gravity: 310,
        size: i === 2 ? 1 : 2,
        life: 0.44 + this.nextRand() * 0.14,
        maxLife: 0.58,
        color: isCream ? DAWN_PALETTE.cream : i === 1 ? DAWN_PALETTE.void : DAWN_PALETTE.sage,
        baseAlpha: isCream ? 0.88 : 0.82,
        isDust: false,
        bounced: false
      });
    }
  }

  private emitHeavyStep(
    x: number,
    groundY: number,
    dustCount: number,
    clodCount: number,
    isBrute: boolean
  ): void {
    // Nubes bajas de polvo que se abren lateralmente (rasas al suelo)
    for (let i = 0; i < dustCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (8 + r * 10),
        y: groundY - 2,
        groundY,
        vx: side * (22 + r * (isBrute ? 34 : 24)),
        vy: -(10 + this.nextRand() * (isBrute ? 18 : 12)),
        gravity: 30,
        size: isBrute ? 4 : 3,
        life: 0.34 + this.nextRand() * 0.14,
        maxLife: 0.48,
        color: DAWN_PALETTE.sage,
        baseAlpha: isBrute ? 0.64 : 0.55,
        isDust: true,
        bounced: false
      });
    }
    // Terrones de tierra y piedritas que saltan a ambos lados con rebote
    for (let i = 0; i < clodCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (7 + r * 12),
        y: groundY - 1,
        groundY,
        vx: side * (24 + r * (isBrute ? 52 : 34)),
        vy: -(28 + this.nextRand() * (isBrute ? 48 : 30)),
        gravity: 270,
        size: r > 0.5 ? 2 : 1,
        life: 0.38 + this.nextRand() * 0.16,
        maxLife: 0.54,
        color:
          i === clodCount - 1
            ? DAWN_PALETTE.cream
            : r > 0.42
              ? DAWN_PALETTE.void
              : DAWN_PALETTE.sage,
        baseAlpha: 0.9,
        isDust: false,
        bounced: false
      });
    }
  }

  private emitShieldPlant(x: number, groundY: number, dir: number): void {
    // 6 nubes densas y bajas de polvo pixelado (escudo pesado y sólido clavándose en tierra)
    for (let i = 0; i < 6; i++) {
      const spread = (i - 2.5) * 0.68;
      const r = this.nextRand();
      const isCream = i === 2 || i === 3;
      this.pushSpeck({
        x: x + dir * (2 + r * 6) + spread * 4,
        y: groundY - 2 - (isCream ? 1 : 0),
        groundY,
        vx: dir * (24 + r * 42) + spread * 38,
        vy: -(12 + this.nextRand() * 24),
        gravity: 34,
        size: isCream ? 5 : 4,
        life: 0.44 + this.nextRand() * 0.18,
        maxLife: 0.62,
        color: isCream ? DAWN_PALETTE.cream : DAWN_PALETTE.sage,
        baseAlpha: isCream ? 0.58 : 0.72,
        isDust: true,
        bounced: false
      });
    }
    // 12 terrones y piedras pesadas que saltan fuerte y rebotan al impactar el escudo
    for (let i = 0; i < 12; i++) {
      const r = this.nextRand();
      const spread = (i - 5.5) * 0.36;
      const isBig = i % 3 === 0;
      this.pushSpeck({
        x: x + dir * (1 + r * 5) + spread * 6,
        y: groundY - 1,
        groundY,
        vx: dir * (28 + r * 64) + spread * 62,
        vy: -(36 + this.nextRand() * 52),
        gravity: 295,
        size: isBig ? 3 : 2,
        life: 0.46 + this.nextRand() * 0.2,
        maxLife: 0.66,
        color: i % 3 === 0 ? DAWN_PALETTE.cream : i % 3 === 1 ? DAWN_PALETTE.void : DAWN_PALETTE.sage,
        baseAlpha: 0.94,
        isDust: false,
        bounced: false
      });
    }
  }

  private emitBruteSlam(x: number, groundY: number): void {
    // 4 nubes gruesas de polvo pixelado rasas saliendo a ambos lados
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (10 + r * 14),
        y: groundY - 3,
        groundY,
        vx: side * (36 + r * 52),
        vy: -(14 + this.nextRand() * 26),
        gravity: 36,
        size: 4,
        life: 0.42 + this.nextRand() * 0.16,
        maxLife: 0.58,
        color: i < 2 ? DAWN_PALETTE.sage : DAWN_PALETTE.cream,
        baseAlpha: i < 2 ? 0.68 : 0.46,
        isDust: true,
        bounced: false
      });
    }
    // 10 cascotes y tierra salpicando hacia los costados con rebote
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (8 + r * 16),
        y: groundY - 1,
        groundY,
        vx: side * (38 + r * 72),
        vy: -(38 + this.nextRand() * 62),
        gravity: 280,
        size: r > 0.35 ? 2 : 3,
        life: 0.44 + this.nextRand() * 0.18,
        maxLife: 0.62,
        color:
          i % 3 === 0
            ? DAWN_PALETTE.cream
            : i % 3 === 1
              ? DAWN_PALETTE.void
              : DAWN_PALETTE.sage,
        baseAlpha: 0.94,
        isDust: false,
        bounced: false
      });
    }
  }

  private emitColossusStep(x: number, groundY: number, dir: number): void {
    // 4 nubes bajas y gruesas de polvo pixelado para transmitir peso de Jefe
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (12 + r * 14),
        y: groundY - 2,
        groundY,
        vx: side * (26 + r * 36) - dir * 8,
        vy: -(12 + this.nextRand() * 20),
        gravity: 34,
        size: i < 2 ? 5 : 4,
        life: 0.4 + this.nextRand() * 0.18,
        maxLife: 0.58,
        color: DAWN_PALETTE.sage,
        baseAlpha: 0.68,
        isDust: true,
        bounced: false
      });
    }
    // 8 piedritas/terrón pixelados que saltan y rebotan a ambos lados de cada pisada
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      const isHeavyStone = i % 3 === 0;
      this.pushSpeck({
        x: x + side * (10 + r * 16),
        y: groundY - 1,
        groundY,
        vx: side * (28 + r * 62),
        vy: -(38 + this.nextRand() * 54),
        gravity: 300,
        size: isHeavyStone ? 3 : 2,
        life: 0.48 + this.nextRand() * 0.22,
        maxLife: 0.7,
        color:
          i === 0 || i === 5
            ? DAWN_PALETTE.cream
            : r > 0.42
              ? DAWN_PALETTE.void
              : DAWN_PALETTE.sage,
        baseAlpha: 0.94,
        isDust: false,
        bounced: false
      });
    }
  }

  private emitColossusArmorShed(x: number, groundY: number, heavier: boolean): void {
    // Placas rotas de armadura (#2B3346 / #57705D / #F3D7BF) saltando al romper cada fase
    const plates = heavier ? 22 : 14;
    for (let i = 0; i < plates; i++) {
      const a = (i / plates) * Math.PI * 2 + (this.nextRand() - 0.5) * 0.28;
      const spd = (heavier ? 68 : 48) + this.nextRand() * 88;
      this.pushSpeck({
        x: x + Math.cos(a) * 16,
        y: groundY - 40 + Math.sin(a) * 12,
        groundY: groundY + Math.sin(a) * 14,
        vx: Math.cos(a) * spd,
        vy: -(55 + this.nextRand() * 85),
        gravity: 340,
        size: i % 3 === 0 ? 5 : 4,
        life: 0.72 + this.nextRand() * 0.34,
        maxLife: 1.06,
        color:
          i % 4 === 0
            ? DAWN_PALETTE.cream
            : i % 2 === 0
              ? DAWN_PALETTE.slate
              : DAWN_PALETTE.sage,
        baseAlpha: 0.96,
        isDust: false,
        bounced: false
      });
    }
    this.emitColossusSlam(x, groundY);
  }

  private emitColossusSlam(x: number, groundY: number): void {
    // 8 nubes pesadas rasas + 18 cascotes y piedras grandes en el impacto sísmico
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (12 + r * 20),
        y: groundY - 3,
        groundY,
        vx: side * (40 + r * 72),
        vy: -(16 + this.nextRand() * 30),
        gravity: 38,
        size: i < 4 ? 5 : 4,
        life: 0.5 + this.nextRand() * 0.2,
        maxLife: 0.7,
        color: i < 6 ? DAWN_PALETTE.sage : DAWN_PALETTE.cream,
        baseAlpha: i < 6 ? 0.74 : 0.54,
        isDust: true,
        bounced: false
      });
    }
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const r = this.nextRand();
      this.pushSpeck({
        x: x + side * (8 + r * 22),
        y: groundY - 2,
        groundY,
        vx: side * (36 + r * 92),
        vy: -(52 + this.nextRand() * 76),
        gravity: 315,
        size: i % 4 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
        life: 0.58 + this.nextRand() * 0.26,
        maxLife: 0.84,
        color:
          i % 4 === 0
            ? DAWN_PALETTE.cream
            : i % 2 === 0
              ? DAWN_PALETTE.void
              : DAWN_PALETTE.sage,
        baseAlpha: 0.96,
        isDust: false,
        bounced: false
      });
    }
  }
}

export const enemyGroundVfx = new EnemyGroundVfxSystem();
