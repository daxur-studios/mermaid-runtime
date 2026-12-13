import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, TemplateRef, afterNextRender, afterRenderEffect, computed, effect, inject, input, linkedSignal, signal, untracked, viewChild, viewChildren } from '@angular/core';
import { GraphCanvasComponent, GraphRect, MermaidRuntime } from '@daxur-studios/mermaid-runtime';
import { layoutPreviews } from './preview-layout';

/** Fixed regions occupied by the Trip breadcrumb, banner, zoom controls and optional minimap. */
const TOP_CHROME = 44;
const BANNER_HALF_WIDTH = 174;
const CONTROLS = { width: 236, height: 54 };
const MAP = { width: 188, height: 176 };
/** Let a wheel burst or camera animation finish before splitting a combined card. */
const IDLE_MS = 200;
/** Initial composition for the requested example only, with room for a wide preview. */
const SAMPLE_SPACE = 490;
const SAMPLE_FRACTION = 0.46;

/**
 * Screen-space presentation for the Trip experiment. The page owns the evidence
 * and the connection, so a placement change cannot restart a browser check.
 */
@Component({
  selector: 'demo-trip-previews',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trip-previews.component.html',
  styleUrl: './trip-previews.component.scss',
})
export class TripPreviewsComponent {
  readonly canvas = input.required<GraphCanvasComponent>();
  readonly steps = input.required<MermaidRuntime.Node[]>();
  readonly content = input.required<TemplateRef<{ $implicit: MermaidRuntime.Node }>>();
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('zoom');
  private readonly bodies = viewChildren<ElementRef<HTMLElement>>('body');
  private readonly sizeButtons = viewChildren<ElementRef<HTMLButtonElement>>('sizeButton');
  private readonly focusStep = signal<string | null>(null);
  private exampleView: { bounds: GraphRect; x: number; y: number } | null = null;
  protected readonly modal = signal(false);
  private readonly size = signal({ width: 0, height: 0 });
  private readonly ids = computed(() => this.steps().map(s => s.id).join('/'));
  protected readonly active = linkedSignal(() => this.ids().split('/')[0]);
  protected readonly expanded = linkedSignal(() => { this.ids(); return false; });
  private readonly grouped = signal(false);
  private readonly moving = signal(false);
  private readonly scroll = new Map<string, number>();

  /** Transform the same scene rectangles the minimap uses, even when the minimap is hidden. */
  private readonly scene = computed(() => {
    const ids = this.ids();
    const canvas = this.canvas();
    const area = this.size();
    if (!ids || canvas.renderStatus().phase !== 'stable' || !area.width || !area.height) return null;
    const view = canvas.minimapViewportRect();
    if (!view) return null;
    const scale = area.width / view.width;
    const obstacles: GraphRect[] = [
      { x: 0, y: 0, width: area.width / 2 + BANNER_HALF_WIDTH, height: TOP_CHROME },
      { x: area.width - CONTROLS.width, y: area.height - CONTROLS.height, ...CONTROLS },
    ];
    if (canvas.showMinimap()) obstacles.push({ x: area.width - MAP.width, y: area.height - MAP.height, ...MAP });
    const nodes = new Map<string, GraphRect>();
    for (const { id, rect } of canvas.minimapNodes()) {
      const box = { x: (rect.x - view.x) * scale, y: (rect.y - view.y) * scale,
        width: rect.width * scale, height: rect.height * scale };
      nodes.set(id, box);
      obstacles.push(box);
    }
    // A collapsed phase has no visible child anchor. Keep its evidence in details.
    const steps = untracked(this.steps);
    if (steps.some(step => !nodes.has(step.id))) return null;
    return { area, obstacles, targets: steps.map(step => ({ rect: nodes.get(step.id)!, type: step.type ?? '' })) };
  });

  private readonly normal = computed(() => {
    const scene = this.scene();
    if (!scene) return [];
    return layoutPreviews(scene.area, scene.obstacles, scene.targets, false, this.grouped(), this.moving());
  });
  private readonly large = computed(() => {
    const scene = this.scene();
    return scene ? layoutPreviews(scene.area, scene.obstacles, scene.targets, true) : [];
  });
  private readonly boxes = computed(() => this.expanded() ? this.large() : this.normal());
  readonly shown = computed(() => this.modal() || this.boxes().length > 0);
  protected readonly selected = computed(() => this.steps().find(step => step.id === this.active()) ?? this.steps()[0]);
  protected readonly shared = computed(() => this.boxes().length === 1 && this.steps().length === 2);
  protected readonly highlight = computed(() => this.shared()
    ? this.scene()?.targets[this.steps().indexOf(this.selected())]?.rect : null);
  protected readonly cards = computed(() => this.boxes().map((box, i) => {
    const step = this.shared() ? this.selected() : this.steps()[i];
    const offset = box.offsets[this.shared() ? this.steps().indexOf(step) : 0];
    return { id: this.steps()[i].id, step, box, offset };
  }));

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        this.size.set({ width, height });
        const previous = this.exampleView;
        if (!previous) return;
        const current = this.canvas().minimapViewportRect();
        this.exampleView = null;
        // A resize alone changes the visible extent, not the top-left scene
        // coordinate. A pan, zoom or a replacement graph owns its own framing.
        if (previous.bounds === this.canvas().minimapContentRect() &&
            current?.x === previous.x && current.y === previous.y) this.frameExample();
      });
      observer.observe(this.host.nativeElement);
      destroy.onDestroy(() => observer.disconnect());
    });
    effect(() => {
      this.ids();
      this.scroll.clear();
      this.focusStep.set(null);
      this.grouped.set(false);
      this.modal.set(false);
      this.dialog().nativeElement.close();
    });
    // The template outlet creates its rows after property bindings. Restore only
    // after insertion so a new panel cannot clamp its scroll position to zero.
    afterRenderEffect(() => {
      for (const { nativeElement } of this.bodies()) {
        nativeElement.scrollTop = this.scroll.get(nativeElement.dataset['step']!) ?? 0;
      }
    });
    afterRenderEffect(() => {
      const id = this.focusStep();
      if (!id) return;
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
      if (!this.moving() && !this.expanded()) this.grouped.set(this.shared());
      if (this.expanded() && !this.large().length) this.expanded.set(false);
    });
  }

  protected toggleSize(step: MermaidRuntime.Node): void {
    this.selectStep(step.id);
    this.focusStep.set(step.id);
    const larger = this.large()[0];
    const current = this.cards().find(card => card.step.id === step.id)?.box;
    if (!this.expanded() && (!larger || (current && (larger.width <= current.width || larger.height <= current.height)))) {
      // Only an explicit enlargement can cover the graph. Escape returns to the anchor.
      this.modal.set(true);
      this.dialog().nativeElement.showModal();
    } else {
      this.expanded.update(value => !value);
    }
  }

  protected closeDialog(): void {
    if (this.modal()) this.focusStep.set(this.active());
    this.modal.set(false);
  }

  /** Fit the requested example until the user takes control of the camera. */
  frameExample(): void {
    const { width, height } = this.size();
    const bounds = this.canvas().minimapContentRect();
    if (!bounds?.width || !height || !width) return;
    if (width < SAMPLE_SPACE) {
      this.canvas().fitAll();
      return;
    }
    const space = Math.min(SAMPLE_SPACE, width * SAMPLE_FRACTION);
    const scale = Math.min((width - space) / bounds.width, height / bounds.height);
    if (this.canvas().restoreView({ centerX: 0.5 - space / (2 * bounds.width * scale), centerY: 0.5, scale })) {
      const view = this.canvas().minimapViewportRect();
      if (view) this.exampleView = { bounds, x: view.x, y: view.y };
    }
  }

  protected onTabKey(event: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const list = event.currentTarget as HTMLElement;
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : Number(this.active() === this.steps()[0].id);
    this.selectStep(this.steps()[index].id);
    list.querySelectorAll('button')[index].focus({ preventScroll: true });
  }

  /** Selecting a running node also brings its preview forward. */
  selectStep(id: string): void {
    if (!this.steps().some(step => step.id === id)) return;
    // The last scroll event may still be waiting for the next animation frame.
    for (const { nativeElement } of this.bodies()) {
      this.rememberScroll(nativeElement.dataset['step']!, nativeElement);
    }
    this.active.set(id);
  }

  protected rememberScroll(id: string, element: HTMLElement): void {
    this.scroll.set(id, element.scrollTop);
  }
}
