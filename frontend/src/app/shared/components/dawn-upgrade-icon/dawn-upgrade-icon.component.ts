import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UpgradeBranchId } from '../../../features/game/models/game.models';
import { DawnIconComponent, DawnIconName } from '../dawn-icon/dawn-icon.component';
import {
  DAWN_UPGRADE_ICON_ATLAS,
  DAWN_UPGRADE_ICON_COLS,
  DAWN_UPGRADE_ICON_ROWS,
  DAWN_UPGRADE_ICON_SHEET_URL,
  DAWN_UPGRADE_ICON_TILE_PX,
  DawnUpgradeIconId
} from './upgrade-icon-atlas';

export type DawnUpgradeIconTone = 'cream' | 'crimson' | 'sage';
export type AnyUpgradeIconId = DawnUpgradeIconId | (string & {});

const FALLBACK_ICON_MAP: Readonly<Record<string, DawnIconName>> = {
  branch_nature: 'tactical',
  branch_draconic: 'star',
  branch_void_spears: 'chevron_right',
  thorn_seed: 'tactical',
  dry_brambles: 'arrow_up',
  venom_sprout: 'skull',
  night_jungle: 'book',
  dragon_egg: 'soul',
  scorching_breath: 'star',
  ember_scales: 'shield',
  elder_dragon: 'star',
  errant_daggers: 'chevron_right',
  soul_choir: 'soul',
  predator_echo: 'skull',
  spectral_harvest: 'star',
  shared_breath: 'star',
  draconic_pyre: 'star',
  spectral_volley: 'star',
  rebound_echo: 'swap',
  burning_brambles: 'star',
  night_conductor: 'star'
};

/** Resuelve el emblema correspondiente a cualquiera de las 13 ramas de mejora. */
export function resolveBranchIconId(branch: UpgradeBranchId): AnyUpgradeIconId {
  return `branch_${branch}`;
}

/**
 * Muestra cualquiera de los 62 íconos pixel-art 32×32 de mejoras, emblemas de rama y sinergias
 * desde la hoja oficial (`/assets/sprites/dawn-icons-32.png`) en escala entera 1× (32px) o 2× (64px)
 * sin suavizado ni mixels.
 */
@Component({
  selector: 'app-dawn-upgrade-icon',
  standalone: true,
  imports: [DawnIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'dawn-upgrade-icon',
    '[class.dawn-upgrade-icon--framed]': 'framed()',
    '[class.dawn-upgrade-icon--cream]': 'tone() === "cream"',
    '[class.dawn-upgrade-icon--crimson]': 'tone() === "crimson"',
    '[class.dawn-upgrade-icon--sage]': 'tone() === "sage"',
    '[attr.role]': 'ariaLabel() ? "img" : null',
    '[attr.aria-label]': 'ariaLabel() || null',
    '[attr.aria-hidden]': 'ariaLabel() ? null : "true"'
  },
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        line-height: 0;
      }
      :host.dawn-upgrade-icon--framed {
        background-color: var(--dawn-void);
        border: 1.5px solid var(--dawn-sage);
        border-radius: 4px;
        padding: 3px;
      }
      :host.dawn-upgrade-icon--framed.dawn-upgrade-icon--cream {
        border-color: var(--dawn-cream);
      }
      :host.dawn-upgrade-icon--framed.dawn-upgrade-icon--crimson {
        border-color: var(--dawn-crimson);
      }
      .dawn-upgrade-sprite {
        display: block;
        background-repeat: no-repeat;
        image-rendering: pixelated;
        image-rendering: crisp-edges;
      }
    `
  ],
  template: `
    @if (hasAtlasTile()) {
      <span
        class="dawn-upgrade-sprite"
        [style.width.px]="displaySizePx()"
        [style.height.px]="displaySizePx()"
        [style.backgroundImage]="sheetUrlCss"
        [style.backgroundSize]="backgroundSizeCss()"
        [style.backgroundPosition]="backgroundPositionCss()"
      ></span>
    } @else {
      <span
        class="dawn-upgrade-fallback"
        [style.width.px]="displaySizePx()"
        [style.height.px]="displaySizePx()"
        style="display:inline-flex;align-items:center;justify-content:center;"
      >
        <app-dawn-icon [name]="fallbackIconName()" [tone]="tone()" [size]="displaySizePx() >= 64 ? 30 : 18" />
      </span>
    }
  `
})
export class DawnUpgradeIconComponent {
  readonly iconId = input.required<AnyUpgradeIconId>();
  /** Escala entera obligatoria: 1 = 32×32 px nativo, 2 = 64×64 px (cero mixels). */
  readonly scale = input<1 | 2>(1);
  readonly framed = input<boolean>(true);
  readonly tone = input<DawnUpgradeIconTone>('sage');
  readonly ariaLabel = input<string | null>(null);

  readonly sheetUrlCss = `url('${DAWN_UPGRADE_ICON_SHEET_URL}')`;

  readonly hasAtlasTile = computed(() => this.iconId() in DAWN_UPGRADE_ICON_ATLAS);

  readonly fallbackIconName = computed<DawnIconName>(
    () => FALLBACK_ICON_MAP[this.iconId()] ?? 'star'
  );

  readonly displaySizePx = computed(() => DAWN_UPGRADE_ICON_TILE_PX * this.scale());

  readonly backgroundSizeCss = computed(() => {
    const tile = this.displaySizePx();
    return `${DAWN_UPGRADE_ICON_COLS * tile}px ${DAWN_UPGRADE_ICON_ROWS * tile}px`;
  });

  readonly backgroundPositionCss = computed(() => {
    const cell = DAWN_UPGRADE_ICON_ATLAS[this.iconId() as DawnUpgradeIconId];
    if (!cell) return '0px 0px';
    const tile = this.displaySizePx();
    return `${-cell.col * tile}px ${-cell.row * tile}px`;
  });
}
