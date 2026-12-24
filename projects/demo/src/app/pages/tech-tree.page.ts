import { ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, signal, viewChild, viewChildren } from '@angular/core';
import { FlowchartDirective, FlowchartSceneComponent, GraphCameraComponent, GraphCameraState } from '@daxur-studios/mermaid-runtime';
import { EXTRA, EXTRA_LINKS, LINKS, TECHS } from './tech-tree.fixture';

/** One selector and the same reading order in comparison mode. */
const STYLES = [
  { id: 'epochs', name: 'Eras', number: 'I' },
  { id: 'atlas', name: 'Atlas', number: 'II' },
  { id: 'manuscript', name: 'Manuscript', number: 'III' },
] as const;
/** Compare is a temporary view, so reopening the demo restores the last single theme. */
const THEME_KEY = 'demo.tech-tree.theme';

function preferredTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return STYLES.find(style => style.id === saved)?.id ?? STYLES[0].id;
  } catch {
    return STYLES[0].id;
  }
}

/** Repeat one engraved segment around the seal. Tall and short rays alternate on compass roses. */
function seal(points: number, ray: string, alternate = ray) {
  return Array.from({ length: points }, (_, index) => ({
    angle: index * 360 / points, path: index % 2 ? alternate : ray,
  }));
}

/** Shapes share a 33-unit enamel centre and fit inside a 44-unit radius. */
const SEALS: Record<string, ReturnType<typeof seal>> = {
  Stone: seal(6, 'M-17 -28L-10 -37H10L17 -28Z'),
  Bronze: seal(8, 'M-14 -30L0 -44L14 -30L0 -34Z'),
  Print: seal(12, 'M-9 -31Q-13 -39 0 -42Q13 -39 9 -31L0 -35Z'),
  Industrial: seal(12, 'M-8 -31L-6 -42H6L8 -31Z'),
  Electronic: seal(8, 'M-11 -31L-5 -37V-42H5V-37L11 -31Z'),
  Future: seal(16, 'M-7 -32L0 -44L7 -32Z', 'M-6 -32L0 -38L6 -32Z'),
  Speculative: seal(8, 'M-13 -30L-5 -36L0 -44L5 -36L13 -30Z', 'M-10 -30L0 -37L10 -30Z'),
};
type Style = typeof STYLES[number]['id'] | 'compare';
/** Leave room for labels, a status badge and connectors between pieces. */
const CELL = { width: 276, height: 114 };
/** Keep the horizontal curve beneath the solid part of the emblem. */
const CURVE_INSET_PX = 91;
/** Frame several ranks without sacrificing the text at a narrow window size. */
const RANKS_IN_VIEW = 5;
const MIN_READING_SCALE = .74;
const MAX_READING_SCALE = 1.22;
const IMMEDIATE = { animate: false };

/** One Mermaid layout feeds interchangeable artwork and synchronised cameras. */
@Component({
  imports: [FlowchartDirective, FlowchartSceneComponent, GraphCameraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tech-tree.page.html',
  styleUrl: './tech-tree.page.scss',
})
export class TechTreePage {
  protected readonly styles = STYLES;
  protected readonly seals = SEALS;
  protected readonly contours = Array.from({ length: 15 }, (_, i) => i);

  protected reveal(id: string, event: FocusEvent): void {
    if ((event.target as HTMLElement).matches(':focus-visible')) this.jump(id);
  }
  protected readonly look = signal<Style>(preferredTheme());
  protected readonly rows = computed(() => STYLES.filter(s => this.look() === 'compare' || this.look() === s.id));
  protected readonly showDetails = signal(false);
  protected readonly selected = signal('irrigation');
  protected readonly research = signal('irrigation');
  protected readonly dense = signal(false);
  protected readonly direction = signal<'LR' | 'TD'>('LR');
  protected readonly cell = computed(() => ({ ...CELL, curveInset: this.direction() === 'LR' ? CURVE_INSET_PX : 0 }));
  protected readonly all = computed(() => this.dense() ? [...TECHS, ...EXTRA] : TECHS);
  protected readonly links = computed(() => this.dense() ? [...LINKS, ...EXTRA_LINKS] : LINKS);
  protected readonly tech = computed(() => this.all().find(t => t.id === this.selected()) ?? TECHS[2]);
  protected readonly prerequisites = computed(() => this.links().filter(e => e.to === this.selected()).map(e => e.from));
  protected readonly unlocks = computed(() => this.links().filter(e => e.from === this.selected()).map(e => e.to));
  protected readonly chapters = [
    { id: 'irrigation', name: 'Agriculture' }, { id: 'power', name: 'Industry' }, { id: 'ai', name: 'Intelligence' },
  ];
  protected readonly stateNames: Record<string, string> = {
    complete: 'Known', running: 'Researching', available: 'Available', undone: 'Locked',
  };
  protected readonly pieces = computed(() => this.all().map(t => ({
    ...t, state: this.research() === t.id ? 'running' : t.status,
  })));
  private readonly chart = viewChild.required(FlowchartDirective);
  private readonly layout = computed(() => this.chart().layout());
  protected readonly cameras = viewChildren(GraphCameraComponent);
  private readonly first = viewChild.required<ElementRef<HTMLElement>>('pane');
  private readonly destroyRef = inject(DestroyRef);
  private leader = 0;
  private size = { width: 0, height: 0 };
  private fit = false;

  ngAfterViewInit(): void {
    const observer = new ResizeObserver(([entry]) => {
      const old = this.size;
      this.size = entry.contentRect;
      if (!this.layout()?.positions.size) return;
      if (!old.width) return this.focus();
      if (this.fit) return this.overview();
      const state = this.cameras()[0].cameraState();
      this.move({ ...state, x: state.x + (this.size.width - old.width) / 2, y: state.y + (this.size.height - old.height) / 2 });
    });
    observer.observe(this.first().nativeElement);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  protected switchStyle(style: Style): void {
    this.leader = 0;
    this.look.set(style);
    if (style === 'compare') return;
    try {
      localStorage.setItem(THEME_KEY, style);
    } catch {
      // Keep the in-memory selection if browser storage is disabled.
    }
  }

  protected name(id: string): string {
    return this.all().find(t => t.id === id)?.title ?? id;
  }

  protected toggleDensity(): void {
    if (this.selected().startsWith('extra')) this.selected.set('markets');
    this.dense.update(active => !active);
  }

  protected jump(id: string): void {
    this.selected.set(id);
    this.focus();
  }

  protected focus(): void {
    const layout = this.layout();
    const p = layout?.positions.get(this.selected());
    if (!layout || !p || !this.size.width) return;
    const { width, height } = this.size;
    const across = this.direction() === 'LR';
    const scale = Math.min(MAX_READING_SCALE, Math.max(MIN_READING_SCALE, width / (RANKS_IN_VIEW * CELL.width)), height / ((across ? 2 : 3) * CELL.height));
    const fork = ['irrigation', 'preservation', 'robotics', 'orbit'].includes(this.selected());
    const y = across && fork && !this.dense() ? layout.height / 2 : p.y;
    const x = !across && fork && !this.dense() && width > 550 ? layout.width / 2 : p.x;
    this.fit = false;
    this.move({ scale, x: this.offset(width, layout.width, x, scale), y: this.offset(height, layout.height, y, scale) });
  }

  private offset(view: number, extent: number, centre: number, scale: number): number {
    if (extent * scale <= view) return (view - extent * scale) / 2;
    return Math.max(view - extent * scale, Math.min(0, view / 2 - centre * scale));
  }

  protected overview(): void {
    const layout = this.layout();
    if (!layout?.width || !layout.height) return;
    this.fit = true;
    const { width, height } = this.size;
    const scale = Math.min(width / layout.width, height / layout.height);
    this.move({ scale, x: (width - layout.width * scale) / 2, y: (height - layout.height * scale) / 2 });
  }

  protected interact(index: number): void {
    this.leader = index;
    this.fit = false;
  }

  protected sync(index: number, state: GraphCameraState): void {
    if (index === this.leader && this.layout()?.positions.size) this.move(state, index);
  }

  private move(state: GraphCameraState, except = -1): void {
    this.cameras().forEach((camera, index) => {
      if (index !== except) camera.setCameraState(state, IMMEDIATE);
    });
  }
}
