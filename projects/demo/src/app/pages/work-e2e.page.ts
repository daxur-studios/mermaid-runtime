import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, computed, effect, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { ActivityPreviewsComponent, MediaPreviewComponent, GraphRect, DEFAULT_FAR_ZOOM_SCALE, buildMermaidRuntimeConfig, GraphCanvasComponent, MermaidRuntime, NodeContextMenuEvent } from '@daxur-studios/mermaid-runtime';
import { decodeBookmark, DemoBookmark, encodeBookmark, hasBookmarkPath } from '../demo-bookmark';
import { DEMO_NODE_KINDS, REFRESH_ICON } from '../demo-node-kinds';
import { buildRandomDemo, createRandomSeed, DEFAULT_RANDOM_SIZE, FAILURE_REASONS, withFailureTarget, generateRandomFlow, hasActivity, normaliseSeed, previewMoment, RandomSize, readRandomLimit } from '../random-demo-data';
import { diagnosticEvidence, DIAGNOSTICS, DIAGNOSTIC_STEPS } from '../trip-diagnostics';
import { previewPort, TripBrowserPreview } from '../trip-browser-preview';
import { buildWorkDemo, CHECKS_GROUP, DEMO_END, DEMO_FAIL_TICK, DemoEnvironment, DemoView, PARALLEL_COUNTS } from '../work-demo-data';

/** Initial composition for the requested example only, with room for a wide preview. */
const SAMPLE_SPACE = 490;
/** A tabbed card with its pointer and a little clearance. */
const RANDOM_SPACE = 380;
const SAMPLE_FRACTION = 0.46;
/** Leave the outer anchors below the breadcrumb and above the zoom buttons. */
const SAMPLE_MARGIN = 62;
/** The first and last pointers on a crowded stack need extra clearance from card corners. */
const CROWDED_MARGIN = 78;
/** The preview overlay considers at most five fully visible attempts. */
const PREVIEW_LIMIT = 5;
/** Allow a second line of breadcrumbs in a narrow nested example. */
const WRAPPED_CHROME = 76;

/** Height of the built-in camera controls. */
const CONTROLS_HEIGHT = 54;

/** Which fixture the page shows: the hand-made trip creation flow, or a generated random graph. */
type DemoSource = 'trip' | 'random';

/** Wait for a burst of wheel or pointer events to finish before replacing a link. */
const CAMERA_IDLE_MS = 220;

/** The first quarter of the fourth step in Feature readiness. */
const FIRST_BROWSER_TICK = 3.25;
/** Three screenshots span the check between the third and fourth simulated steps. */
const BROWSER_START = Math.floor(FIRST_BROWSER_TICK);
const BROWSER_END = BROWSER_START + 1;
const BROWSER_ACTIONS = 3;
/** The local sample runs only on this branch of the single-trip fixture. */
const READINESS_GROUP = 'trip-1-phase-0';
const BROWSER_STEP = READINESS_GROUP + '-step-3';
/** Open the two active branches halfway through the simulated synchronization wait. */
const SYNC_GROUP = 'trip-1-phase-4';
const PARALLEL_TICK = DEMO_FAIL_TICK - 0.5;
/** Start diagnostics on the first observation so three more ticks show the full result. */
const DIAGNOSTIC_TICK = DEMO_FAIL_TICK - 0.75;
/** A bounded sample of nonmatching cache rows to exercise scrolling. */
const CACHE_ROWS = Array.from({ length: 12 }, (_, i) => 'DEMO-' + (1041 - i));

/** Inspect leaf evidence at any drill-down depth, including collapsed checks. */
function leaves(nodes: MermaidRuntime.Node[]): MermaidRuntime.Node[] {
  return nodes.flatMap(node => node.subgraph ? leaves(node.subgraph.nodes) : [node]);
}

/** Compare wider nodes with the runtime's standard 200 px label. */
const WIDE_TITLE_PX = 320;
const darkConfig = buildMermaidRuntimeConfig('dark', false);
const wideConfig = { ...darkConfig, flowchart: { ...darkConfig.flowchart, wrappingWidth: WIDE_TITLE_PX } };
type TitleMode = 'wrap' | 'wide' | 'short';

@Component({
  imports: [NgTemplateOutlet, ReactiveFormsModule, GraphCanvasComponent, ActivityPreviewsComponent, MediaPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './work-e2e.page.html',
  styleUrl: './work-e2e.page.scss',
})
export class WorkE2ePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly canvas = viewChild(GraphCanvasComponent);
  private readonly layer = viewChild.required('layer', { read: ElementRef<HTMLElement> });
  private readonly showDetails = viewChild<ElementRef<HTMLButtonElement>>('showDetails');
  private readonly previewFocus = signal<string | null>(null);
  private exampleView: { bounds: GraphRect; x: number; y: number } | null = null;
  protected readonly diagnosticOptions = DIAGNOSTICS;
  protected readonly evidenceFor = diagnosticEvidence;
  protected readonly counts = PARALLEL_COUNTS;
  private readonly parallelSample = signal(0);
  protected readonly crowded = computed(() => this.parallelSample() > PREVIEW_LIMIT);
  /** Match the distant node to its preview even when multiple checks use the same tool. */
  protected readonly previewLabel = (node: MermaidRuntime.Node) => this.previews().find(item => item.data.id === node.id)?.label;
  protected readonly hasDiagnostics = computed(() => this.source() === 'trip' && (!!this.diagnostics() || this.parallelSample() > 0));
  private frameSample: string | null = null;
  protected readonly rows = CACHE_ROWS;
  private pendingBookmark: DemoBookmark | null = null;
  protected readonly stress = this.route.snapshot.data['stress'] === true;
  private readonly form = inject(FormBuilder).nonNullable.group({
    trips: this.stress ? 5 : 1,
    environment: 'local' as DemoEnvironment,
    view: 'subflows' as DemoView,
    scenario: 'success',
    follow: false,
    motion: true,
    minimap: this.stress,
    linkView: false,
    inspector: true,
    bubbles: !this.stress,
    longLabels: false,
    titleMode: 'wrap' as TitleMode,
    commands: false,
    shapes: !this.stress,
    times: false,
    direction: 'LR' as 'TD' | 'LR',
    groupFlow: 'alternate' as 'alternate' | 'same',
    headed: false,
    simulatedFrames: false,
    parallelCount: 2,
    depot: 'North depot',
    speed: 250,
    randomSize: DEFAULT_RANDOM_SIZE as RandomSize,
  });
  protected readonly controls = this.form.controls;
  protected readonly settings = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  private readonly run = signal(0);
  protected readonly viewKey = computed(() => {
    const { view, direction, trips, groupFlow, longLabels, commands, shapes, titleMode } = this.settings();
    return JSON.stringify([this.run(), this.source(), this.diagnostics()?.id, this.seed(), this.size(), trips, view, direction, groupFlow, longLabels, commands, shapes, titleMode]);
  });
  protected readonly browser = new TripBrowserPreview();
  protected readonly port = this.stress ? null : previewPort(location.hostname, this.route.snapshot.queryParamMap.get('previewPort'));
  protected readonly tick = signal(0);
  protected readonly playing = signal(false);
  protected readonly diagnostics = computed(() => this.source() === 'trip' && !this.stress
    ? DIAGNOSTICS.find(option => option.id === this.settings().scenario) : undefined);
  protected readonly fail = computed(() => this.diagnostics() ? !!this.diagnostics()?.failedType : this.settings().scenario !== 'success');
  protected readonly optionsOpen = signal(this.stress);
  protected readonly path = signal<string[]>([]);
  protected readonly selected = signal<string | null>(null);
  private readonly actions = viewChild<ElementRef<HTMLElement>>('actions');
  protected readonly reserved = signal<GraphRect[]>([]);
  protected readonly menu = signal({ x: 0, y: 0 });
  protected readonly source = signal<DemoSource>('trip');
  protected readonly seed = signal(createRandomSeed());
  /** The random graph for the current seed and size; only built when the page shows one. */
  private readonly size = computed(() => this.settings().randomSize);
  private readonly generated = computed(() => generateRandomFlow(this.seed(), this.size()));
  protected readonly failureChoices = computed(() => {
    const types = new Set(this.generated().steps.filter(step => !step.skipped).map(step => step.type));
    return [...types].map(type => ({ type, reason: FAILURE_REASONS[type] }));
  });
  protected readonly flow = computed(() => {
    const graph = this.generated();
    const target = graph.steps.find(step => !step.skipped && step.type === this.settings().scenario);
    return target ? withFailureTarget(graph, target) : graph;
  });
  /** The tick the simulation stops at. */
  protected readonly limit = computed(() => this.source() === 'random' ? readRandomLimit(this.flow(), this.fail()) : this.fail() ? DEMO_FAIL_TICK : DEMO_END);
  protected readonly moment = computed(() => previewMoment(this.flow(), this.settings().view, this.fail()));
  protected readonly totalSteps = computed(() => this.source() === 'random' ? this.flow().steps.length
    : this.settings().trips * DEMO_END + Math.max(0, (this.diagnostics() ? DIAGNOSTIC_STEPS.length : this.parallelSample()) - 2));
  protected readonly graph = computed(() => this.source() === 'random'
    ? buildRandomDemo(this.flow(), this.tick(), this.settings().view, this.fail(), this.settings().longLabels, this.settings().commands)
    : buildWorkDemo(this.settings().trips, this.settings().environment, this.tick(), this.settings().view, this.fail(), this.settings().longLabels, this.settings().commands, this.diagnostics() ?? this.parallelSample()));
  protected readonly farZoom = computed(() => this.settings().longLabels ? null : DEFAULT_FAR_ZOOM_SCALE);
  protected readonly titleMode = computed(() => this.settings().longLabels ? this.settings().titleMode : 'wrap');
  protected readonly labelConfig = computed(() => this.titleMode() === 'wide' ? wideConfig : null);

  /** Demo kinds: assertions are green hexagons, SQL steps rounded with a database icon, Kafka steps slanted violet. */
  protected readonly nodeKinds = computed<Record<string, MermaidRuntime.NodeKindStyle>>(() => (this.settings().shapes ? DEMO_NODE_KINDS : {}));
  /** One step overrides its kind: a polling SQL step gets a refresh icon and a "poll 5s" chip. */
  protected readonly decorations = computed<Record<string, MermaidRuntime.NodeDecoration>>(() => {
    if (!this.settings().shapes && this.titleMode() !== 'short') return {};
    const result: Record<string, MermaidRuntime.NodeDecoration> = {};
    const roots = this.graph().nodes;
    for (const node of leaves(roots)) {
      if (this.settings().shapes && node.type === 'SQL' && node.title.startsWith('Poll')) {
        result[node.id] = { icon: REFRESH_ICON, chip: 'poll 5s', tone: 'amber' };
      }
      // buildLongTitle appends the synthetic explanation after the action.
      if (this.titleMode() === 'short') result[node.id] = { ...result[node.id], displayTitle: node.title.split(': ')[0] };
    }
    return result;
  });
  protected readonly level = computed(() => {
    let nodes = this.graph().nodes;
    for (const id of this.path()) nodes = nodes.find(node => node.id === id)?.subgraph?.nodes ?? [];
    return nodes;
  });
  /** The host derives the visible activity from current data, so no frame survives a step change. */
  protected readonly activities = computed(() => {
    if (this.tick() >= this.limit()) return [];
    const frames = this.browser.running() || this.settings().simulatedFrames;
    return leaves(this.level()).filter(step => step.status === 'running' &&
      (hasActivity(step, frames) || (this.hasDiagnostics() && DIAGNOSTIC_STEPS.some(check => check.type === step.type))));
  });
  protected readonly floating = computed(() => !this.stress && this.settings().bubbles);
  /** Only the real browser check can retry a step within a run. */
  protected previewId(nodeId: string): string {
    return nodeId === BROWSER_STEP && this.browser.running()
      ? nodeId + '-live-' + this.browser.attempt() : nodeId;
  }

  // Follow the run, even when a different level or a hidden panel omits the preview.
  protected readonly dismissed = linkedSignal<MermaidRuntime.Node[], readonly string[]>({
    source: () => this.tick() >= this.limit() ? [] : this.graph().nodes,
    computation: (nodes, previous) => {
      const ids = previous?.value ?? [];
      if (!ids.length) return ids;
      const active = leaves(nodes).filter(step => step.status === 'running');
      const remaining = ids.filter(id => active.some(step => this.previewId(step.id) === id));
      return remaining.length === ids.length ? ids : remaining;
    },
  });
  protected readonly previews = computed<MermaidRuntime.ActivityPreview<MermaidRuntime.Node>[]>(() => {
    const steps = this.activities();
    return steps.map(step => {
      const check = DIAGNOSTIC_STEPS.find(item => item.type === step.type);
      if (check) return { id: step.id, label: check.label, title: step.title, data: step, size: 'list' };
      const routes = step.title.startsWith('Poll SQL routes');
      const duplicate = steps.some(other => other.id !== step.id && other.type === step.type);
      const label = !duplicate ? step.type ?? step.title
        : this.source() === 'random' ? step.type + ' #' + (this.flow().steps.findIndex(s => s.id === step.id) + 1)
        : step.type === 'SQL' ? (routes ? 'Routes' : 'Cache')
        : step.title.startsWith('Await depot') ? 'Depot' : 'Trip';
      return {
        id: this.previewId(step.id), nodeId: step.id, label, title: step.title, data: step,
        size: step.type === 'Playwright' ? 'image' : step.type === 'SQL' ? (routes ? 'table' : 'list') : 'compact',
      };
    });
  });
  protected readonly activeGroups = computed(() => {
    if (!this.floating() || !this.activities().length) return [];
    const active = new Set(this.activities().map(step => step.id));
    return this.level().flatMap(group => {
      if (!group.subgraph) return [];
      const count = leaves(group.subgraph.nodes).filter(child => active.has(child.id)).length;
      return count ? [{ group, count }] : [];
    });
  });
  protected readonly locked = computed(() => this.tick() > 0 || this.playing());
  protected readonly canCheckBrowser = computed(() => !!this.port && this.source() === 'trip' &&
    (!this.path().length || this.path()[0] === READINESS_GROUP) &&
    (!this.locked() || !!this.browser.message() || (this.tick() === BROWSER_START && !this.playing())));
  protected readonly outcome = computed(() => this.browser.running() ? 'Checking browser' : this.tick() >= this.limit() ? (this.fail() ? 'Failed' : 'Complete') : this.playing() ? 'Running' : this.tick() > 0 ? 'Paused' : 'Ready');
  protected readonly context = computed(() => JSON.stringify({
    environment: this.settings().environment === 'local' ? 'Local sandbox' : 'Shared dev',
    profile: 'trip-creation', depot: this.settings().depot, headed: this.settings().headed,
    ...(this.tick() >= 16 ? { tripNumber: 'DEMO-1042' } : {}),
    ...(this.tick() >= 19 && !this.fail() ? { publicGuid: '00000000-0000-4000-8000-000000001042' } : {}),
  }, null, 2));
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor() {
    const destroy = inject(DestroyRef);
    // The old control disappears. Put keyboard focus on the same attempt at its destination.
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterRenderEffect(() => {
      const id = this.previewFocus();
      if (id === null) return;
      const label = host.nativeElement.querySelector<HTMLElement>(`[data-preview-id="${CSS.escape(id)}"]`);
      const target = label?.closest<HTMLElement>('[role=tab]') ?? label ?? this.showDetails()?.nativeElement;
      target?.focus();
      this.previewFocus.set(null);
    });
    // The projected menu can move even when it keeps the same size.
    afterRenderEffect(cleanup => {
      const actions = this.actions()?.nativeElement;
      if (!actions) {
        this.reserved.set([]);
        return;
      }
      this.menu();
      const layer = this.layer().nativeElement;
      const measure = () => {
        const { x, y, width, height } = actions.getBoundingClientRect();
        const area = layer.getBoundingClientRect();
        this.reserved.set([{ x: x - area.x, y: y - area.y, width, height }]);
      };
      const observer = new ResizeObserver(measure);
      observer.observe(actions);
      observer.observe(layer);
      measure();
      cleanup(() => observer.disconnect());
    });
    afterNextRender(() => {
      const observer = new ResizeObserver(() => {
        const previous = this.exampleView;
        const canvas = this.canvas();
        if (!previous || !canvas) return;
        const current = canvas.minimapViewportRect();
        this.exampleView = null;
        // Only reframe an untouched sample. Manual pan and zoom take precedence.
        if (previous.bounds === canvas.minimapContentRect() &&
            current?.x === previous.x && current.y === previous.y) this.frameExample(canvas);
      });
      observer.observe(this.layer().nativeElement);
      destroy.onDestroy(() => observer.disconnect());
    });
    destroy.onDestroy(() => {
      this.pause();
      this.browser.clear();
    });
    // Accept a compact, reproducible test case without putting run data in the URL.
    this.readLocation(this.route.snapshot.queryParamMap);
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(query => {
      if (this.router.currentNavigation()?.trigger === 'popstate') this.readLocation(query);
    });
    this.controls.randomSize.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.startOver());
    this.controls.view.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.navigate([]));
    this.controls.trips.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.navigate([]));
    effect(() => {
      const { environment, trips, scenario, depot, speed } = this.controls;
      for (const control of [environment, trips, scenario, depot, speed]) {
        const locked = control === speed ? this.playing() : this.locked();
        if (locked !== control.disabled) {
          if (locked) control.disable({ emitEvent: false });
          else control.enable({ emitEvent: false });
        }
      }
    });

    // Own only the demo parameters. Leave the application's other query keys and fragment alone.
    let wasRandom = false;
    let wasLinked = false;
    effect(() => {
      const random = this.source() === 'random';
      const linked = this.settings().linkView;
      const removeRandom = wasRandom && !random;
      const removeLink = wasLinked && !linked;
      wasRandom = random;
      wasLinked = linked;
      if (random || removeRandom || removeLink) {
        const { randomSize, view, direction, scenario } = this.settings();
        const params = random
          ? { seed: this.seed(), size: randomSize, view, direction, scenario }
          : { seed: null, size: null, view: null, direction: null, scenario: null };
        void this.writeLocation({ ...((random || removeRandom) && params), ...(removeLink && { camera: null }) });
      }
    });

    // Observe the public viewport signal even when the minimap is hidden.
    // A fresh level must settle before its position can replace the URL.
    effect(onCleanup => {
      const canvas = this.canvas();
      if (!this.settings().linkView || !canvas || canvas.renderStatus().phase !== 'stable') return;
      canvas.minimapViewportRect();
      this.viewKey();
      this.path();
      const timer = setTimeout(() => {
        if (this.pendingBookmark || canvas.renderStatus().phase !== 'stable') return;
        const view = canvas.readView();
        const current = this.route.snapshot.queryParamMap.get('camera');
        const next = this.bookmark(this.path(), view);
        if (current === next) return;
        // Never replace a manual bookmark with automatic follow coordinates.
        if (!view && this.settings().follow && current) {
          const saved = decodeBookmark(current, this.graphKey());
          if (saved && encodeBookmark(this.graphKey(), { ...saved, camera: null }) === next) return;
        }
        void this.writeLocation({ camera: next });
      }, CAMERA_IDLE_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }

  private graphKey(): string {
    const diagnostics = this.diagnostics();
    if (diagnostics) return diagnostics.id;
    if (this.parallelSample()) return 'checks-' + this.parallelSample();
    return this.source() === 'random' ? 'rnd-' + this.seed() + '-' + this.size() : 'trip-' + this.settings().trips;
  }

  private bookmark(path: string[], camera: MermaidRuntime.GraphView | null): string {
    return encodeBookmark(this.graphKey(), { layout: this.settings(), path, camera });
  }

  private writeLocation(queryParams: Record<string, string | number | null>, replaceUrl = true): Promise<boolean> {
    return this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge',
      replaceUrl, preserveFragment: true });
  }

  /** Flush the departing level before adding one history entry for the next one. */
  protected onPathChange(path: string[]): void {
    this.pendingBookmark = null;
    const linked = this.settings().linkView;
    const previous = linked ? this.bookmark(this.path(), this.canvas()?.readView() ?? null) : null;
    this.navigate(path);
    if (previous) {
      const next = this.bookmark(path, null);
      void this.writeLocation({ camera: previous }).then(() => {
        if (this.path() === path && this.settings().linkView) void this.writeLocation({ camera: next }, false);
      });
    }
  }

  /** Fit the requested example until the user takes control of the camera. */
  private frameExample(canvas: GraphCanvasComponent): void {
    const { width, height } = this.layer().nativeElement.getBoundingClientRect();
    const bounds = canvas.minimapContentRect();
    if (!bounds?.width || !height || !width) return;
    const narrow = width < SAMPLE_SPACE;
    const random = this.source() === 'random';
    const space = narrow ? 0 : Math.min(random ? RANDOM_SPACE : SAMPLE_SPACE, width * SAMPLE_FRACTION);
    const margin = this.crowded() ? CROWDED_MARGIN : random || this.activities().length > 2 ? SAMPLE_MARGIN : 0;
    const top = narrow ? WRAPPED_CHROME : margin;
    const bottom = narrow ? CONTROLS_HEIGHT : margin;
    const usableHeight = Math.max(height / 3, height - top - bottom);
    const scale = Math.min((width - space) / bounds.width, usableHeight / bounds.height);
    const centerY = 0.5 - (top - bottom) / (2 * bounds.height * scale);
    const anchors = canvas.minimapNodes().filter(node => this.activities().some(step => step.id === node.id));
    const onRight = random && anchors.some(({ rect }) => rect.x + rect.width / 2 > bounds.width / 2);
    const centerX = 0.5 + (onRight ? space : -space) / (2 * bounds.width * scale);
    if (canvas.restoreView({ centerX, centerY, scale })) {
      const view = canvas.minimapViewportRect();
      if (view) this.exampleView = { bounds, x: view.x, y: view.y };
    }
  }

  /** Restore only the history entry being opened, never a view from an outgoing SVG. */
  protected restoreBookmark(canvas: GraphCanvasComponent): void {
    if (this.frameSample && canvas.renderStatus().path[0] === this.frameSample) {
      this.frameSample = null;
      this.pendingBookmark = null;
      this.frameExample(canvas);
      return;
    }
    const pending = this.pendingBookmark;
    if (!pending || canvas.renderStatus().path.join('/') !== pending.path.join('/')) return;
    this.pendingBookmark = null;
    if (this.settings().follow && this.graph().nodes.some(node => node.status === 'running')) return;
    if (!pending.camera || !canvas.restoreView(pending.camera)) canvas.fitAll();
  }

  private readLocation(query: ParamMap): void {
    const seed = query.get('seed');
    const random = !!seed && /^\d{1,6}$/.test(seed);
    const nextSeed = random ? normaliseSeed(seed) : this.seed();
    const nextSource = random ? 'random' : 'trip';
    const size = query.get('size');
    const randomSize = size === 'small' || size === 'medium' || size === 'large' ? size : DEFAULT_RANDOM_SIZE;
    const changedFlow = this.source() !== nextSource || (random && (this.seed() !== nextSeed || this.size() !== randomSize));
    if (changedFlow) {
      this.startOver();
      this.source.set(nextSource);
      this.seed.set(nextSeed);
      if (random) this.controls.randomSize.setValue(randomSize);
    }
    if (random) {
      const view = query.get('view');
      if (view === 'flat' || view === 'grouped' || view === 'subflows') this.controls.view.setValue(view);
      this.controls.direction.setValue(query.get('direction') === 'TD' ? 'TD' : 'LR');
      const scenario = query.get('scenario');
      if (scenario && (scenario === 'success' || scenario === 'fail' || this.failureChoices().some(choice => choice.type === scenario))) {
        this.controls.scenario.setValue(scenario);
      }
    }
    const titles = query.get('titles');
    if (titles === 'wrap' || titles === 'wide' || titles === 'short') {
      this.controls.titleMode.setValue(titles);
      this.controls.longLabels.setValue(true);
      this.optionsOpen.set(true);
      if (!random) this.navigate(['trip-1-phase-0']);
    }
    const camera = query.get('camera');
    const tripCount = this.stress && !random ? camera?.match(/^v1~trip-(1|5|10)~/)?.[1] : null;
    const sample = !this.stress && !random ? PARALLEL_COUNTS.find(n => camera?.startsWith('v1~checks-' + n + '~')) : undefined;
    const diagnostics = !this.stress && !random ? DIAGNOSTICS.find(option => camera?.startsWith('v1~' + option.id + '~')) : undefined;
    const key = random ? this.graphKey() : diagnostics?.id ?? (sample ? 'checks-' + sample : 'trip-' + (tripCount ?? this.settings().trips));
    const bookmark = decodeBookmark(camera, key);
    // The key identifies a synthetic fixture, never a live session or its evidence.
    if (bookmark && ((sample ?? 0) !== this.parallelSample() || diagnostics !== this.diagnostics())) {
      this.startOver();
      if (diagnostics) {
        this.controls.scenario.setValue(diagnostics.id);
        this.tick.set(DIAGNOSTIC_TICK);
        this.frameSample = !bookmark.camera && bookmark.path.at(-1) === CHECKS_GROUP ? SYNC_GROUP : null;
      } else if (sample) {
        this.parallelSample.set(sample);
        this.form.patchValue({ parallelCount: sample, simulatedFrames: true, bubbles: true });
        this.tick.set(PARALLEL_TICK);
        this.frameSample = !bookmark.camera && bookmark.path.at(-1) === (sample > 2 ? CHECKS_GROUP : SYNC_GROUP) ? SYNC_GROUP : null;
      }
    }
    if (bookmark && tripCount && Number(tripCount) !== this.settings().trips) {
      this.startOver();
      this.controls.trips.setValue(Number(tripCount));
    }
    this.controls.linkView.setValue(!!bookmark);
    this.pendingBookmark = null;
    if (!bookmark) return;
    const previousLayout = this.viewKey();
    this.form.patchValue(bookmark.layout);
    if (!hasBookmarkPath(this.graph(), bookmark.path)) {
      this.navigate([]);
      return;
    }
    this.pendingBookmark = bookmark;
    this.navigate(bookmark.path);
    const canvas = this.canvas();
    if (canvas && !changedFlow && this.viewKey() === previousLayout && canvas.renderStatus().phase === 'stable') {
      this.restoreBookmark(canvas);
    }
  }

  protected movePreview(ids: readonly string[], layer: ActivityPreviewsComponent<MermaidRuntime.Node>): void {
    const previous = this.dismissed();
    const restored = previous.find(id => !ids.includes(id));
    this.dismissed.set(ids);
    if (restored) layer.select(restored);
    this.previewFocus.set(restored ?? ids.find(id => !previous.includes(id)) ?? null);
  }

  protected toggleRun(): void {
    if (this.browser.running()) return;
    this.browser.clear();
    if (this.playing()) { this.pause(); return; }
    if (this.outcome() === 'Complete' || this.outcome() === 'Failed') this.reset();
    this.playing.set(true);
    this.timer = setInterval(() => this.advance(), this.settings().speed);
  }

  protected advance(): void {
    if (this.browser.running()) return;
    if (this.browser.message()) this.browser.clear();
    const limit = this.limit();
    this.tick.update(tick => Math.min(limit, tick + 0.25));
    if (this.tick() >= limit) {
      this.pause();
      if (this.diagnostics()?.failedType && !this.selected()) {
        this.selected.set(this.level().find(node => node.status === 'failed')?.id ?? null);
      }
    }
  }

  protected pause(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.playing.set(false);
  }

  protected reset(): void {
    this.exampleView = null;
    this.frameSample = null;
    this.parallelSample.set(0);
    this.browser.clear();
    this.pendingBookmark = null;
    this.pause();
    this.tick.set(0);
    this.navigate([]);
    this.run.update(value => value + 1);
    this.dismissed.set([]);
  }

  /** Pause on the first synthetic browser check for a close look at the preview. */
  protected previewBrowser(): void {
    this.controls.simulatedFrames.setValue(true);
    this.tick.set(FIRST_BROWSER_TICK);
  }

  /** Inspect a single synthetic CLI, log and verification run before any of them finish. */
  protected previewDiagnostics(): void {
    this.form.patchValue({ scenario: this.diagnostics()?.id ?? DIAGNOSTICS[0].id, view: 'subflows', direction: 'LR' });
    this.frameSample = this.floating() && !this.settings().follow ? SYNC_GROUP : null;
    this.tick.set(DIAGNOSTIC_TICK);
    this.onPathChange([SYNC_GROUP, CHECKS_GROUP]);
  }

  /** Load a paused example. Normal Trip runs still wait for Kafka and SQL. */
  protected previewParallel(): void {
    const count = this.settings().parallelCount;
    this.parallelSample.set(count);
    this.form.patchValue({ simulatedFrames: true, bubbles: true, view: 'subflows', direction: 'LR' });
    this.frameSample = SYNC_GROUP;
    this.tick.set(PARALLEL_TICK);
    this.onPathChange(count > 2 ? [SYNC_GROUP, CHECKS_GROUP] : [SYNC_GROUP]);
  }

  /** Pause on actual concurrent steps from this seed, keeping the selected layout and scenario. */
  protected previewRandom(): void {
    const moment = this.moment();
    if (!moment || this.locked()) return;
    this.form.patchValue({ simulatedFrames: true, inspector: true });
    this.tick.set(moment.tick);
    if (this.path()[0] !== moment.path[0]) {
      this.onPathChange(moment.path);
      if (this.floating() && !this.settings().follow) this.frameSample = moment.path[0] ?? null;
    }
  }

  /** Jump past three simulated prerequisites and run just the local UI readiness check. */
  protected checkBrowser(): void {
    if (!this.port || !this.canCheckBrowser() || this.browser.running()) return;
    const showChild = this.path().length || this.settings().view !== 'subflows';
    this.dismissed.set([]);
    this.selected.set(showChild ? BROWSER_STEP : READINESS_GROUP);
    this.tick.set(FIRST_BROWSER_TICK);
    this.browser.start(this.port, this.settings().headed, sequence => {
      this.tick.set(BROWSER_START + Math.min(sequence, BROWSER_ACTIONS) / (BROWSER_ACTIONS + 1));
    }, passed => this.tick.set(passed ? BROWSER_END : BROWSER_START));
  }

  protected cancelBrowser(): void {
    if (this.browser.running()) this.tick.set(BROWSER_START);
    this.browser.clear();
  }

  /** Replacing the fixture stops execution. The library fits the new layout. */
  private startOver(): void {
    this.reset();
    this.controls.scenario.setValue('success');
  }

  /** Jump to the result without simulating a long sequence in real time. */
  protected finish(): void {
    this.pause();
    this.tick.set(this.limit());
  }

  /** Shows a new random graph, picked by a fresh seed. */
  protected shuffleGraph(): void {
    this.startOver();
    const next = createRandomSeed();
    this.seed.set(next === this.seed() ? normaliseSeed(next + 1) : next);
    this.source.set('random');
  }

  /** Shows the random graph for a seed typed in, so a case seen before can be brought back. */
  protected changeSeed(value: unknown): void {
    const seed = normaliseSeed(value);
    if (seed === this.seed()) return;
    this.startOver(); this.seed.set(seed);
  }

  protected showTripDemo(): void { this.startOver(); this.source.set('trip'); }

  protected navigate(path: string[]): void {
    if (!(this.browser.running() && !this.path().length && path[0] === READINESS_GROUP)) this.cancelBrowser();
    this.path.set(path);
    this.selected.set(null);
  }

  protected openMenu(event: NodeContextMenuEvent): void {
    this.menu.set({ x: event.x, y: event.y });
    this.selected.set(event.nodeId);
  }

  protected inspect(node: MermaidRuntime.Node, canvas: GraphCanvasComponent): void {
    this.selected.set(node.id); this.controls.inspector.setValue(true); canvas.closeContextMenu();
  }
}
