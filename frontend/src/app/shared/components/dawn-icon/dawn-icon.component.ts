import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DawnIconName =
  | 'heart'
  | 'heart_empty'
  | 'shield'
  | 'skull'
  | 'soul'
  | 'tactical'
  | 'star'
  | 'book'
  | 'gear'
  | 'scroll'
  | 'play'
  | 'pause'
  | 'refresh'
  | 'arrow_up'
  | 'arrow_down'
  | 'chevron_right'
  | 'check'
  | 'swap'
  | 'move'
  | 'portrait'
  | 'landscape'
  | 'sound_on'
  | 'sound_off'
  | 'close';

export type DawnIconTone = 'inherit' | 'cream' | 'crimson' | 'sage' | 'slate' | 'void';

/**
 * Iconografía pixel-art estandarizada en SVG 16×16 usando estrictamente la paleta de 5 colores
 * (--dawn-void, --dawn-slate, --dawn-sage, --dawn-cream, --dawn-crimson).
 * Elimina emojis nativos del SO para garantizar estética idéntica en PC, Android e iOS.
 */
@Component({
  selector: 'app-dawn-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'dawn-icon-host',
    '[class.dawn-icon--cream]': 'tone() === "cream"',
    '[class.dawn-icon--crimson]': 'tone() === "crimson"',
    '[class.dawn-icon--sage]': 'tone() === "sage"',
    '[class.dawn-icon--slate]': 'tone() === "slate"',
    '[class.dawn-icon--void]': 'tone() === "void"',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[attr.aria-hidden]': 'ariaLabel() ? null : "true"',
    '[attr.aria-label]': 'ariaLabel() || null',
    '[attr.role]': 'ariaLabel() ? "img" : null'
  },
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        vertical-align: middle;
        color: currentColor;
      }
      :host.dawn-icon--cream {
        color: var(--dawn-cream);
      }
      :host.dawn-icon--crimson {
        color: var(--dawn-crimson);
      }
      :host.dawn-icon--sage {
        color: var(--dawn-sage);
      }
      :host.dawn-icon--slate {
        color: var(--dawn-slate);
      }
      :host.dawn-icon--void {
        color: var(--dawn-void);
      }
      svg {
        width: 100%;
        height: 100%;
        display: block;
      }
    `
  ],
  template: `
    <svg viewBox="0 0 16 16" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">
      @switch (name()) {
        @case ('heart') {
          <path d="M3 3h3v1h1v1h2V4h1V3h3v1h1v4h-1v2h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3V8H2V4h1V3z" />
        }
        @case ('heart_empty') {
          <path
            d="M3 3h3v1h1v1h2V4h1V3h3v1h1v4h-1v2h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3V8H2V4h1V3zm1 2v3h1v1h1v1h1v1h2v-1h1V9h1V8h1V5h-2v1H9v1H7V6H6V5H4z"
          />
        }
        @case ('shield') {
          <path d="M3 2h10v6h-1v3h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4V8H3V2zm2 2v4h1v2h1v1h2v-1h1V8h1V4H5z" />
          <rect x="7" y="5" width="2" height="5" />
        }
        @case ('skull') {
          <path
            d="M4 2h8v1h1v1h1v5h-1v2h-1v2h-2v-1H9v1H7v-1H6v1H4v-2H3V9H2V4h1V3h1V2zm1 4v2h2V6H5zm4 0v2h2V6H9zM7 9v1h2V9H7z"
          />
        }
        @case ('soul') {
          <path d="M7 1h2v3h1v2h2v1h3v2h-3v1h-2v2H9v3H7v-3H6v-2H4V9H1V7h3V6h2V4h1V1z" />
        }
        @case ('tactical') {
          <path d="M7 1h2v2h2v2h2v2h2v2h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1V7h2V5h2V3h2V1zm0 4v2H5v2h2v2h2V9h2V7H9V5H7z" />
        }
        @case ('star') {
          <path d="M7 1h2v4h4v2h-2v1h-1v1h1v3h1v2h-2v-1H9v-1H7v1H6v1H4v-2h1V9h1V8H5V7H3V5h4V1z" />
        }
        @case ('book') {
          <path
            d="M2 3h5v1h2V3h5v10H9v-1H7v1H2V3zm2 2v6h3V5H4zm5 0v6h3V5H9z"
          />
        }
        @case ('gear') {
          <path
            d="M7 1h2v2h1v1h2V3h1v2h-1v2h2v2h-2v2h1v2h-1v-1h-2v1H9v2H7v-2H6v-1H4v1H3v-2h1V9H2V7h2V5H3V3h1v1h2V3h1V1zm0 5v4h2V6H7z"
          />
        }
        @case ('scroll') {
          <path
            d="M3 2h10v2h1v2h-2v6h2v2H4v-2H2V4h1V2zm1 2v8h6V4H4zm1 2h4v1H5V6zm0 2h4v1H5V8zm0 2h3v1H5v-1z"
          />
        }
        @case ('play') {
          <path d="M4 2h2v1h2v1h2v1h2v2h1v2h-1v2h-2v1H8v1H6v1H4V2z" />
        }
        @case ('pause') {
          <rect x="3" y="2" width="4" height="12" />
          <rect x="9" y="2" width="4" height="12" />
        }
        @case ('refresh') {
          <path
            d="M5 2h6v1h2v2h1v2h-2V5h-1V4H5v1H4v2H2V5h1V3h2V2zm7 6h2v3h-1v2h-2v1H5v-1H3v-2H2V9h2v2h1v1h6v-1h1V8z"
          />
          <path d="M11 4h4v4h-1V7h-1V6h-1V5h-1V4z" />
        }
        @case ('arrow_up') {
          <path d="M7 3h2v2h2v2h2v2h1v2H2V9h1V7h2V5h2V3z" />
        }
        @case ('arrow_down') {
          <path d="M2 5h12v2h-1v2h-2v2H9v2H7v-2H5V9H3V7H2V5z" />
        }
        @case ('chevron_right') {
          <path d="M5 3h2v2h2v2h2v2H9v2H7v2H5v-2h2V9h2V7H7V5H5V3z" />
        }
        @case ('check') {
          <path d="M13 3h2v2h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H6v-1H5v-1H4V9H3V8H2V6h2v1h1v1h1v1h2V8h1V7h1V6h1V5h1V4h1V3z" />
        }
        @case ('swap') {
          <path d="M9 2h2v1h1v1h1v1h1v2h-1v1h-1v1h-1V7H3V5h8V3H9V2zM5 7h2v2h6v2H5v2h2v1H5v-1H4v-1H3v-1H2V9h1V8h1V7h1z" />
        }
        @case ('move') {
          <path d="M7 1h2v2h1v1H6V3h1V1zM7 12h2v3H7v-1H6v-1h4v1H9v1H7v-3zM1 7h3v2H1V7zm11 0h3v2h-3V7zM7 4h2v8H7V4zM4 7h8v2H4V7z" />
        }
        @case ('portrait') {
          <path d="M4 1h8v14H4V1zm2 2v9h4V3H6zm1 10v1h2v-1H7z" />
        }
        @case ('landscape') {
          <path d="M1 4h14v8H1V4zm2 2v4h9V6H3zm10 1v2h1V7h-1z" />
        }
        @case ('sound_on') {
          <path d="M2 6h3v4H2V6zm3-1h1V4h1V3h2v10H7v-1H6v-1H5V5zm6 1h1v4h-1V6zm2-2h1v8h-1V4z" />
        }
        @case ('sound_off') {
          <path d="M2 6h3v4H2V6zm3-1h1V4h1V3h2v10H7v-1H6v-1H5V5zm6 1h1v1h1V6h1v1h-1v2h1v1h-1V9h-1v1h-1V9h1V7h-1V6z" />
        }
        @case ('close') {
          <path d="M3 3h2v1h1v1h1v1h2V5h1V4h1V3h2v2h-1v1h-1v1h-1v2h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H7v1H6v1H5v1H3v-2h1v-1h1v-1h1V7H5V6H4V5H3V3z" />
        }
      }
    </svg>
  `
})
export class DawnIconComponent {
  readonly name = input.required<DawnIconName>();
  readonly size = input<number>(14);
  readonly tone = input<DawnIconTone>('inherit');
  readonly ariaLabel = input<string | null>(null);
}
