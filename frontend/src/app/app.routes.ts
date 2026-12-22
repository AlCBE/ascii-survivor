import { Routes } from '@angular/router';
import { HomePage } from './features/home/home.page';

export const routes: Routes = [
  { path: '', component: HomePage },
  {
    path: 'play',
    loadComponent: () => import('./features/game/game.page').then((m) => m.GamePage)
  },
  { path: '**', redirectTo: '' }
];
