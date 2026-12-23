import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DawnIconComponent } from '../../shared/components/dawn-icon/dawn-icon.component';
import { PatchNotesModalComponent } from '../../shared/components/patch-notes-modal/patch-notes-modal.component';
import { BuildCodexPanelComponent } from '../game/components/build-codex-panel/build-codex-panel.component';
import { ALL_HERO_IDS, ALL_WEAPON_IDS, HERO_CATALOG, WEAPON_CATALOG } from '../game/engine/catalog';
import { HeroId, PrimaryWeaponId } from '../game/models/game.models';
import { getHeroPortraitDataUrl } from '../game/rendering/hero-character-renderer';
import {
  DAWN_SPRITE_ATLAS,
  DAWN_SPRITE_SHEET_HEIGHT,
  DAWN_SPRITE_SHEET_WIDTH,
  DAWN_SPRITE_SHEET_URL,
  WEAPON_ICON_SPRITE_MAP
} from '../game/rendering/sprite-atlas';
import { HomePresenter } from './presenter/home.presenter';

@Component({
  selector: 'app-home-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BuildCodexPanelComponent, DawnIconComponent, PatchNotesModalComponent],
  providers: [HomePresenter],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage implements OnInit {
  readonly presenter = inject(HomePresenter);
  private readonly router = inject(Router);

  readonly selectedHero = signal<HeroId>('mage');
  readonly selectedWeapon = signal<PrimaryWeaponId>('revolver');
  readonly showCodex = signal(false);
  readonly showPatchNotes = signal(false);
  readonly heroes = ALL_HERO_IDS.map((id) => HERO_CATALOG[id]);
  readonly weapons = ALL_WEAPON_IDS.map((id) => WEAPON_CATALOG[id]);

  heroPortraitUrl(heroId: HeroId): string | null {
    return getHeroPortraitDataUrl(heroId);
  }

  heroSpriteStyle(heroId: HeroId): Record<string, string> | null {
    if (heroId !== 'mage') {
      return null;
    }
    const frame = DAWN_SPRITE_ATLAS.hero_0;
    const scale = 2;
    return {
      width: `${frame.w * scale}px`,
      height: `${frame.h * scale}px`,
      backgroundImage: `url('${DAWN_SPRITE_SHEET_URL}')`,
      backgroundSize: `${DAWN_SPRITE_SHEET_WIDTH * scale}px ${DAWN_SPRITE_SHEET_HEIGHT * scale}px`,
      backgroundPosition: `-${frame.x * scale}px -${frame.y * scale}px`
    };
  }

  weaponSpriteStyle(weaponId: PrimaryWeaponId): Record<string, string> {
    const frame = DAWN_SPRITE_ATLAS[WEAPON_ICON_SPRITE_MAP[weaponId]];
    const scale = 2;
    return {
      width: `${frame.w * scale}px`,
      height: `${frame.h * scale}px`,
      backgroundImage: `url('${DAWN_SPRITE_SHEET_URL}')`,
      backgroundSize: `${DAWN_SPRITE_SHEET_WIDTH * scale}px ${DAWN_SPRITE_SHEET_HEIGHT * scale}px`,
      backgroundPosition: `-${frame.x * scale}px -${frame.y * scale}px`
    };
  }

  toggleCodex(): void {
    this.showCodex.update((v) => !v);
  }

  openPatchNotes(): void {
    this.showPatchNotes.set(true);
  }

  closePatchNotes(): void {
    this.showPatchNotes.set(false);
  }

  ngOnInit(): void {
    this.presenter.checkApi();
  }

  play(): void {
    // Si está en teléfono, intenta activar fullscreen + horizontal aprovechando el gesto real del tap
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
        void docEl.requestFullscreen().catch(() => undefined);
      }
      const orient = screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => undefined);
      }
    }

    void this.router.navigate(['/play'], {
      queryParams: {
        hero: this.selectedHero(),
        weapon: this.selectedWeapon()
      }
    });
  }
}
