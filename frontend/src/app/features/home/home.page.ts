import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TouchSettingsService } from '../../data-access/settings/touch-settings.service';
import { DawnIconComponent } from '../../shared/components/dawn-icon/dawn-icon.component';
import { GamepadMappingPanelComponent } from '../../shared/components/gamepad-mapping-panel/gamepad-mapping-panel.component';
import { PatchNotesModalComponent } from '../../shared/components/patch-notes-modal/patch-notes-modal.component';
import { ChiptuneSoundService } from '../game/audio/chiptune-sound.service';
import { MusicService } from '../game/audio/music.service';
import { BuildCodexPanelComponent } from '../game/components/build-codex-panel/build-codex-panel.component';
import { ALL_HERO_IDS, ALL_WEAPON_IDS, HERO_CATALOG, WEAPON_CATALOG } from '../game/engine/catalog';
import { EclipseForm, HeroId, PrimaryWeaponId } from '../game/models/game.models';
import { TouchStickMode } from '../game/models/touch-config.models';
import {
  DAWN_SPRITE_ATLAS,
  DAWN_SPRITE_SHEET_HEIGHT,
  DAWN_SPRITE_SHEET_WIDTH,
  DAWN_SPRITE_SHEET_URL,
  WEAPON_ICON_SPRITE_MAP
} from '../game/rendering/sprite-atlas';
import { HomeMapBackdropComponent } from './components/home-map-backdrop/home-map-backdrop.component';
import {
  BossArenaModalComponent,
  BossDuelLaunchEvent
} from './components/boss-arena-modal/boss-arena-modal.component';
import { HeroTarotCardComponent } from './components/hero-tarot-card/hero-tarot-card.component';
import { HomePresenter } from './presenter/home.presenter';

type HomeScreenView = 'title' | 'loadout';
type HomeModalKind = 'none' | 'notes' | 'options' | 'codex' | 'duel';
type HomeOptionsSubView = 'general' | 'gamepad';

const LAST_LOADOUT_KEY = 'ascii_survivor_last_loadout_v1';

const HERO_ROSTER_ICONS: Readonly<Record<HeroId, string>> = {
  mage: '/characters/mage/icon/icon-mage.png',
  ishamel: '/characters/ishamel/icon/icon-ishamel.png',
  eclipse: '/characters/eclipse/icon/icon-eclipse.png'
};

const HERO_SHOWCASE_PORTRAITS: Partial<Record<HeroId, string>> = {
  mage: '/characters/mage/portrait/portrait-mage.png',
  ishamel: '/characters/ishamel/portrait/portrait-ishamel.png',
  eclipse: '/characters/eclipse/portrait/portrait-eclipse.png'
};

const TAROT_PORTRAIT_PRELOAD_URLS: readonly string[] = [
  '/characters/mage/portrait/portrait-mage.png',
  '/characters/ishamel/portrait/portrait-ishamel.png',
  '/characters/eclipse/angel/portrait/portrait-eclipse-angel.png',
  '/characters/eclipse/demon/portrait/portrait-eclipse-demon.png'
];

interface StoredLoadout {
  hero?: string;
  weapon?: string;
}

@Component({
  selector: 'app-home-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BossArenaModalComponent,
    BuildCodexPanelComponent,
    DawnIconComponent,
    GamepadMappingPanelComponent,
    HeroTarotCardComponent,
    HomeMapBackdropComponent,
    PatchNotesModalComponent
  ],
  providers: [HomePresenter],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage implements OnInit {
  readonly presenter = inject(HomePresenter);
  readonly sound = inject(ChiptuneSoundService);
  readonly music = inject(MusicService);
  readonly touchSettings = inject(TouchSettingsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly heroSlotRow = viewChild<ElementRef<HTMLElement>>('heroSlotRow');
  readonly weaponSlotRow = viewChild<ElementRef<HTMLElement>>('weaponSlotRow');

  private readonly initialLoadout = this.loadLastLoadout();
  private hasSelectedEclipseOnce = this.initialLoadout.hero === 'eclipse';
  readonly view = signal<HomeScreenView>('title');
  readonly leavingLoadout = signal(false);
  readonly activeModal = signal<HomeModalKind>('none');
  private loadoutExitTimer: ReturnType<typeof setTimeout> | null = null;
  readonly optionsSubView = signal<HomeOptionsSubView>('general');
  readonly selectedHero = signal<HeroId>(this.initialLoadout.hero);
  readonly selectedWeapon = signal<PrimaryWeaponId>(this.initialLoadout.weapon);
  readonly eclipseForm = signal<EclipseForm>('angel');

  readonly heroes = ALL_HERO_IDS.map((id) => HERO_CATALOG[id]);
  readonly weapons = ALL_WEAPON_IDS.map((id) => WEAPON_CATALOG[id]);
  readonly maxRosterSlots = 12;
  readonly emptyHeroSlots = Array.from({
    length: Math.max(0, this.maxRosterSlots - this.heroes.length)
  });
  readonly emptyWeaponSlots = Array.from({
    length: Math.max(0, this.maxRosterSlots - this.weapons.length)
  });
  readonly currentHero = computed(() => HERO_CATALOG[this.selectedHero()]);
  readonly currentWeapon = computed(() => WEAPON_CATALOG[this.selectedWeapon()]);
  readonly volumePercent = computed(() => Math.round(this.sound.volume() * 100));
  readonly musicVolumePercent = computed(() => Math.round(this.music.volume() * 100));

  readonly touchModes: readonly { id: TouchStickMode; label: string }[] = [
    { id: 'floating', label: 'FLOTANTE' },
    { id: 'fixed', label: 'FIJO' },
    { id: 'custom', label: 'LIBRE' }
  ];

  heroShowcasePortraitUrl(heroId: HeroId): string | null {
    if (heroId === 'eclipse') {
      return this.eclipseForm() === 'angel'
        ? '/characters/eclipse/angel/portrait/portrait-eclipse-angel.png'
        : '/characters/eclipse/demon/portrait/portrait-eclipse-demon.png';
    }
    return HERO_SHOWCASE_PORTRAITS[heroId] ?? null;
  }

  onTarotFrontRevealed(): void {
    if (this.selectedHero() === 'eclipse') {
      this.eclipseForm.update((form) => (form === 'angel' ? 'demon' : 'angel'));
    }
  }

  heroPortraitUrl(heroId: HeroId): string | null {
    return HERO_ROSTER_ICONS[heroId] ?? null;
  }

  heroRosterIconUrl(heroId: HeroId): string | null {
    return HERO_ROSTER_ICONS[heroId] ?? null;
  }

  heroSpriteStyle(heroId: HeroId, scale = 2): Record<string, string> | null {
    if (heroId !== 'mage') {
      return null;
    }
    const frame = DAWN_SPRITE_ATLAS.hero_0;
    return {
      width: `${frame.w * scale}px`,
      height: `${frame.h * scale}px`,
      backgroundImage: `url('${DAWN_SPRITE_SHEET_URL}')`,
      backgroundSize: `${DAWN_SPRITE_SHEET_WIDTH * scale}px ${DAWN_SPRITE_SHEET_HEIGHT * scale}px`,
      backgroundPosition: `-${frame.x * scale}px -${frame.y * scale}px`
    };
  }

  weaponSpriteStyle(weaponId: PrimaryWeaponId, scale = 2): Record<string, string> {
    const frame = DAWN_SPRITE_ATLAS[WEAPON_ICON_SPRITE_MAP[weaponId]];
    return {
      width: `${frame.w * scale}px`,
      height: `${frame.h * scale}px`,
      backgroundImage: `url('${DAWN_SPRITE_SHEET_URL}')`,
      backgroundSize: `${DAWN_SPRITE_SHEET_WIDTH * scale}px ${DAWN_SPRITE_SHEET_HEIGHT * scale}px`,
      backgroundPosition: `-${frame.x * scale}px -${frame.y * scale}px`
    };
  }

  openLoadout(): void {
    this.clearLoadoutExitTimer();
    this.leavingLoadout.set(false);
    this.music.unlock();
    this.requestMobileLandscapeFullscreen();
    this.view.set('loadout');
    this.activeModal.set('none');
  }

  backToTitle(): void {
    if (this.view() !== 'loadout' || this.leavingLoadout()) {
      return;
    }
    this.activeModal.set('none');
    this.leavingLoadout.set(true);
    this.clearLoadoutExitTimer();
    this.loadoutExitTimer = setTimeout(() => {
      this.loadoutExitTimer = null;
      this.view.set('title');
      this.leavingLoadout.set(false);
    }, 300);
  }

  scrollSlotRow(kind: 'heroes' | 'weapons', direction: -1 | 1): void {
    const rowEl = (kind === 'heroes' ? this.heroSlotRow() : this.weaponSlotRow())?.nativeElement;
    if (!rowEl) {
      return;
    }
    rowEl.scrollBy({ left: direction * 176, behavior: 'smooth' });
  }

  private clearLoadoutExitTimer(): void {
    if (this.loadoutExitTimer !== null) {
      clearTimeout(this.loadoutExitTimer);
      this.loadoutExitTimer = null;
    }
  }

  selectHero(heroId: HeroId): void {
    if (heroId === 'eclipse') {
      if (this.hasSelectedEclipseOnce) {
        this.eclipseForm.update((form) => (form === 'angel' ? 'demon' : 'angel'));
      } else {
        this.hasSelectedEclipseOnce = true;
      }
    }
    this.selectedHero.set(heroId);
    this.saveLastLoadout();
  }

  selectWeapon(weaponId: PrimaryWeaponId): void {
    this.selectedWeapon.set(weaponId);
    this.saveLastLoadout();
  }

  openModal(modal: HomeModalKind): void {
    this.optionsSubView.set('general');
    this.activeModal.set(modal);
  }

  closeModal(): void {
    this.optionsSubView.set('general');
    this.activeModal.set('none');
  }

  openOptionsSubView(sub: HomeOptionsSubView): void {
    this.optionsSubView.set(sub);
  }

  onVolumeChange(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.sound.setVolume(value / 100);
  }

  onMusicVolumeChange(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.music.unlock();
    this.music.setVolume(value / 100);
  }

  toggleMusicMute(): void {
    this.music.unlock();
    this.music.toggleMute();
  }

  testSound(): void {
    this.music.unlock();
    this.sound.play('reload_done');
  }

  resetTouchControls(): void {
    this.touchSettings.resetLayoutForOrientation('landscape');
    this.touchSettings.resetLayoutForOrientation('portrait');
  }

  ngOnInit(): void {
    this.presenter.checkApi();
    this.music.setMode('menu');
    this.preloadTarotPortraits();
    if (this.route.snapshot.queryParamMap.get('modal') === 'duel') {
      this.activeModal.set('duel');
    }
    if (typeof window !== 'undefined') {
      const onKey = (ev: KeyboardEvent): void => this.handleKeyDown(ev);
      const onFirstGesture = (): void => {
        this.music.unlock();
        window.removeEventListener('pointerdown', onFirstGesture);
        window.removeEventListener('keydown', onFirstGesture);
      };
      window.addEventListener('keydown', onKey);
      window.addEventListener('pointerdown', onFirstGesture, { passive: true });
      window.addEventListener('keydown', onFirstGesture, { passive: true });
      this.destroyRef.onDestroy(() => {
        this.clearLoadoutExitTimer();
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('pointerdown', onFirstGesture);
        window.removeEventListener('keydown', onFirstGesture);
      });
    }
  }

  play(): void {
    this.music.unlock();
    this.saveLastLoadout();
    this.requestMobileLandscapeFullscreen();

    void this.router.navigate(['/play'], {
      queryParams: {
        hero: this.selectedHero(),
        weapon: this.selectedWeapon()
      }
    });
  }

  launchBossDuel(event: BossDuelLaunchEvent): void {
    this.music.unlock();
    this.selectedHero.set(event.heroId);
    this.selectedWeapon.set(event.weaponId);
    this.saveLastLoadout();
    this.requestMobileLandscapeFullscreen();
    this.activeModal.set('none');

    void this.router.navigate(['/play'], {
      queryParams: {
        hero: event.heroId,
        weapon: event.weaponId,
        duelBoss: event.bossId,
        duelBuild: event.buildId,
        duelMode: event.mode
      }
    });
  }

  private preloadTarotPortraits(): void {
    if (typeof Image === 'undefined') {
      return;
    }
    for (const url of TAROT_PORTRAIT_PRELOAD_URLS) {
      const img = new Image();
      img.decoding = 'sync';
      img.src = url;
    }
  }

  private requestMobileLandscapeFullscreen(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    const isCoarseOrTouch =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0);
    if (!isCoarseOrTouch) {
      return;
    }

    const docEl = document.documentElement;
    const lockLandscape = (): void => {
      const orient =
        typeof screen !== 'undefined'
          ? (screen.orientation as ScreenOrientation & { lock?: (m: string) => Promise<void> })
          : undefined;
      if (orient && typeof orient.lock === 'function') {
        void orient.lock('landscape').catch(() => undefined);
      }
    };

    // Android Chrome exige esperar a fullscreen antes de bloquear orientación horizontal
    if (!document.fullscreenElement && typeof docEl.requestFullscreen === 'function') {
      void docEl.requestFullscreen().then(lockLandscape, lockLandscape);
      return;
    }
    lockLandscape();
  }

  private handleKeyDown(ev: KeyboardEvent): void {
    if (ev.key === 'Escape') {
      if (this.activeModal() !== 'none') {
        this.closeModal();
        return;
      }
      if (this.view() === 'loadout') {
        this.backToTitle();
      }
      return;
    }
    if (ev.key === 'Enter' && this.activeModal() === 'none') {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        return;
      }
      if (this.view() === 'title') {
        this.openLoadout();
      } else {
        this.play();
      }
    }
  }

  private loadLastLoadout(): { hero: HeroId; weapon: PrimaryWeaponId } {
    if (typeof localStorage === 'undefined') {
      return { hero: 'mage', weapon: 'revolver' };
    }
    try {
      const raw = localStorage.getItem(LAST_LOADOUT_KEY);
      if (!raw) return { hero: 'mage', weapon: 'revolver' };
      const parsed = JSON.parse(raw) as StoredLoadout;
      const hero = ALL_HERO_IDS.includes(parsed.hero as HeroId)
        ? (parsed.hero as HeroId)
        : 'mage';
      const weapon = ALL_WEAPON_IDS.includes(parsed.weapon as PrimaryWeaponId)
        ? (parsed.weapon as PrimaryWeaponId)
        : 'revolver';
      return { hero, weapon };
    } catch {
      return { hero: 'mage', weapon: 'revolver' };
    }
  }

  private saveLastLoadout(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(
        LAST_LOADOUT_KEY,
        JSON.stringify({ hero: this.selectedHero(), weapon: this.selectedWeapon() })
      );
    } catch {
      // Ignorar si el almacenamiento no está disponible
    }
  }
}
