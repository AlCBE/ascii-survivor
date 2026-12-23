import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DawnIconComponent } from '../../../../shared/components/dawn-icon/dawn-icon.component';
import { DawnUpgradeIconComponent } from '../../../../shared/components/dawn-upgrade-icon/dawn-upgrade-icon.component';
import { GamePresenter } from '../../presenter/game.presenter';
import { BuildCodexPanelComponent } from '../build-codex-panel/build-codex-panel.component';
import { LevelUpBranchPreviewComponent } from '../level-up-branch-preview/level-up-branch-preview.component';

@Component({
  selector: 'app-level-up-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BuildCodexPanelComponent,
    DawnIconComponent,
    DawnUpgradeIconComponent,
    LevelUpBranchPreviewComponent
  ],
  templateUrl: './level-up-modal.component.html',
  styleUrl: './level-up-modal.component.scss'
})
export class LevelUpModalComponent {
  readonly presenter = inject(GamePresenter);
}
