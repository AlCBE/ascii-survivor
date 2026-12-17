import {
  BulletState,
  DAWN_PALETTE,
  DEFAULT_GAME_CONFIG,
  EffectiveCombatStats,
  EnemyState,
  GameConfig,
  GameSoundEvent,
  GameState,
  InputState,
  PrimaryWeaponId,
  Rng
} from '../models/game.models';
import { SYNERGY_CATALOG, WEAPON_CATALOG } from './catalog';
import { calculateCombatStats } from './stats-calculator';
import {
  applyUpgradeOption,
  generateUpgradeOptions,
  resolveTomeChestReward
} from './upgrade-system';
import { createEnemyForWave, getSpawnIntervalSeconds } from './wave-spawner';

const PLAYER_RADIUS = 13;
const MAX_ENEMIES = 110;
const MAX_GEMS = 95;
const MAX_PARTICLES = 90;
const MAX_FLOATING_TEXTS = 14;

export class GameEngine {
  private readonly config: GameConfig;
  private readonly rng: Rng;
  private state: GameState;

  constructor(
    config: Partial<GameConfig> = {},
    rng: Rng = { next: () => Math.random() },
    startingWeapon: PrimaryWeaponId = 'revolver'
  ) {
    this.config = { ...DEFAULT_GAME_CONFIG, ...config };
    this.rng = rng;
    this.state = this.createInitialState(startingWeapon);
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  getCombatStats(): EffectiveCombatStats {
    const p = this.state.player;
    return calculateCombatStats(p.weaponId, p.upgrades, this.config.startingHearts);
  }

  reset(startingWeapon: PrimaryWeaponId = 'revolver'): void {
    this.state = this.createInitialState(startingWeapon);
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
    }
  }

  chooseUpgrade(optionId: string): boolean {
    if (this.state.phase !== 'level_up') {
      return false;
    }

    const option = this.state.pendingUpgrades.find((opt) => opt.id === optionId);
    if (!option) {
      return false;
    }

    const unlockedSynergy = applyUpgradeOption(
      this.state.player,
      option,
      this.config.startingHearts
    );
    if (unlockedSynergy) {
      const def = SYNERGY_CATALOG.find((s) => s.id === unlockedSynergy);
      this.state.lastSynergyBanner = def ? `SINERGIA: ${def.name}` : null;
      this.state.synergyBannerTimer = 3.5;
    }

    this.state.pendingUpgrades = [];
    this.state.phase = 'playing';
    return true;
  }

  closeChestModal(): void {
    if (this.state.phase === 'chest') {
      this.state.lastChestReward = null;
      this.state.phase = 'playing';
    }
  }

  step(dt: number, input: InputState): GameSoundEvent[] {
    if (this.state.phase !== 'playing') {
      return [];
    }

    const safeDt = Math.min(0.05, Math.max(0, dt));
    const sounds: GameSoundEvent[] = [];
    const stats = this.getCombatStats();

    this.state.elapsedSeconds += safeDt;
    this.state.remainingSeconds = Math.max(
      0,
      this.config.stageDurationSeconds - this.state.elapsedSeconds
    );

    if (this.state.remainingSeconds <= 0) {
      this.state.phase = 'victory';
      sounds.push('victory');
      return sounds;
    }

    this.updatePlayerMovementAndAim(safeDt, input, stats);
    this.updateWeaponAndReload(safeDt, input, stats, sounds);
    this.updateGhostSummon(safeDt, stats, sounds);
    this.updateSpawning(safeDt);
    this.updateBullets(safeDt, stats, sounds);
    this.updateEnemies(safeDt, stats, sounds);
    this.updateEnemyBullets(safeDt, sounds);
    this.updateGems(safeDt, stats, sounds);
    this.updateChests(sounds);
    this.updateCameraAndEffects(safeDt);

    return sounds;
  }

  private createInitialState(weaponId: PrimaryWeaponId): GameState {
    const weapon = WEAPON_CATALOG[weaponId];
    return {
      phase: 'playing',
      elapsedSeconds: 0,
      remainingSeconds: this.config.stageDurationSeconds,
      cameraX: 0,
      cameraY: 0,
      shakeIntensity: 0,
      player: {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        aimAngle: 0,
        recoil: 0,
        muzzleFlashTimer: 0,
        walkPhase: 0,
        hearts: this.config.startingHearts,
        maxHearts: this.config.startingHearts,
        invulnerableTimer: 0,
        weaponId,
        ammo: weapon.magazineSize,
        maxAmmo: weapon.magazineSize,
        isReloading: false,
        reloadTimer: 0,
        reloadDuration: weapon.reloadTime,
        fireCooldown: 0,
        shotsFired: 0,
        xp: 0,
        xpToNext: 14,
        level: 1,
        kills: 0,
        gold: 0,
        upgrades: {},
        synergies: [],
        ghostAngle: 0,
        ghostCooldown: 0.6
      },
      enemies: [],
      bullets: [],
      enemyBullets: [],
      lightningArcs: [],
      shockwaves: [],
      gems: [],
      chests: [],
      particles: [],
      floatingTexts: [],
      pendingUpgrades: [],
      lastChestReward: null,
      lastSynergyBanner: null,
      synergyBannerTimer: 0,
      spawnTimer: 0.35,
      nextBossAtSeconds: this.config.bossIntervalSeconds,
      nextEntityId: 1
    };
  }

  private updatePlayerMovementAndAim(
    dt: number,
    input: InputState,
    stats: EffectiveCombatStats
  ): void {
    const p = this.state.player;

    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    if (ix === 0 && iy === 0 && (input.analogX || input.analogY)) {
      ix = input.analogX ?? 0;
      iy = input.analogY ?? 0;
      const mag = Math.hypot(ix, iy);
      if (mag > 1) {
        ix /= mag;
        iy /= mag;
      }
    } else if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
    }

    if (input.autoAim) {
      const nearest = this.findNearestEnemy(p.x, p.y, 440);
      if (nearest) {
        p.aimAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      } else if (ix !== 0 || iy !== 0) {
        p.aimAngle = Math.atan2(iy, ix);
      }
    } else {
      p.aimAngle = input.aimAngle;
    }

    const activeFiring = input.firing && !p.isReloading && p.ammo > 0;
    const speedCap = stats.moveSpeed * (activeFiring ? stats.firingMoveFactor : 1);
    const targetVx = ix * speedCap;
    const targetVy = iy * speedCap;

    // Aceleración/frenado suave para sensación fluida sin dureza
    const blend = Math.min(1, dt * (ix !== 0 || iy !== 0 ? 18 : 15));
    p.vx += (targetVx - p.vx) * blend;
    p.vy += (targetVy - p.vy) * blend;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const currentSpeed = Math.hypot(p.vx, p.vy);
    if (currentSpeed > 18) {
      p.walkPhase += dt * (currentSpeed * 0.055);
    }

    if (p.invulnerableTimer > 0) {
      p.invulnerableTimer = Math.max(0, p.invulnerableTimer - dt);
    }
    if (p.recoil > 0) {
      p.recoil = Math.max(0, p.recoil - dt * 28);
    }
    if (p.muzzleFlashTimer > 0) {
      p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    }
  }

  private updateWeaponAndReload(
    dt: number,
    input: InputState,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    p.maxAmmo = stats.magazineSize;
    p.reloadDuration = stats.reloadTime;

    if (p.fireCooldown > 0) {
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    }

    if (input.reloadRequested && !p.isReloading && p.ammo < p.maxAmmo) {
      this.beginReload(stats);
    }

    if (p.isReloading) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.isReloading = false;
        p.reloadTimer = 0;
        p.ammo = p.maxAmmo;
        sounds.push('reload_done');

        if (p.synergies.includes('reload_storm')) {
          this.triggerLightningBurst(p.x, p.y, 3, Math.round(stats.damage * 1.15), sounds);
        }
      }
      return;
    }

    if (!input.firing || p.fireCooldown > 0) {
      return;
    }

    if (p.ammo <= 0) {
      this.beginReload(stats);
      return;
    }

    this.firePlayerWeapon(stats, sounds);
    p.ammo -= 1;
    p.shotsFired += 1;
    p.fireCooldown = stats.fireInterval;

    if (stats.lightningLevel > 0 && p.shotsFired % 3 === 0) {
      this.triggerLightningBurst(
        p.x,
        p.y,
        1 + stats.lightningLevel,
        Math.round(stats.damage * (0.7 + stats.lightningLevel * 0.2)),
        sounds
      );
    }

    if (p.ammo <= 0) {
      this.beginReload(stats);
    }
  }

  private beginReload(stats: EffectiveCombatStats): void {
    const p = this.state.player;
    p.isReloading = true;
    p.reloadDuration = stats.reloadTime;
    p.reloadTimer = stats.reloadTime;
  }

  private firePlayerWeapon(stats: EffectiveCombatStats, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    const def = WEAPON_CATALOG[p.weaponId];
    const count = stats.projectilesPerShot;
    const muzzleDist = 20;
    const startX = p.x + Math.cos(p.aimAngle) * muzzleDist;
    const startY = p.y + Math.sin(p.aimAngle) * muzzleDist;

    for (let i = 0; i < count; i++) {
      const fan = count === 1 ? 0 : (i / (count - 1) - 0.5) * stats.spreadRad;
      const jitter = (this.rng.next() - 0.5) * (stats.spreadRad * 0.25);
      const angle = p.aimAngle + fan + jitter;

      this.state.bullets.push({
        id: this.state.nextEntityId++,
        x: startX,
        y: startY,
        prevX: p.x,
        prevY: p.y,
        vx: Math.cos(angle) * stats.bulletSpeed,
        vy: Math.sin(angle) * stats.bulletSpeed,
        radius: stats.bulletRadius,
        damage: stats.damage,
        life: 1.15,
        pierce: stats.pierce,
        bouncesLeft: stats.bounces,
        knockback: stats.knockback,
        fromGhost: false,
        hitEnemyIds: []
      });
    }

    p.recoil = Math.min(7, 3 + def.shakeAmount * 0.7);
    p.muzzleFlashTimer = 0.055;
    this.addShake(def.shakeAmount);
    sounds.push('shoot');
  }

  private updateGhostSummon(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    if (stats.ghostLevel <= 0) {
      return;
    }

    p.ghostAngle += dt * 2.4;
    p.ghostCooldown -= dt;
    if (p.ghostCooldown > 0 || this.state.enemies.length === 0) {
      return;
    }

    const gx = p.x + Math.cos(p.ghostAngle) * 52;
    const gy = p.y + Math.sin(p.ghostAngle) * 52;
    const target = this.findNearestEnemy(gx, gy, 380);
    if (!target) {
      return;
    }

    const hasSynergy = p.synergies.includes('phantom_barrage');
    const shots = hasSynergy ? 2 : 1;
    const baseAngle = Math.atan2(target.y - gy, target.x - gx);

    for (let i = 0; i < shots; i++) {
      const angle = baseAngle + (shots === 2 ? (i === 0 ? -0.1 : 0.1) : 0);
      this.state.bullets.push({
        id: this.state.nextEntityId++,
        x: gx,
        y: gy,
        prevX: gx,
        prevY: gy,
        vx: Math.cos(angle) * 520,
        vy: Math.sin(angle) * 520,
        radius: 4.5,
        damage: Math.round(stats.damage * (0.55 + stats.ghostLevel * 0.18)),
        life: 0.9,
        pierce: 1,
        bouncesLeft: 0,
        knockback: 8,
        fromGhost: true,
        hitEnemyIds: []
      });
    }

    p.ghostCooldown = Math.max(0.25, (1.15 - stats.ghostLevel * 0.15) * (hasSynergy ? 0.55 : 1));
    sounds.push('shoot');
  }

  private updateSpawning(dt: number): void {
    const p = this.state.player;

    if (this.state.elapsedSeconds >= this.state.nextBossAtSeconds) {
      this.state.nextBossAtSeconds += this.config.bossIntervalSeconds;
      this.state.enemies.push(
        createEnemyForWave(
          this.state.nextEntityId++,
          this.state.elapsedSeconds,
          p.x,
          p.y,
          p.level,
          this.rng,
          true
        )
      );
    }

    this.state.spawnTimer -= dt;
    if (this.state.spawnTimer > 0 || this.state.enemies.length >= MAX_ENEMIES) {
      return;
    }

    const batchSize =
      this.state.elapsedSeconds > 150 ? 3 : this.state.elapsedSeconds > 50 ? 2 : 1;
    for (let i = 0; i < batchSize; i++) {
      this.state.enemies.push(
        createEnemyForWave(
          this.state.nextEntityId++,
          this.state.elapsedSeconds,
          p.x,
          p.y,
          p.level,
          this.rng,
          false
        )
      );
    }

    this.state.spawnTimer = getSpawnIntervalSeconds(this.state.elapsedSeconds);
  }

  private updateBullets(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const bullets = this.state.bullets;
    let writeIdx = 0;

    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      b.life -= dt;
      if (b.life <= 0) {
        continue;
      }

      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let alive = true;
      for (let j = 0; j < this.state.enemies.length; j++) {
        const enemy = this.state.enemies[j];
        if (enemy.hp <= 0 || b.hitEnemyIds.includes(enemy.id)) {
          continue;
        }

        const dx = enemy.x - b.x;
        const dy = enemy.y - b.y;
        const hitDist = enemy.radius + b.radius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          this.applyBulletHit(enemy, b, stats, sounds);
          b.hitEnemyIds.push(enemy.id);

          if (b.bouncesLeft > 0) {
            const nextTarget = this.findNearestEnemy(enemy.x, enemy.y, 260, b.hitEnemyIds);
            if (nextTarget) {
              b.bouncesLeft -= 1;
              const speed = Math.hypot(b.vx, b.vy);
              const angle = Math.atan2(nextTarget.y - b.y, nextTarget.x - b.x);
              b.vx = Math.cos(angle) * speed;
              b.vy = Math.sin(angle) * speed;
              continue;
            }
          }

          b.pierce -= 1;
          if (b.pierce <= 0) {
            alive = false;
            break;
          }
        }
      }

      if (alive) {
        bullets[writeIdx++] = b;
      }
    }

    bullets.length = writeIdx;
  }

  private applyBulletHit(
    enemy: EnemyState,
    bullet: BulletState,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    enemy.hp -= bullet.damage;
    enemy.hitFlashTimer = 0.085;

    if (stats.frostLevel > 0) {
      enemy.chillTimer = Math.max(enemy.chillTimer, 1.8 + stats.frostLevel * 0.7);
    }

    const kbFactor = enemy.isBoss ? 0.18 : enemy.kind === 'brute' ? 0.45 : 1;
    const speed = Math.hypot(bullet.vx, bullet.vy) || 1;
    enemy.x += (bullet.vx / speed) * bullet.knockback * kbFactor;
    enemy.y += (bullet.vy / speed) * bullet.knockback * kbFactor;

    this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 4, `${bullet.damage}`, DAWN_PALETTE.cream);
    this.spawnParticles(bullet.x, bullet.y, DAWN_PALETTE.cream, 3, 95);

    if (!sounds.includes('hit')) {
      sounds.push('hit');
    }
  }

  private updateEnemies(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const enemies = this.state.enemies;

    // 1. Separación suave entre enemigos (evita apilamiento en 1 píxel)
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.hp <= 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.radius + b.radius) * 0.85;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.01 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const push = ((minDist - d) / minDist) * 75 * dt;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // 2. Movimiento, ataques enemigos y bajas
    let writeIdx = 0;
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (enemy.hp <= 0) {
        this.handleEnemyKilled(enemy, stats, sounds);
        continue;
      }

      enemy.animPhase += dt * 6;
      if (enemy.hitFlashTimer > 0) enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      if (enemy.chillTimer > 0) enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);

      const chillFactor = enemy.chillTimer > 0 ? 0.55 : 1;
      const toPx = p.x - enemy.x;
      const toPy = p.y - enemy.y;
      const dist = Math.hypot(toPx, toPy) || 1;

      if (enemy.isBoss) {
        this.updateBossBehavior(enemy, dt, toPx / dist, toPy / dist, chillFactor);
      } else {
        enemy.x += (toPx / dist) * enemy.speed * chillFactor * dt;
        enemy.y += (toPy / dist) * enemy.speed * chillFactor * dt;

        if ((enemy.kind === 'eyebat' || enemy.kind === 'cultist') && dist < 390) {
          enemy.shootTimer -= dt;
          if (enemy.shootTimer <= 0) {
            const orbSpeed = enemy.kind === 'eyebat' ? 190 : 165;
            this.state.enemyBullets.push({
              id: this.state.nextEntityId++,
              x: enemy.x,
              y: enemy.y,
              vx: (toPx / dist) * orbSpeed,
              vy: (toPy / dist) * orbSpeed,
              radius: 6,
              life: 3.0
            });
            enemy.shootTimer = enemy.kind === 'eyebat' ? 3.8 : 3.0;
          }
        }
      }

      const touchDist = enemy.radius + PLAYER_RADIUS;
      if (toPx * toPx + toPy * toPy <= touchDist * touchDist) {
        this.damagePlayer(sounds);
      }

      enemies[writeIdx++] = enemy;
    }

    enemies.length = writeIdx;
  }

  private updateBossBehavior(
    boss: EnemyState,
    dt: number,
    nx: number,
    ny: number,
    chillFactor: number
  ): void {
    if (boss.telegraphTimer > 0) {
      boss.telegraphTimer -= dt;
      if (boss.telegraphTimer <= 0) {
        boss.vx = boss.dashDirX * 360;
        boss.vy = boss.dashDirY * 360;
        boss.dashTimer = 0.55;
      }
      return;
    }

    if (boss.vx !== 0 || boss.vy !== 0) {
      boss.x += boss.vx * dt;
      boss.y += boss.vy * dt;
      boss.dashTimer -= dt;
      if (boss.dashTimer <= 0) {
        boss.vx = 0;
        boss.vy = 0;
        boss.dashTimer = 3.5;
      }
      return;
    }

    boss.x += nx * boss.speed * chillFactor * dt;
    boss.y += ny * boss.speed * chillFactor * dt;
    boss.dashTimer -= dt;

    if (boss.dashTimer <= 0) {
      boss.dashDirX = nx;
      boss.dashDirY = ny;
      boss.telegraphTimer = 0.75;
    }
  }

  private updateEnemyBullets(dt: number, sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    const list = this.state.enemyBullets;
    let writeIdx = 0;

    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      b.life -= dt;
      if (b.life <= 0) continue;

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const dx = p.x - b.x;
      const dy = p.y - b.y;
      const hitDist = PLAYER_RADIUS + b.radius;
      if (dx * dx + dy * dy <= hitDist * hitDist) {
        this.damagePlayer(sounds);
        continue;
      }

      list[writeIdx++] = b;
    }

    list.length = writeIdx;
  }

  private damagePlayer(sounds: GameSoundEvent[]): void {
    const p = this.state.player;
    if (p.invulnerableTimer > 0 || this.state.phase !== 'playing') {
      return;
    }

    p.hearts = Math.max(0, p.hearts - 1);
    p.invulnerableTimer = 1.15;
    this.addShake(8);
    this.state.shockwaves.push({
      x: p.x,
      y: p.y,
      radius: 16,
      maxRadius: 110,
      color: DAWN_PALETTE.crimson,
      life: 0.28,
      maxLife: 0.28
    });

    // Onda defensiva que empuja enemigos cercanos al recibir daño
    for (const enemy of this.state.enemies) {
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 130) {
        enemy.x += (dx / d) * 65;
        enemy.y += (dy / d) * 65;
      }
    }

    sounds.push('hurt');
    if (p.hearts <= 0) {
      this.state.phase = 'game_over';
      sounds.push('game_over');
    }
  }

  private handleEnemyKilled(
    enemy: EnemyState,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    p.kills += 1;
    p.gold += enemy.isBoss ? 30 : this.rng.next() < 0.3 ? 3 : 0;

    this.spawnParticles(enemy.x, enemy.y, DAWN_PALETTE.crimson, enemy.isBoss ? 14 : 6, 130);

    if (stats.blastLevel > 0) {
      const shatterBonus = enemy.chillTimer > 0 && p.synergies.includes('frost_shatter');
      const radius = (68 + stats.blastLevel * 18) * (shatterBonus ? 1.6 : 1);
      const blastDmg = Math.round(stats.damage * (0.55 + stats.blastLevel * 0.22) * (shatterBonus ? 1.6 : 1));

      this.state.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 10,
        maxRadius: radius,
        color: shatterBonus ? DAWN_PALETTE.cream : DAWN_PALETTE.crimson,
        life: 0.24,
        maxLife: 0.24
      });

      const rSq = radius * radius;
      for (const other of this.state.enemies) {
        if (other.id === enemy.id || other.hp <= 0) continue;
        const dx = other.x - enemy.x;
        const dy = other.y - enemy.y;
        if (dx * dx + dy * dy <= rSq) {
          other.hp -= blastDmg;
          other.hitFlashTimer = 0.08;
        }
      }

      this.addShake(3.2);
      if (!sounds.includes('blast')) sounds.push('blast');
    }

    if (enemy.isBoss) {
      this.state.chests.push({ id: this.state.nextEntityId++, x: enemy.x, y: enemy.y });
      return;
    }

    this.state.gems.push({
      id: this.state.nextEntityId++,
      x: enemy.x,
      y: enemy.y,
      value: enemy.xpValue,
      large: enemy.xpValue >= 15,
      magnetized: false
    });

    if (this.state.gems.length > MAX_GEMS) {
      const merged = this.state.gems.splice(0, 18);
      const sum = merged.reduce((acc, g) => acc + g.value, 0);
      const last = merged[merged.length - 1];
      this.state.gems.push({
        id: this.state.nextEntityId++,
        x: last.x,
        y: last.y,
        value: sum,
        large: true,
        magnetized: false
      });
    }
  }

  private triggerLightningBurst(
    originX: number,
    originY: number,
    bolts: number,
    damage: number,
    sounds: GameSoundEvent[]
  ): void {
    const hitIds: number[] = [];
    let fromX = originX;
    let fromY = originY;

    for (let i = 0; i < bolts; i++) {
      const target = this.findNearestEnemy(fromX, fromY, 340, hitIds);
      if (!target) break;

      hitIds.push(target.id);
      target.hp -= damage;
      target.hitFlashTimer = 0.1;
      this.spawnFloatingText(target.x, target.y - target.radius - 6, `⚡${damage}`, DAWN_PALETTE.cream);
      this.state.lightningArcs.push({
        x1: fromX,
        y1: fromY,
        x2: target.x,
        y2: target.y,
        life: 0.18,
        maxLife: 0.18
      });
      fromX = target.x;
      fromY = target.y;
    }

    if (hitIds.length > 0) {
      this.addShake(2.2);
      if (!sounds.includes('lightning')) sounds.push('lightning');
    }
  }

  private updateGems(
    dt: number,
    stats: EffectiveCombatStats,
    sounds: GameSoundEvent[]
  ): void {
    const p = this.state.player;
    const gems = this.state.gems;
    const magnetSq = stats.magnetRadius * stats.magnetRadius;
    const pickupSq = (PLAYER_RADIUS + 10) * (PLAYER_RADIUS + 10);
    let writeIdx = 0;

    for (let i = 0; i < gems.length; i++) {
      const gem = gems[i];
      const dx = p.x - gem.x;
      const dy = p.y - gem.y;
      const dSq = dx * dx + dy * dy;

      if (dSq <= magnetSq) {
        gem.magnetized = true;
      }

      if (gem.magnetized) {
        const d = Math.sqrt(dSq) || 1;
        gem.x += (dx / d) * 420 * dt;
        gem.y += (dy / d) * 420 * dt;
      }

      if (dSq <= pickupSq) {
        p.xp += gem.value;
        if (!sounds.includes('gem')) sounds.push('gem');
        continue;
      }

      gems[writeIdx++] = gem;
    }

    gems.length = writeIdx;

    if (p.xp >= p.xpToNext && this.state.phase === 'playing') {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = Math.round(14 + p.level * 12 + p.level * p.level * 1.5);
      this.state.pendingUpgrades = generateUpgradeOptions(p, this.rng);
      this.state.phase = 'level_up';
      sounds.push('level_up');
    }
  }

  private updateChests(sounds: GameSoundEvent[]): void {
    if (this.state.phase !== 'playing') return;

    const p = this.state.player;
    const chests = this.state.chests;
    let writeIdx = 0;

    for (let i = 0; i < chests.length; i++) {
      const c = chests[i];
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      if (dx * dx + dy * dy <= 34 * 34 && this.state.phase === 'playing') {
        this.state.lastChestReward = resolveTomeChestReward(
          p,
          this.rng,
          this.config.startingHearts
        );
        this.state.phase = 'chest';
        sounds.push('chest');
        continue;
      }
      chests[writeIdx++] = c;
    }

    chests.length = writeIdx;
  }

  private updateCameraAndEffects(dt: number): void {
    const p = this.state.player;
    // Cámara con seguimiento suave (lerp) + ligero look-ahead hacia donde apuntás
    const targetCamX = p.x + Math.cos(p.aimAngle) * 34;
    const targetCamY = p.y + Math.sin(p.aimAngle) * 34;
    const camBlend = Math.min(1, dt * 8.5);
    this.state.cameraX += (targetCamX - this.state.cameraX) * camBlend;
    this.state.cameraY += (targetCamY - this.state.cameraY) * camBlend;

    if (this.state.shakeIntensity > 0) {
      this.state.shakeIntensity = Math.max(0, this.state.shakeIntensity - dt * 26);
    }

    if (this.state.synergyBannerTimer > 0) {
      this.state.synergyBannerTimer = Math.max(0, this.state.synergyBannerTimer - dt);
      if (this.state.synergyBannerTimer <= 0) {
        this.state.lastSynergyBanner = null;
      }
    }

    this.compactParticles(dt);
    this.compactFloatingTexts(dt);
    this.compactLightningArcs(dt);
    this.compactShockwaves(dt);
  }

  private compactParticles(dt: number): void {
    const arr = this.state.particles;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const pt = arr[i];
      pt.life -= dt;
      if (pt.life <= 0) continue;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      arr[w++] = pt;
    }
    arr.length = w;
  }

  private compactFloatingTexts(dt: number): void {
    const arr = this.state.floatingTexts;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const t = arr[i];
      t.life -= dt;
      if (t.life <= 0) continue;
      t.y -= 32 * dt;
      arr[w++] = t;
    }
    arr.length = w;
  }

  private compactLightningArcs(dt: number): void {
    const arr = this.state.lightningArcs;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const arc = arr[i];
      arc.life -= dt;
      if (arc.life > 0) arr[w++] = arc;
    }
    arr.length = w;
  }

  private compactShockwaves(dt: number): void {
    const arr = this.state.shockwaves;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const sw = arr[i];
      sw.life -= dt;
      if (sw.life <= 0) continue;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = sw.maxRadius * progress;
      arr[w++] = sw;
    }
    arr.length = w;
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxRange: number,
    excludeIds: readonly number[] = []
  ): EnemyState | null {
    let best: EnemyState | null = null;
    let bestDistSq = maxRange * maxRange;

    for (let i = 0; i < this.state.enemies.length; i++) {
      const e = this.state.enemies[i];
      if (e.hp <= 0 || excludeIds.includes(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }

    return best;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number): void {
    for (let i = 0; i < count; i++) {
      if (this.state.particles.length >= MAX_PARTICLES) break;
      const angle = this.rng.next() * Math.PI * 2;
      const speed = 35 + this.rng.next() * maxSpeed;
      const life = 0.2 + this.rng.next() * 0.22;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 2.5 + this.rng.next() * 2.5,
        life,
        maxLife: life
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    if (this.state.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      this.state.floatingTexts.shift();
    }
    this.state.floatingTexts.push({ x, y, text, color, life: 0.42, maxLife: 0.42 });
  }

  private addShake(amount: number): void {
    this.state.shakeIntensity = Math.min(10, Math.max(this.state.shakeIntensity, amount));
  }
}
