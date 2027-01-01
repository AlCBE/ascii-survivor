import {
  DAWN_PALETTE,
  EclipseForm,
  EffectiveCombatStats,
  EnemyState,
  GameSoundEvent,
  GameState,
  InputState,
  Rng,
  UpgradeId
} from '../models/game.models';
import { applyBurn } from './bullet-collision-system';
import { WEAPON_CATALOG } from './catalog';
import { BALANCE_LIMITS, calculateElementalDamage } from './combat-balance';
import { applyEclipseBulletEffects } from './eclipse-hero-system';
import { addShake, pushPlayerBullet, spawnFloatingText, spawnParticles } from './engine-effects';
import {
  computeLightningDamage,
  LightningExplosionFn,
  triggerLightningBurst
} from './lightning-system';

function hasUpgrade(state: GameState, id: UpgradeId): boolean {
  return (state.player.upgrades[id] ?? 0) > 0;
}

export function updateWeaponAndReload(
  state: GameState,
  rng: Rng,
  dt: number,
  input: InputState,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn
): void {
  const p = state.player;
  p.maxAmmo = stats.magazineSize;
  p.reloadDuration = stats.reloadTime;

  if (p.fireCooldown > 0) {
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  }

  if (input.reloadRequested && !p.isReloading && p.ammo < p.maxAmmo) {
    beginReload(state, stats);
  }

  if (p.isReloading) {
    p.reloadTimer -= dt;
    if (p.reloadTimer <= 0) {
      completeReload(state, rng, stats, sounds, triggerExplosion);
    }
    return;
  }

  if (!input.firing || p.fireCooldown > 0) {
    return;
  }

  if (p.ammo <= 0) {
    beginReload(state, stats);
    return;
  }

  const isLastBullet = p.ammo === 1;
  firePlayerWeapon(state, rng, stats, isLastBullet, sounds, triggerExplosion);
  p.ammo -= 1;
  p.shotsFired += 1;
  p.fireCooldown = stats.fireInterval;

  if (p.empoweredMagShots > 0) {
    p.empoweredMagShots -= 1;
  }

  if (hasUpgrade(state, 'fireball') && p.shotsFired % 4 === 0 && p.fireballCooldown <= 0) {
    fireFireball(state, stats, sounds);
  }

  if (p.ammo <= 0) {
    if (p.weaponId === 'crossbow') {
      spawnCrossbowVortex(state);
    }
    if (hasUpgrade(state, 'ice_shards')) {
      fireIceShards(state, stats);
    }
    if (p.synergies.includes('lightning_drum')) {
      fireLightningDrumBurst(state, rng, stats, sounds);
    }
    beginReload(state, stats);
  }
}

function beginReload(state: GameState, stats: EffectiveCombatStats): void {
  const p = state.player;
  p.isReloading = true;
  p.reloadDuration = stats.reloadTime;
  p.reloadTimer = stats.reloadTime;
}

function completeReload(
  state: GameState,
  rng: Rng,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn
): void {
  const p = state.player;
  p.isReloading = false;
  p.reloadTimer = 0;
  p.ammo = p.maxAmmo;
  p.reloadsCompleted += 1;
  sounds.push('reload_done');

  if (hasUpgrade(state, 'fresh_clip')) {
    p.freshClipTimer = 1.5;
  }

  // Pasivas únicas de arma activas desde el segundo 0
  if (p.weaponId === 'revolver' && p.reloadsCompleted % 4 === 0) {
    p.empoweredMagShots = p.maxAmmo;
    p.aceIgnitionTimer = 1.25;
    addShake(state, 3.2);
    spawnParticles(state, rng, p.x, p.y, DAWN_PALETTE.crimson, 8, 130);
    spawnFloatingText(state, p.x, p.y - 24, '* AS CARGADO', DAWN_PALETTE.cream);
  } else if (p.weaponId === 'shotgun') {
    triggerShotgunFireWave(state, stats, sounds);
  }

  if (p.synergies.includes('reload_storm')) {
    p.generatorTimer = 2.0;
    const dmg = computeLightningDamage(state, stats, 1.05);
    triggerLightningBurst(state, rng, p.x, p.y, 4, dmg, stats, sounds, triggerExplosion);
  }
}

function triggerShotgunFireWave(
  state: GameState,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
): void {
  const p = state.player;
  const radius = BALANCE_LIMITS.SHOTGUN_WAVE_RADIUS;
  const waveDmg = Math.round(
    calculateElementalDamage(18, stats.totalShotDamage, 0.12, 14) * stats.elementalDamageMultiplier
  );
  // Cap de 2 huracanes simultáneos para mantener 60-120 FPS en builds de recarga ultrarrápida
  const hurricaneIndices: number[] = [];
  for (let i = 0; i < state.shockwaves.length; i++) {
    if (state.shockwaves[i].kind === 'fire_hurricane') {
      hurricaneIndices.push(i);
    }
  }
  if (hurricaneIndices.length >= 2) {
    state.shockwaves.splice(hurricaneIndices[0], 1);
  }
  state.shockwaves.push({
    x: p.x,
    y: p.y,
    radius: 16,
    maxRadius: radius,
    color: DAWN_PALETTE.crimson,
    life: BALANCE_LIMITS.SHOTGUN_WAVE_DURATION,
    maxLife: BALANCE_LIMITS.SHOTGUN_WAVE_DURATION,
    kind: 'fire_hurricane'
  });
  addShake(state, 4.2);

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - p.x;
    const dy = enemy.y - p.y;
    const hitRadius = radius + enemy.radius;
    const dSq = dx * dx + dy * dy;
    if (dSq <= hitRadius * hitRadius) {
      enemy.hp -= waveDmg;
      enemy.hitFlashTimer = 0.1;
      applyBurn(enemy);
      const d = Math.sqrt(dSq) || 1;
      const push = enemy.isBoss
        ? BALANCE_LIMITS.SHOTGUN_WAVE_BOSS_INITIAL_PUSH
        : BALANCE_LIMITS.SHOTGUN_WAVE_INITIAL_PUSH;
      enemy.x += (dx / d) * push;
      enemy.y += (dy / d) * push;
    }
  }
  sounds.push('blast');
}

function spawnCrossbowVortex(state: GameState): void {
  const p = state.player;
  const vortices = state.vortices;

  // Priorizar enemigos cercanos que aún no estén atrapados en el núcleo de otro agujero negro activo
  const trappedRadiusSq = Math.round(BALANCE_LIMITS.VORTEX_RADIUS * 0.6) ** 2;
  let target: EnemyState | null = null;
  let bestDistSq = 380 * 380;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0) continue;
    let alreadyTrapped = false;
    for (let v = 0; v < vortices.length; v++) {
      const dvx = e.x - vortices[v].x;
      const dvy = e.y - vortices[v].y;
      if (dvx * dvx + dvy * dvy <= trappedRadiusSq) {
        alreadyTrapped = true;
        break;
      }
    }
    if (alreadyTrapped) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      target = e;
    }
  }

  let vx: number;
  let vy: number;
  if (target) {
    vx = target.x;
    vy = target.y;
  } else {
    // Si no hay enemigos libres, abrir la nueva singularidad hacia aimAngle (desfasando si ya existe una ahí)
    let spawnAngle = p.aimAngle;
    let spawnDist = 165;
    for (let attempt = 0; attempt < vortices.length; attempt++) {
      const candX = p.x + Math.cos(spawnAngle) * spawnDist;
      const candY = p.y + Math.sin(spawnAngle) * spawnDist;
      const clash = vortices.some(
        (vor) => (vor.x - candX) * (vor.x - candX) + (vor.y - candY) * (vor.y - candY) < 56 * 56
      );
      if (!clash) break;
      const stepIdx = attempt + 1;
      const sign = stepIdx % 2 === 1 ? 1 : -1;
      spawnAngle = p.aimAngle + sign * Math.ceil(stepIdx / 2) * 0.46;
      spawnDist = 155 + (stepIdx % 3) * 28;
    }
    vx = p.x + Math.cos(spawnAngle) * spawnDist;
    vy = p.y + Math.sin(spawnAngle) * spawnDist;
  }

  if (vortices.length >= BALANCE_LIMITS.MAX_ACTIVE_VORTICES) {
    vortices.shift();
  }

  vortices.push({
    x: vx,
    y: vy,
    radius: BALANCE_LIMITS.VORTEX_RADIUS,
    life: BALANCE_LIMITS.VORTEX_DURATION,
    maxLife: BALANCE_LIMITS.VORTEX_DURATION
  });
}

function firePlayerWeapon(
  state: GameState,
  rng: Rng,
  stats: EffectiveCombatStats,
  isLastBullet: boolean,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn
): void {
  const p = state.player;
  const def = WEAPON_CATALOG[p.weaponId];
  const hasFanBonus = hasUpgrade(state, 'fan_fire') && p.shotsFired % 2 === 1;
  const fanExtra = hasFanBonus ? (stats.projectilesPerShot >= 3 ? 2 : 1) : 0;
  const count = stats.projectilesPerShot + fanExtra;
  const spread = stats.spreadRad + (hasFanBonus ? 0.12 : 0);

  const hasLastStandBonus = isLastBullet && hasUpgrade(state, 'last_stand');
  const shotDamage = hasLastStandBonus ? Math.round(stats.damage * 1.65) : stats.damage;
  const isEmpoweredShot = p.weaponId === 'revolver' && p.empoweredMagShots > 0;
  const isDragonShot = p.heroId === 'ishamel';
  const shotLeavesFireTrail =
    isDragonShot && rng.next() < BALANCE_LIMITS.DRAGON_FIRE_TRAIL_CHANCE;
  const isEclipse = p.heroId === 'eclipse';
  const activeForm: EclipseForm | undefined = isEclipse ? p.eclipseForm : undefined;
  const activePierce = activeForm === 'angel' ? stats.pierce + 1 : stats.pierce;
  const activeKnockback = activeForm === 'demon' ? stats.knockback + 4 : stats.knockback;

  const muzzleDist = 20;
  const startX = p.x + Math.cos(p.aimAngle) * muzzleDist;
  const startY = p.y + Math.sin(p.aimAngle) * muzzleDist;

  for (let i = 0; i < count; i++) {
    const fan = count === 1 ? 0 : (i / (count - 1) - 0.5) * spread;
    const jitter = (rng.next() - 0.5) * (spread * 0.22);
    const angle = p.aimAngle + fan + jitter;

    pushPlayerBullet(
      state,
      {
        id: state.nextEntityId++,
        x: startX,
        y: startY,
        prevX: p.x,
        prevY: p.y,
        vx: Math.cos(angle) * stats.bulletSpeed,
        vy: Math.sin(angle) * stats.bulletSpeed,
        radius: stats.bulletRadius,
        damage: shotDamage,
        life: 1.15,
        pierce: activePierce,
        bouncesLeft: stats.bounces,
        knockback: activeKnockback,
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: false,
        isEmpowered: isEmpoweredShot,
        isDragon: isDragonShot,
        leavesFireTrail: shotLeavesFireTrail,
        eclipseTag: activeForm,
        hitEnemyIds: []
      },
      true
    );
  }

  if (isEclipse && p.eclipseUnionTimer > 0) {
    fireEclipseMirrorVolley(
      state,
      rng,
      stats,
      count,
      spread,
      shotDamage,
      isEmpoweredShot,
      sounds,
      triggerExplosion
    );
  }

  if (hasLastStandBonus && p.lastStandCooldown <= 0) {
    p.lastStandCooldown = BALANCE_LIMITS.LAST_STAND_COOLDOWN;
    const fragDmg = Math.max(6, Math.round(stats.damage * 0.65));
    for (const offset of [-0.18, 0.18]) {
      const angle = p.aimAngle + offset;
      pushPlayerBullet(
        state,
        {
          id: state.nextEntityId++,
          x: startX,
          y: startY,
          prevX: p.x,
          prevY: p.y,
          vx: Math.cos(angle) * (stats.bulletSpeed * 0.95),
          vy: Math.sin(angle) * (stats.bulletSpeed * 0.95),
          radius: 4.5,
          damage: fragDmg,
          life: 0.9,
          pierce: 2,
          bouncesLeft: 0,
          knockback: 12,
          fromGhost: false,
          amplifiedByLens: false,
          isFireball: false,
          isFrostShard: false,
          isSplinter: true,
          hitEnemyIds: []
        },
        false
      );
    }
  }

  p.recoil = Math.min(7, 3 + def.shakeAmount * 0.7);
  p.muzzleFlashTimer = 0.055;
  addShake(state, def.shakeAmount);
  sounds.push('shoot');
}

function fireEclipseMirrorVolley(
  state: GameState,
  rng: Rng,
  stats: EffectiveCombatStats,
  count: number,
  spread: number,
  shotDamage: number,
  isEmpoweredShot: boolean,
  sounds: GameSoundEvent[],
  triggerExplosion: LightningExplosionFn
): void {
  const p = state.player;
  const partnerForm: EclipseForm = p.eclipseForm === 'angel' ? 'demon' : 'angel';
  const backAngle = p.aimAngle + Math.PI;
  const startX = p.x + Math.cos(backAngle) * 24;
  const startY = p.y + Math.sin(backAngle) * 24;
  const pierce = partnerForm === 'angel' ? stats.pierce + 1 : stats.pierce;
  const knockback = partnerForm === 'demon' ? stats.knockback + 4 : stats.knockback;

  const bulletMargin = BALANCE_LIMITS.MAX_PLAYER_BULLETS - state.bullets.length;
  if (bulletMargin <= 0) {
    // Guardia de 60-120 FPS: aplica impacto elemental/directo en el cono opuesto si no hay margen
    const coneCos = Math.cos(Math.max(0.32, spread * 0.5));
    const bx = Math.cos(backAngle);
    const by = Math.sin(backAngle);
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 260 || d <= 0.01) continue;
      if ((dx * bx + dy * by) / d >= coneCos) {
        const fakeDmg = Math.max(1, Math.round(shotDamage * 0.65));
        e.hp -= fakeDmg;
        e.hitFlashTimer = 0.08;
        applyEclipseBulletEffects(state, e, partnerForm, fakeDmg, stats, sounds, triggerExplosion);
      }
    }
    return;
  }

  const mirrorDamage = Math.max(1, Math.round(shotDamage * 0.7));
  const spawnCount = Math.min(count, bulletMargin);
  for (let i = 0; i < spawnCount; i++) {
    const fan = spawnCount === 1 ? 0 : (i / (spawnCount - 1) - 0.5) * spread;
    const jitter = (rng.next() - 0.5) * (spread * 0.22);
    const angle = backAngle + fan + jitter;

    pushPlayerBullet(
      state,
      {
        id: state.nextEntityId++,
        x: startX,
        y: startY,
        prevX: p.x,
        prevY: p.y,
        vx: Math.cos(angle) * stats.bulletSpeed,
        vy: Math.sin(angle) * stats.bulletSpeed,
        radius: stats.bulletRadius,
        damage: mirrorDamage,
        life: 1.15,
        pierce,
        bouncesLeft: stats.bounces,
        knockback,
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: false,
        isEmpowered: isEmpoweredShot,
        eclipseTag: partnerForm,
        fromEclipseTwin: true,
        hitEnemyIds: []
      },
      false
    );
  }
}

function fireFireball(
  state: GameState,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
): void {
  const p = state.player;
  p.fireballCooldown = Math.max(0.35, BALANCE_LIMITS.FIREBALL_COOLDOWN * stats.cooldownMultiplier);
  const dmg = Math.round(
    calculateElementalDamage(44, stats.totalShotDamage, 0.22, 26) * stats.elementalDamageMultiplier
  );

  pushPlayerBullet(
    state,
    {
      id: state.nextEntityId++,
      x: p.x + Math.cos(p.aimAngle) * 20,
      y: p.y + Math.sin(p.aimAngle) * 20,
      prevX: p.x,
      prevY: p.y,
      vx: Math.cos(p.aimAngle) * 430,
      vy: Math.sin(p.aimAngle) * 430,
      radius: 9,
      damage: dmg,
      life: 1.35,
      pierce: 1,
      bouncesLeft: 0,
      knockback: 22,
      fromGhost: false,
      amplifiedByLens: false,
      isFireball: true,
      isFrostShard: false,
      isSplinter: false,
      hitEnemyIds: []
    },
    true
  );
  sounds.push('blast');
}

function fireIceShards(state: GameState, stats: EffectiveCombatStats): void {
  const p = state.player;
  const shardDmg = Math.round(
    calculateElementalDamage(16, stats.totalShotDamage, 0.16, 18) * stats.elementalDamageMultiplier
  );
  for (let i = 0; i < 4; i++) {
    const angle = p.aimAngle + (i * Math.PI) / 2;
    pushPlayerBullet(
      state,
      {
        id: state.nextEntityId++,
        x: p.x,
        y: p.y,
        prevX: p.x,
        prevY: p.y,
        vx: Math.cos(angle) * 480,
        vy: Math.sin(angle) * 480,
        radius: 5,
        damage: shardDmg,
        life: 0.75,
        pierce: 2,
        bouncesLeft: 0,
        knockback: 10,
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: true,
        isSplinter: true,
        hitEnemyIds: []
      },
      false
    );
  }
}

function fireLightningDrumBurst(
  state: GameState,
  rng: Rng,
  stats: EffectiveCombatStats,
  sounds: GameSoundEvent[]
): void {
  const p = state.player;
  const burstDmg = Math.max(4, Math.round(stats.damage * 0.65));
  const startX = p.x + Math.cos(p.aimAngle) * 20;
  const startY = p.y + Math.sin(p.aimAngle) * 20;
  for (const offset of [-0.14, 0, 0.14]) {
    const angle = p.aimAngle + offset;
    pushPlayerBullet(
      state,
      {
        id: state.nextEntityId++,
        x: startX,
        y: startY,
        prevX: p.x,
        prevY: p.y,
        vx: Math.cos(angle) * stats.bulletSpeed,
        vy: Math.sin(angle) * stats.bulletSpeed,
        radius: Math.max(3.5, stats.bulletRadius * 0.85),
        damage: burstDmg,
        life: 0.95,
        pierce: Math.max(1, stats.pierce),
        bouncesLeft: stats.bounces,
        knockback: Math.round(stats.knockback * 0.7),
        fromGhost: false,
        amplifiedByLens: false,
        isFireball: false,
        isFrostShard: false,
        isSplinter: true,
        isDragon: p.heroId === 'ishamel',
        leavesFireTrail:
          p.heroId === 'ishamel' && rng.next() < BALANCE_LIMITS.DRAGON_FIRE_TRAIL_CHANCE,
        hitEnemyIds: []
      },
      false
    );
  }
  sounds.push('shoot');
}
