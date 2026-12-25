import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, TemplateRef, afterNextRender,
  afterRenderEffect, computed, effect, inject, input, linkedSignal, output, signal, viewChild, viewChildren,
} from '@angular/core';
import type { GraphCanvasComponent } from '../graph-canvas/graph-canvas.component';
import type { GraphRect } from '../graph-camera/graph-camera.component';
import type { MermaidRuntime } from '../task-graph-model';
import { edgeBounds } from './edge-bounds';
import { layoutPreviews, MAX_TARGETS } from './preview-layout';

/** Reserve the built-in breadcrumb, banner and controls in viewport pixels. */
const TOP_CHROME = 44;
const BANNER_HALF_WIDTH = 174;
const CONTROLS = { width: 236, height: 54 };
const MAP = { width: 188, height: 176 };
/**
 * The search button at rest, and with the run result and failure buttons on the row below.
 * The button spans 42 px from the edge. Cards also keep their own padding, so reserving all of
 * it would refuse a card that clears the button.
 */
const SEARCH = { width: 32, height: TOP_CHROME };
const FAILURES = { width: 330, height: 84 };
/** Let a wheel burst or camera animation finish before splitting a combined card. */
const IDLE_MS = 200;
/** Scope tab and panel relationships to this viewer, independent of user-supplied identifiers. */
let nextInstance = 0;

type Preview<T> = MermaidRuntime.ActivityPreview<T>;

/** Cache path and label bounds in scene units so pan and status ticks never walk the SVG. */
function measureEdges(viewport: Element): GraphRect[] {
  const scene = viewport.querySelector<HTMLElement>('.graph-camera__scene');
  if (!scene) return [];
  const origin = scene.getBoundingClientRect();
  const scale = new DOMMatrixReadOnly(getComputedStyle(scene).transform).a;
  if (!scale) return [];
  const edges = scene.querySelectorAll('.graph-canvas__mermaid > svg :is(.flowchart-link, .edgeLabel)');
  return Array.from(edges).flatMap(edge => {
    const rect = edge.getBoundingClientRect();
    if (!rect.width && !rect.height) return [];
    const boxes = edge instanceof SVGPathElement && rect.width && rect.height ? edgeBounds(edge, rect) : [rect];
    return boxes.map(box => ({ x: (box.x - origin.left) / scale, y: (box.y - origin.top) / scale,
      width: box.width / scale, height: box.height / scale }));
  });
}

/**
 * Show live evidence in an app panel or next to graph nodes in the overlay slot.
 * The host owns the data and any connections. Placement never moves the camera.
 */
@Component({
  selector: 'mr-activity-previews',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.activity-previews--floating]': '!!canvas()' },
  templateUrl: './activity-previews.component.html',
  styleUrl: './activity-previews.component.scss',
})
export class ActivityPreviewsComponent<T = unknown> {
  /** Active attempts in graph order. Use a distinct, stable id for each. */
  readonly items = input.required<readonly Preview<T>[]>();
  /** Required host template. Its implicit value is item.data, with item and inline also available. */
  // Infer T from items alone. An untyped ng-template would widen itemSelected.data to unknown.
  readonly content = input.required<TemplateRef<{ $implicit: NoInfer<T>; item: Preview<NoInfer<T>>; inline: boolean }>>();
  /** Optional tab or card heading template receiving the item. Defaults to its text label. */
  readonly heading = input<TemplateRef<{ $implicit: Preview<NoInfer<T>> }> | null>(null);
  /** Supply the enclosing canvas in its overlay slot. Omit for an inline list anywhere. */
  readonly canvas = input<GraphCanvasComponent | null>(null);
  /** Extra obstacles in canvas viewport pixels, e.g. projected menus. Defaults to none. */
  readonly reserved = input<readonly GraphRect[]>([]);
  /** With more than five fully visible attempts, send all to details or try a subset near the graph. */
  readonly overflow = input<'sidebar' | 'subset'>('sidebar');
  /** Attempts kept inline by the user. Omit (null) to hide both placement controls. */
  readonly dismissedIds = input<readonly string[] | null>(null);
  /** Only explicit dismiss and restore actions change the host's list of attempt ids. */
  readonly dismissedIdsChange = output<readonly string[]>();
  /** Raised when selecting a preview by tab, enlargement or select(). */
  readonly itemSelected = output<Preview<T>>();

  protected readonly prefix = 'mr-preview-' + nextInstance++ + '-';
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('zoom');
  private readonly bodies = viewChildren<ElementRef<HTMLElement>>('body');
  private readonly sizeButtons = viewChildren<ElementRef<HTMLButtonElement>>('sizeButton');
  private readonly focusStep = signal<string | null>(null);
  private readonly size = signal({ width: 0, height: 0 });
  private readonly trail = signal<GraphRect | null>(null);
  private readonly edges = signal<GraphRect[]>([]);
  private readonly active = computed(() => this.items().length > 0);
  // A new frame, row or label should update the content without rerunning placement.
  private readonly anchors = computed(() => this.items().map(item => ({
    id: item.id, nodeId: item.nodeId ?? item.id, size: item.size ?? 'compact',
  })), { equal: (a, b) => a.length === b.length && a.every((v, i) =>
    v.id === b[i].id && v.nodeId === b[i].nodeId && v.size === b[i].size) });
  private readonly ids = computed(() => this.anchors().map(item => item.id));
  private readonly recent = linkedSignal<string[], string[]>({
    source: this.ids,
    computation: (ids, previous) => previous?.value.filter(id => ids.includes(id)) ?? [],
  });
  protected readonly expanded = linkedSignal<string[], string | null>({
    source: this.ids,
    computation: (ids, previous) => previous?.value != null && ids.includes(previous.value) ? previous.value : null,
  });
  protected readonly modalId = signal<string | null>(null);
  protected readonly modalItem = computed(() => this.items().find(item => item.id === this.modalId()));
  private readonly grouped = signal(false);
  private readonly moving = signal(false);
  private readonly scroll = new Map<string, { top: number; left: number }>();

  /** Transform the same scene rectangles the minimap uses, even when the map is hidden. */
  private readonly scene = computed(() => {
    const canvas = this.canvas();
    const area = this.size();
    if (!canvas || !this.anchors().length || canvas.renderStatus().phase !== 'stable' || !area.width || !area.height) return null;
    const view = canvas.minimapViewportRect();
    if (!view?.width) return null;
    const scale = area.width / view.width;
    const obstacles: GraphRect[] = [
      ...this.reserved(),
      { x: 0, y: 0, width: area.width / 2 + BANNER_HALF_WIDTH, height: TOP_CHROME },
    ];
    if (canvas.cameraControlsPlacement() === 'built-in') {
      obstacles.push({ x: area.width - CONTROLS.width, y: area.height - CONTROLS.height, ...CONTROLS });
    }
    if (canvas.showMinimap() && canvas.minimapPlacement() === 'built-in') {
      obstacles.push({ x: area.width - MAP.width, y: area.height - MAP.height, ...MAP });
    }
    if (canvas.findPlacement() === 'built-in') {
      const failed = canvas.showFailures() && canvas.failures().length > 0;
      const size = failed ? FAILURES : canvas.showSearch() ? SEARCH : null;
      if (size) obstacles.push({ x: area.width - size.width, y: 0, ...size });
    }
    const trail = this.trail();
    if (trail) obstacles.push(trail);
    const project = (rect: GraphRect) => ({ x: (rect.x - view.x) * scale, y: (rect.y - view.y) * scale,
      width: rect.width * scale, height: rect.height * scale });
    const nodes = new Map<string, GraphRect>();
    for (const { id, rect } of canvas.minimapNodes()) {
      const box = project(rect);
      nodes.set(id, box);
      obstacles.push(box);
    }
    // Missing children in a collapsed group must not hide unrelated visible previews.
    // A dismissed step still occupies space as a node. Only its preview leaves the layout.
    const dismissed = new Set(this.dismissedIds());
    const targets = this.anchors().flatMap(({ nodeId, size, id }, index) => {
      const rect = nodes.get(nodeId);
      return rect && !dismissed.has(id) ? [{ rect, size, index, id }] : [];
    });
    if (targets.length) for (const rect of this.edges()) {
      if (rect.x + rect.width >= view.x && rect.y + rect.height >= view.y &&
          rect.x <= view.x + view.width && rect.y <= view.y + view.height) obstacles.push(project(rect));
    }
    return { area, obstacles, targets, flow: canvas.direction() };
  });

  /** Map selection history to the remaining targets only when the search needs a cap. */
  private readonly subsetOrder = computed(() => {
    const targets = this.scene()?.targets;
    if (!targets || targets.length <= MAX_TARGETS || this.overflow() !== 'subset') return undefined;
    const indices = new Map(targets.map((target, i) => [target.id, i]));
    return this.recent().map(id => indices.get(id)).filter(i => i !== undefined);
  });
  private readonly normal = computed(() => {
    const scene = this.scene();
    return scene ? layoutPreviews(scene.area, scene.obstacles, scene.targets, {
      grouped: this.grouped(), moving: this.moving(), flow: scene.flow, subsetOrder: this.subsetOrder(),
    }) : [];
  });
  private readonly large = computed(() => {
    const scene = this.scene();
    const enlarge = scene?.targets.findIndex(t => t.id === this.expanded()) ?? -1;
    return scene && enlarge >= 0 ? layoutPreviews(scene.area, scene.obstacles, scene.targets, {
      enlarge, flow: scene.flow, subsetOrder: this.subsetOrder(),
    }) : [];
  });
  private readonly boxes = computed(() => this.expanded() !== null ? this.large() : this.normal());
  protected readonly cards = computed(() => {
    const scene = this.scene();
    if (!scene) return [];
    return this.boxes().map(box => {
      const items = box.indices.map(i => this.items()[scene.targets[i].index]);
      const last = this.recent().find(id => items.some(item => item.id === id));
      const step = items.find(item => item.id === last) ?? items[0];
      const index = items.indexOf(step);
      const highlight = items.length > 1 ? scene.targets[box.indices[index]].rect : null;
      return { id: items[0].id, step, items, box, highlight, offset: box.offsets[index],
        large: items.some(item => item.id === this.expanded()) };
    });
  });
  /** Items without a floating card or tab, in input order. Bind these to an app sidebar. */
  readonly unplaced = computed(() => {
    if (!this.canvas()) return [];
    const placed = new Set(this.cards().flatMap(card => card.items.map(item => item.id)));
    return this.items().filter(item => !placed.has(item.id) && item.id !== this.modalId());
  });

  constructor() {
    const destroy = inject(DestroyRef);
    let measured: ReturnType<GraphCanvasComponent['renderStatus']> | null = null;
    afterRenderEffect(() => {
      const status = this.canvas()?.renderStatus();
      const viewport = this.host.nativeElement.closest('.graph-canvas__viewport');
      if (!viewport || status?.phase !== 'stable') {
        measured = null;
        this.edges.set([]);
        return;
      }
      if (!this.active() || measured === status) return;
      this.edges.set(measureEdges(viewport));
      measured = status;
    });
    afterRenderEffect(cleanup => {
      const canvas = this.canvas();
      const host = this.host.nativeElement;
      this.trail.set(null);
      const viewport = host.closest('.graph-canvas__viewport');
      if (!canvas || !viewport || !this.active() || canvas.renderStatus().phase !== 'stable' ||
          !canvas.showBreadcrumb() || canvas.breadcrumbPlacement() !== 'built-in') return;
      const trail = viewport.querySelector('.graph-canvas__breadcrumb');
      if (!trail) return;
      const measure = () => {
        const rect = trail.getBoundingClientRect();
        const area = host.getBoundingClientRect();
        this.trail.set({ x: rect.x - area.x, y: rect.y - area.y, width: rect.width, height: rect.height });
      };
      const observer = new ResizeObserver(measure);
      observer.observe(trail);
      measure();
      cleanup(() => observer.disconnect());
    });
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        this.size.set({ width, height });
      });
      observer.observe(this.host.nativeElement);
      destroy.onDestroy(() => observer.disconnect());
    });
    effect(() => {
      const ids = this.ids();
      for (const key of this.scroll.keys()) if (!ids.includes(key)) this.scroll.delete(key);
      if (!ids.length) {
        this.focusStep.set(null);
        this.grouped.set(false);
      }
      if (this.modalId() !== null && !this.modalItem()) {
        this.modalId.set(null);
        this.dialog().nativeElement.close();
      }
    });
    // The template outlet creates its rows after property bindings. Restore only
    // after insertion so a new panel cannot clamp its scroll position to zero.
    afterRenderEffect(() => {
      for (const { nativeElement } of this.bodies()) {
        const saved = this.scroll.get(nativeElement.dataset['step']!);
        if (saved) nativeElement.scrollTo(saved.left, saved.top);
      }
    });
    afterRenderEffect(() => {
      const id = this.focusStep();
      if (id === null) return;
      const target = this.sizeButtons().find(b => b.nativeElement.dataset['step'] === id);
      if (!target) return;
      target.nativeElement.focus({ preventScroll: true });
      this.focusStep.set(null);
    });
    effect(cleanup => {
      const scene = this.scene();
      if (!scene) return;
      this.moving.set(true);
      const timeout = setTimeout(() => this.moving.set(false), IDLE_MS);
      cleanup(() => clearTimeout(timeout));
    });
    effect(() => {
      if (!this.moving() && this.expanded() === null) this.grouped.set(this.normal().some(box => box.indices.length > 1));
      if (this.expanded() !== null && !this.large().length) this.expanded.set(null);
    });
  }

  protected changePlacement(id: string, inline: boolean): void {
    const ids = this.dismissedIds();
    if (!ids || ids.includes(id) !== inline) return;
    this.dismissedIdsChange.emit(inline ? ids.filter(key => key !== id) : [...ids, id]);
  }

  protected toggleSize(step: Preview<T>): void {
    this.select(step.id);
    this.focusStep.set(step.id);
    const current = this.cards().find(card => card.step.id === step.id);
    if (current?.large) {
      this.expanded.set(null);
      return;
    }
    if (current) {
      this.expanded.set(step.id);
      const larger = this.cards().find(card => card.large)?.box;
      if (larger && larger.width > current.box.width && larger.height > current.box.height) return;
      this.expanded.set(null);
    }
    // Cover the graph only on explicit enlargement, never during camera motion.
    this.modalId.set(step.id);
    this.dialog().nativeElement.showModal();
  }

  protected closeDialog(): void {
    this.focusStep.set(this.modalId());
    this.modalId.set(null);
  }

  protected onTabKey(event: KeyboardEvent, items: Preview<T>[], current: string): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const list = event.currentTarget as HTMLElement;
    const offset = event.key === 'ArrowLeft' ? -1 : 1;
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
      : (items.findIndex(s => s.id === current) + offset + items.length) % items.length;
    this.select(items[index].id);
    list.querySelectorAll('button')[index].focus({ preventScroll: true });
  }

  /** Bring a tab forward by attempt id. Unknown ids are ignored. */
  select(id: string): void {
    const item = this.items().find(step => step.id === id);
    if (!item) return;
    // The last scroll event may still be waiting for the next animation frame.
    for (const { nativeElement } of this.bodies()) {
      this.rememberScroll(nativeElement.dataset['step']!, nativeElement);
    }
    this.recent.update(ids => [id, ...ids.filter(key => key !== id)]);
    this.itemSelected.emit(item);
  }

  protected rememberScroll(id: string, element: HTMLElement): void {
    this.scroll.set(id, { top: element.scrollTop, left: element.scrollLeft });
  }
}
