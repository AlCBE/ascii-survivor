import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage)
  },
  {
    path: 'play',
    loadComponent: () => import('./features/game/game.page').then((m) => m.GamePage)
  },
  { path: '**', redirectTo: '' }
];
