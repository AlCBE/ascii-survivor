import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output
} from '@angular/core';
import { EclipseForm, HeroConstellationStar, HeroDefinition } from '../../../game/models/game.models';
import {
  TAROT_CONSTELLATION_MAPS,
  TarotConstellationEdge
} from './hero-tarot-constellations';

const TONE_HEX: Record<HeroConstellationStar['tone'], string> = {
  cream: '#F3D7BF',
  sage: '#57705D',
  crimson: '#F2506E'
};

@Component({
  selector: 'app-hero-tarot-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-tarot-card.component.html',
  styleUrl: './hero-tarot-card.component.scss'
})
export class HeroTarotCardComponent {
  readonly hero = input.required<HeroDefinition>();
  readonly portraitUrl = input<string | null>(null);
  readonly eclipseForm = input<EclipseForm>('angel');
  readonly fallbackSpriteStyle = input<Record<string, string> | null>(null);
  readonly fallbackPortraitUrl = input<string | null>(null);
  readonly frontRevealed = output<void>();

  readonly flipped = linkedSignal<HeroDefinition['id'], boolean>({
    source: () => this.hero().id,
    computation: () => false
  });

  readonly activeStarIndex = linkedSignal<HeroDefinition['id'], number>({
    source: () => this.hero().id,
    computation: () => 0
  });

  readonly tarot = computed(() => this.hero().tarot ?? null);
  readonly constellation = computed(() => TAROT_CONSTELLATION_MAPS[this.hero().id]);

  readonly activeStar = computed<HeroConstellationStar | null>(() => {
    const stars = this.tarot()?.stars;
    if (!stars || stars.length === 0) {
      return null;
    }
    const idx = Math.min(Math.max(0, this.activeStarIndex()), stars.length - 1);
    return stars[idx];
  });

  readonly themeClass = computed(() => {
    const id = this.hero().id;
    if (id === 'eclipse') {
      return `tarot-card--eclipse tarot-card--eclipse-${this.eclipseForm()}`;
    }
    return `tarot-card--${id}`;
  });

  readonly displayTag = computed(() => {
    if (this.hero().id === 'eclipse') {
      return this.eclipseForm() === 'angel' ? 'ANG' : 'DEM';
    }
    return this.hero().tag;
  });

  readonly displayTagCrimson = computed(() => {
    if (this.hero().id === 'eclipse') {
      return this.eclipseForm() === 'demon';
    }
    return this.hero().accent === 'crimson';
  });

  readonly displayCardName = computed(() => {
    if (this.hero().id === 'eclipse') {
      return this.eclipseForm() === 'angel' ? 'AUREL · EL VELO' : 'VÉSPERA · EL PACTO';
    }
    return this.tarot()?.cardName ?? this.hero().name;
  });

  readonly portraitAlt = computed(() =>
    this.hero().id === 'eclipse'
      ? this.eclipseForm() === 'angel'
        ? 'Aurel'
        : 'Véspera'
      : this.hero().name
  );

  toggleFlip(): void {
    if (!this.tarot()) {
      return;
    }
    const wasFlipped = this.flipped();
    this.flipped.set(!wasFlipped);
    if (wasFlipped) {
      this.frontRevealed.emit();
    }
  }

  onCardKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.toggleFlip();
    }
  }

  selectStar(index: number, event: Event): void {
    event.stopPropagation();
    this.activeStarIndex.set(index);
  }

  starColor(tone: HeroConstellationStar['tone']): string {
    return TONE_HEX[tone];
  }

  isEdgeLit(edge: TarotConstellationEdge): boolean {
    const active = this.activeStarIndex();
    return edge.from === active || edge.to === active;
  }

  starPath(cx: number, cy: number, radius: number): string {
    const inner = radius * 0.28;
    return [
      `M${cx},${cy - radius}`,
      `L${cx + inner},${cy - inner}`,
      `L${cx + radius},${cy}`,
      `L${cx + inner},${cy + inner}`,
      `L${cx},${cy + radius}`,
      `L${cx - inner},${cy + inner}`,
      `L${cx - radius},${cy}`,
      `L${cx - inner},${cy - inner} Z`
    ].join(' ');
  }
}
