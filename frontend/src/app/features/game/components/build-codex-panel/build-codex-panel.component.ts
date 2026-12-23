import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DawnIconComponent } from '../../../../shared/components/dawn-icon/dawn-icon.component';
import {
  DawnUpgradeIconComponent,
  resolveBranchIconId
} from '../../../../shared/components/dawn-upgrade-icon/dawn-upgrade-icon.component';
import {
  CodexBossTomeEntry,
  CodexBranchTree,
  CodexSynergyEntry,
  CodexUpgradeNode
} from '../../engine/build-codex';
import { PrimaryWeaponDefinition } from '../../models/game.models';

export type CodexTab = 'build' | 'trees' | 'synergies';

@Component({
  selector: 'app-build-codex-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DawnIconComponent, DawnUpgradeIconComponent],
  templateUrl: './build-codex-panel.component.html',
  styleUrl: './build-codex-panel.component.scss'
})
export class BuildCodexPanelComponent {
  readonly mode = input<'in_game' | 'catalog'>('in_game');
  readonly initialTab = input<CodexTab | null>(null);
  readonly weapon = input<PrimaryWeaponDefinition | null>(null);
  readonly ownedUpgrades = input<readonly CodexUpgradeNode[]>([]);
  readonly ownedBossTomes = input<readonly CodexBossTomeEntry[]>([]);
  readonly branchTrees = input<readonly CodexBranchTree[]>([]);
  readonly synergyGuide = input<readonly CodexSynergyEntry[]>([]);

  private readonly _selectedTab = signal<CodexTab | null>(null);

  readonly activeTab = computed<CodexTab>(() => {
    const manual = this._selectedTab();
    if (manual) {
      if (this.mode() === 'catalog' && manual === 'build') {
        return 'trees';
      }
      return manual;
    }
    const preferred = this.initialTab();
    if (preferred) {
      if (this.mode() === 'catalog' && preferred === 'build') {
        return 'trees';
      }
      return preferred;
    }
    return this.mode() === 'in_game' ? 'build' : 'trees';
  });

  readonly activeSynergyCount = computed(
    () => this.synergyGuide().filter((s) => s.status === 'active').length
  );

  readonly branchIconId = resolveBranchIconId;

  selectTab(tab: CodexTab): void {
    this._selectedTab.set(tab);
  }
}
