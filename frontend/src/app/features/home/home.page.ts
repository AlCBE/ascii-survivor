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
    void this.router.navigate(['/play'], {
      queryParams: { weapon: this.selectedWeapon() }
    });
  }
}
