import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DawnIconComponent } from '../../../../shared/components/dawn-icon/dawn-icon.component';
import {
  BOSS_DUEL_BOSSES,
  BOSS_DUEL_BUILDS,
  BossDuelBuildId,
  BossDuelMode,
  buildBossDuelSnapshot
} from '../../../game/engine/boss-duel-config';
import { ALL_HERO_IDS, ALL_WEAPON_IDS, HERO_CATALOG, SYNERGY_CATALOG, WEAPON_CATALOG } from '../../../game/engine/catalog';
import { BossArchetypeId, HeroId, PrimaryWeaponId } from '../../../game/models/game.models';

export interface BossDuelLaunchEvent {
  bossId: BossArchetypeId;
  heroId: HeroId;
  weaponId: PrimaryWeaponId;
  buildId: BossDuelBuildId;
  mode: BossDuelMode;
}

const SYNERGY_NAME_MAP = new Map(SYNERGY_CATALOG.map((s) => [s.id, s.name]));

@Component({
  selector: 'app-boss-arena-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DawnIconComponent],
  templateUrl: './boss-arena-modal.component.html',
  styleUrl: './boss-arena-modal.component.scss'
})
export class BossArenaModalComponent {
  readonly initialHero = input<HeroId>('mage');
  readonly initialWeapon = input<PrimaryWeaponId>('revolver');
  readonly closed = output<void>();
  readonly launched = output<BossDuelLaunchEvent>();

  readonly bosses = BOSS_DUEL_BOSSES;
  readonly builds = BOSS_DUEL_BUILDS;
  readonly heroes = ALL_HERO_IDS.map((id) => HERO_CATALOG[id]);
  readonly weapons = ALL_WEAPON_IDS.map((id) => WEAPON_CATALOG[id]);

  readonly selectedMode = signal<BossDuelMode>('soul');
  readonly selectedBoss = signal<BossArchetypeId>('night_herald');
  readonly selectedHero = signal<HeroId | null>(null);
  readonly selectedWeapon = signal<PrimaryWeaponId | null>(null);
  readonly selectedBuild = signal<BossDuelBuildId>('hybrid');

  readonly activeHero = computed<HeroId>(() => this.selectedHero() ?? this.initialHero());
  readonly activeWeapon = computed<PrimaryWeaponId>(
    () => this.selectedWeapon() ?? this.initialWeapon()
  );

  readonly preview = computed(() => {
    const snap = buildBossDuelSnapshot(this.selectedBoss(), this.selectedBuild());
    const synergyNames = snap.synergies
      .map((id) => SYNERGY_NAME_MAP.get(id) ?? id)
      .slice(0, 4);
    return {
      ...snap,
      upgradeTotal: Object.keys(snap.upgrades).length,
      synergyTotal: snap.synergies.length,
      synergyNames
    };
  });

  selectMode(mode: BossDuelMode): void {
    this.selectedMode.set(mode);
  }

  selectBoss(id: BossArchetypeId): void {
    this.selectedBoss.set(id);
  }

  selectHero(id: HeroId): void {
    this.selectedHero.set(id);
  }

  selectWeapon(id: PrimaryWeaponId): void {
    this.selectedWeapon.set(id);
  }

  selectBuild(id: BossDuelBuildId): void {
    this.selectedBuild.set(id);
  }

  launch(): void {
    this.launched.emit({
      bossId: this.selectedBoss(),
      heroId: this.activeHero(),
      weaponId: this.activeWeapon(),
      buildId: this.selectedBuild(),
      mode: this.selectedMode()
    });
  }

  close(): void {
    this.closed.emit();
  }
}
