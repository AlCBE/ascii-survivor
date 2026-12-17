import { Routes } from '@angular/router';
import { GamePage } from './features/game/game.page';
import { HomePage } from './features/home/home.page';

export const routes: Routes = [
  { path: '', component: HomePage },
  { path: 'play', component: GamePage },
  { path: '**', redirectTo: '' }
];
