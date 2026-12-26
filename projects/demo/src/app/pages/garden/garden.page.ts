import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal, viewChild } from '@angular/core';
import {
  FlowchartDirective, FlowchartSceneComponent, GraphCameraComponent, type MermaidRuntime,
} from '@daxur-studios/mermaid-runtime';
import { type Flower, FLOWERS, PETALS, VINES } from './garden.fixture';
import { growVine } from './garden-vine';

/** `seed` waits for its vines, `bud` can be opened, `bloom` is done. */
type Growth = 'seed' | 'bud' | 'bloom';

/** Each cell holds a 120px flower, its name plate and room for leaves between flowers. */
const CELL = { width: 252, height: 204, curveInset: 62 };
/** Flow downwards on phones so the names stay readable. */
const NARROW_QUERY = '(max-width: 700px)';
/** Start with something open, a choice to make and something still locked. */
const PLANTED = ['snowdrop', 'primrose'];
const FULL_TURN_DEG = 360;

/** Petal angles run from -180 to 180 so a closed bud can fold both sides upwards. */
function petalsOf(flower: Flower) {
  return flower.rings.flatMap(({ count, shape, turn = 0, scale = 1 }, ring) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (i * FULL_TURN_DEG / count + turn + FULL_TURN_DEG / 2) % FULL_TURN_DEG - FULL_TURN_DEG / 2;
      return { key: `${ring}-${i}`, path: PETALS[shape], angle: `${angle}deg`, scale };
    }));
}

/** Drawn once per flower. Growth only changes how the petals are posed. */
const BLOSSOMS = new Map(FLOWERS.map(flower => [flower.id, petalsOf(flower)]));

/** Nature-inspired example of custom Angular nodes and connectors on one shared layout. */
@Component({
  imports: [FlowchartDirective, FlowchartSceneComponent, GraphCameraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './garden.page.html',
  styleUrl: './garden.page.scss',
})
export class GardenPage {
  protected readonly cell = CELL;
  protected readonly vines = VINES;
  protected readonly flowers = FLOWERS;
  private readonly growthNames: Record<Growth, string> = { seed: 'Waiting', bud: 'Ready to open', bloom: 'In bloom' };
  protected readonly direction = signal<'LR' | 'TD'>(matchMedia(NARROW_QUERY).matches ? 'TD' : 'LR');
  protected readonly open = signal<ReadonlySet<string>>(new Set(PLANTED));
  protected readonly selectedId = signal('primrose');

  protected readonly nodes = computed(() => FLOWERS.map(flower => {
    const growth = this.growthOf(flower.id);
    return { ...flower, petals: BLOSSOMS.get(flower.id)!, growth, growthName: this.growthNames[growth] };
  }));
  protected readonly selected = computed(() => this.nodes().find(node => node.id === this.selectedId())!);
  /** Flowers still holding back the selected one. */
  protected readonly waitingFor = computed(() => this.missing(this.selectedId())
    .map(id => FLOWERS.find(flower => flower.id === id)!.title).join(' and '));
  protected readonly nextBud = computed(() => this.nodes().find(node => node.growth === 'bud'));

  private readonly injector = inject(Injector);
  private readonly chart = viewChild.required(FlowchartDirective);
  private readonly camera = viewChild.required(GraphCameraComponent);
  /** Artwork follows the layout only, so opening a flower never redraws a vine. */
  private readonly artwork = computed(() => new Map(
    (this.chart().layout()?.connectors ?? []).map(edge => [edge, growVine(edge.smooth)])));

  protected vine(edge: MermaidRuntime.FlowchartConnector) {
    return this.artwork().get(edge)!;
  }

  /** Positions settle just before Angular draws the scene, so measure it one render later. */
  protected fit(): void {
    afterNextRender(() => this.camera().fitAll({ animate: false }), { injector: this.injector });
  }

  protected choose(id: string): void {
    this.selectedId.set(id);
    if (this.growthOf(id) === 'bud') this.open.update(open => new Set(open).add(id));
  }

  protected openAll(): void {
    this.open.set(new Set(FLOWERS.map(flower => flower.id)));
  }

  protected replant(): void {
    this.open.set(new Set(PLANTED));
    this.selectedId.set('primrose');
  }

  /** Keep keyboard focus visible after zooming in, without moving the view on a click. */
  protected reveal(point: MermaidRuntime.FlowchartPoint, event: FocusEvent): void {
    const button = event.target as HTMLElement;
    if (!button.matches(':focus-visible')) return;
    const view = button.closest('mr-graph-camera')!.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    if (box.left < view.left || box.right > view.right || box.top < view.top || box.bottom > view.bottom) {
      this.camera().centerOn(point, { animate: false });
    }
  }

  private missing(id: string): string[] {
    return VINES.filter(vine => vine.to === id && !this.open().has(vine.from)).map(vine => vine.from);
  }

  private growthOf(id: string): Growth {
    if (this.open().has(id)) return 'bloom';
    return this.missing(id).length ? 'seed' : 'bud';
  }
}
