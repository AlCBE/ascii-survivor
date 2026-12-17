import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ALL_WEAPON_IDS } from './engine/catalog';
import { PrimaryWeaponId } from './models/game.models';
import { GamePresenter } from './presenter/game.presenter';

@Component({
  selector: 'app-game-page',
  standalone: true,
  providers: [GamePresenter],
  templateUrl: './game.page.html',
  styleUrl: './game.page.scss'
})
export class GamePage implements AfterViewInit, OnDestroy {
  readonly presenter = inject(GamePresenter);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  @ViewChild('gameCanvas', { static: true })
  private readonly canvasRef!: ElementRef<HTMLCanvasElement>;

  private startingWeapon: PrimaryWeaponId = 'revolver';

  ngAfterViewInit(): void {
    const paramWeapon = this.route.snapshot.queryParamMap.get('weapon') as PrimaryWeaponId | null;
    if (paramWeapon && ALL_WEAPON_IDS.includes(paramWeapon)) {
      this.startingWeapon = paramWeapon;
    }

    this.presenter.start(this.canvasRef.nativeElement, this.startingWeapon);
  }

  ngOnDestroy(): void {
    this.presenter.stop();
  }

  restart(): void {
    this.presenter.restart(this.startingWeapon);
  }

  goHome(): void {
    this.presenter.stop();
    void this.router.navigate(['/']);
  }
}
