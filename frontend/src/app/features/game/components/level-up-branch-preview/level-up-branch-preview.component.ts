import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DawnIconComponent } from '../../../../shared/components/dawn-icon/dawn-icon.component';
import {
  DawnUpgradeIconComponent,
  resolveBranchIconId
} from '../../../../shared/components/dawn-upgrade-icon/dawn-upgrade-icon.component';
import {
  CodexBranchTree,
  CodexSynergyEntry,
  CodexUpgradeNode
} from '../../engine/build-codex';
import { UpgradeId } from '../../models/game.models';

export interface PreviewSynergyItem extends CodexSynergyEntry {
  completesNow: boolean;
}

@Component({
  selector: 'app-level-up-branch-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DawnIconComponent, DawnUpgradeIconComponent],
  templateUrl: './level-up-branch-preview.component.html',
  styleUrl: './level-up-branch-preview.component.scss'
})
export class LevelUpBranchPreviewComponent {
  readonly selectedUpgradeId = input<UpgradeId | null>(null);
  readonly branchTrees = input<readonly CodexBranchTree[]>([]);
  readonly synergyGuide = input<readonly CodexSynergyEntry[]>([]);

  readonly branchIconId = resolveBranchIconId;

  readonly selectedTree = computed<CodexBranchTree | null>(() => {
    const id = this.selectedUpgradeId();
    if (!id) return null;
    for (const tree of this.branchTrees()) {
      if (
        tree.t1.id === id ||
        tree.t2.some((n) => n.id === id) ||
        tree.t3.id === id
      ) {
        return tree;
      }
    }
    return null;
  });

  readonly selectedNode = computed<CodexUpgradeNode | null>(() => {
    const id = this.selectedUpgradeId();
    const tree = this.selectedTree();
    if (!id || !tree) return null;
    if (tree.t1.id === id) return tree.t1;
    const t2Match = tree.t2.find((n) => n.id === id);
    if (t2Match) return t2Match;
    return tree.t3.id === id ? tree.t3 : null;
  });

  readonly relatedSynergies = computed<PreviewSynergyItem[]>(() => {
    const id = this.selectedUpgradeId();
    if (!id) return [];
    const list: PreviewSynergyItem[] = [];
    for (const syn of this.synergyGuide()) {
      if (!syn.requirements.some((r) => r.id === id)) {
        continue;
      }
      const allOthersOwned = syn.requirements
        .filter((r) => r.id !== id)
        .every((r) => r.owned);
      list.push({
        ...syn,
        completesNow: syn.status !== 'active' && allOthersOwned
      });
    }
    return list;
  });

  nodeStatusLabel(node: CodexUpgradeNode): string {
    if (node.id === this.selectedUpgradeId()) return 'ESTA CARTA';
    if (node.status === 'owned') return 'OBTENIDA';
    if (node.status === 'available') return 'SIGUIENTE';
    return 'BLOQUEADA';
  }
}
