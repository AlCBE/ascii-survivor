import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DawnIconComponent } from '../../shared/components/dawn-icon/dawn-icon.component';
import { DawnUpgradeIconComponent } from '../../shared/components/dawn-upgrade-icon/dawn-upgrade-icon.component';
import { GamepadMappingPanelComponent } from '../../shared/components/gamepad-mapping-panel/gamepad-mapping-panel.component';
import { PatchNotesModalComponent } from '../../shared/components/patch-notes-modal/patch-notes-modal.component';
import { BuildCodexPanelComponent } from './components/build-codex-panel/build-codex-panel.component';
import { LevelUpModalComponent } from './components/level-up-modal/level-up-modal.component';
import {
  BossDuelConfig,
  isBossDuelBossId,
  isBossDuelBuildId,
  isBossDuelMode
} from './engine/boss-duel-config';
import { ALL_HERO_IDS, ALL_WEAPON_IDS } from './engine/catalog';
import { HeroId, PrimaryWeaponId } from './models/game.models';
import { TouchControlTarget } from './models/touch-config.models';
import { GamePresenter } from './presenter/game.presenter';

@Component({
  selector: 'app-game-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BuildCodexPanelComponent,
    LevelUpModalComponent,
    DawnIconComponent,
    DawnUpgradeIconComponent,
    GamepadMappingPanelComponent,
    PatchNotesModalComponent
  ],
  providers: [GamePresenter],
  templateUrl: './game.page.html',
  styleUrl: './game.page.scss'
})
export class GamePage implements AfterViewInit {
  readonly presenter = inject(GamePresenter);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('gameCanvas');

  private startingWeapon: PrimaryWeaponId = 'revolver';
  private startingHero: HeroId = 'mage';
  private startingDuel: BossDuelConfig | null = null;
  readonly draggingTarget = signal<TouchControlTarget | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => this.presenter.stop());
  }

  ngAfterViewInit(): void {
    const paramWeapon = this.route.snapshot.queryParamMap.get('weapon') as PrimaryWeaponId | null;
    if (paramWeapon && ALL_WEAPON_IDS.includes(paramWeapon)) {
      this.startingWeapon = paramWeapon;
    }
    const paramHero = this.route.snapshot.queryParamMap.get('hero') as HeroId | null;
    if (paramHero && ALL_HERO_IDS.includes(paramHero)) {
      this.startingHero = paramHero;
    }
    const paramBoss = this.route.snapshot.queryParamMap.get('duelBoss');
    const paramBuild = this.route.snapshot.queryParamMap.get('duelBuild');
    const paramMode = this.route.snapshot.queryParamMap.get('duelMode');
    if (isBossDuelBossId(paramBoss)) {
      this.startingDuel = {
        bossId: paramBoss,
        buildId: isBossDuelBuildId(paramBuild) ? paramBuild : 'hybrid',
        mode: isBossDuelMode(paramMode) ? paramMode : 'preset'
      };
    }

    this.presenter.start(
      this.canvasRef().nativeElement,
      this.startingWeapon,
      this.startingHero,
      this.startingDuel
    );
  }

  startDraggingControl(target: TouchControlTarget, event: PointerEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const el = event.currentTarget as HTMLElement | null;
    if (el && typeof el.setPointerCapture === 'function') {
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Ignorar en entornos sin soporte de pointer capture (ej. jsdom)
      }
    }
    this.draggingTarget.set(target);
    this.presenter.moveCustomControlFromClientPoint(target, event.clientX, event.clientY);
  }

  onEditorPointerMove(event: PointerEvent): void {
    const target = this.draggingTarget();
    if (!target) return;
    event.preventDefault();
    this.presenter.moveCustomControlFromClientPoint(target, event.clientX, event.clientY);
  }

  stopDraggingControl(): void {
    this.draggingTarget.set(null);
  }

  restart(): void {
    this.presenter.restart(this.startingWeapon, this.startingHero, this.startingDuel);
  }

  changeDuel(): void {
    this.presenter.stop();
    void this.router.navigate(['/'], { queryParams: { modal: 'duel' } });
  }

  goHome(): void {
    this.presenter.stop();
    void this.router.navigate(['/']);
  }
}
