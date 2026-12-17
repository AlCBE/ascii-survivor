import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ALL_WEAPON_IDS, WEAPON_CATALOG } from '../game/engine/catalog';
import { PrimaryWeaponId } from '../game/models/game.models';
import { HomePresenter } from './presenter/home.presenter';

@Component({
  selector: 'app-home-page',
  standalone: true,
  providers: [HomePresenter],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss'
})
export class HomePage implements OnInit {
  readonly presenter = inject(HomePresenter);
  private readonly router = inject(Router);

  readonly selectedWeapon = signal<PrimaryWeaponId>('revolver');
  readonly weapons = ALL_WEAPON_IDS.map((id) => WEAPON_CATALOG[id]);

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
      queryParams: { weapon: this.selectedWeapon() }
    });
  }
}
