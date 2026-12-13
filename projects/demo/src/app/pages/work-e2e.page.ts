import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { DEFAULT_FAR_ZOOM_SCALE, buildMermaidRuntimeConfig, GraphCanvasComponent, MermaidRuntime, NodeContextMenuEvent } from '@daxur-studios/mermaid-runtime';
import { decodeBookmark, DemoBookmark, encodeBookmark, hasBookmarkPath } from '../demo-bookmark';
import { DEMO_NODE_KINDS, REFRESH_ICON } from '../demo-node-kinds';
import { buildRandomDemo, createRandomSeed, DEFAULT_RANDOM_SIZE, FAILURE_REASONS, withFailureTarget, generateRandomFlow, normaliseSeed, RandomSize, readRandomLimit } from '../random-demo-data';
import { previewPort, TripBrowserPreview } from '../trip-browser-preview';
import { TripPreviewsComponent } from '../trip-previews.component';
import { buildWorkDemo, DEMO_END, DEMO_FAIL_TICK, DemoEnvironment, DemoView } from '../work-demo-data';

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
/** Open the two active branches halfway through the simulated synchronization wait. */
const SYNC_GROUP = 'trip-1-phase-4';
const PARALLEL_TICK = DEMO_FAIL_TICK - 0.5;
/** A bounded sample of nonmatching cache rows to exercise scrolling. */
const CACHE_ROWS = Array.from({ length: 12 }, (_, i) => 'DEMO-' + (1041 - i));

/** Compare wider nodes with the runtime's standard 200 px label. */
const WIDE_TITLE_PX = 320;
const darkConfig = buildMermaidRuntimeConfig('dark', false);
const wideConfig = { ...darkConfig, flowchart: { ...darkConfig.flowchart, wrappingWidth: WIDE_TITLE_PX } };
type TitleMode = 'wrap' | 'wide' | 'short';

@Component({
  imports: [ReactiveFormsModule, GraphCanvasComponent, NgTemplateOutlet, TripPreviewsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './work-e2e.page.html',
  styleUrl: './work-e2e.page.scss',
})
export class WorkE2ePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly canvas = viewChild(GraphCanvasComponent);
  private readonly layer = viewChild(TripPreviewsComponent);
  private readonly parallelSample = signal(false);
  private frameSample = false;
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
    return JSON.stringify([this.run(), this.source(), this.seed(), this.size(), trips, view, direction, groupFlow, longLabels, commands, shapes, titleMode]);
  });
  protected readonly browser = new TripBrowserPreview();
  protected readonly port = this.stress ? null : previewPort(location.hostname, this.route.snapshot.queryParamMap.get('previewPort'));
  protected readonly tick = signal(0);
  protected readonly playing = signal(false);
  protected readonly fail = computed(() => this.settings().scenario !== 'success');
  protected readonly optionsOpen = signal(this.stress);
  protected readonly path = signal<string[]>([]);
  protected readonly selected = signal<string | null>(null);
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
  protected readonly totalSteps = computed(() => this.source() === 'random' ? this.flow().steps.length : this.settings().trips * 24);
  protected readonly graph = computed(() => this.source() === 'random'
    ? buildRandomDemo(this.flow(), this.tick(), this.settings().view, this.fail(), this.settings().longLabels, this.settings().commands)
    : buildWorkDemo(this.settings().trips, this.settings().environment, this.tick(), this.settings().view, this.fail(), this.settings().longLabels, this.settings().commands, this.parallelSample()));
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
    for (const node of roots.flatMap(root => root.subgraph?.nodes ?? [root])) {
      if (this.settings().shapes && node.type === 'SQL' && node.title.startsWith('Poll')) {
        result[node.id] = { icon: REFRESH_ICON, chip: 'poll 5s', tone: 'amber' };
      }
      // buildLongTitle appends the synthetic explanation after the action.
      if (this.titleMode() === 'short') result[node.id] = { ...result[node.id], displayTitle: node.title.split(': ')[0] };
    }
    return result;
  });
  /** The host derives the visible activity from current data, so no frame survives a step change. */
  protected readonly activities = computed(() => {
    const path = this.path();
    const roots = this.graph().nodes.filter(root => !path.length || root.id === path[0]);
    return roots.flatMap(root => root.subgraph?.nodes ?? [root]).filter(step =>
      step.status === 'running' && (
        (step.type === 'Playwright' && (this.browser.running() || this.settings().simulatedFrames)) ||
        step.type === 'Kafka' || (step.type === 'SQL' && step.title.startsWith('Poll'))
      ));
  });
  protected readonly previewSteps = computed(() => !this.stress && this.source() === 'trip' && this.settings().bubbles
    ? this.activities() : []);
  protected readonly activeGroup = computed(() => this.graph().nodes.find(root =>
    !this.path().length && root.subgraph?.nodes.some(child => child.id === this.previewSteps()[0]?.id)));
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
    inject(DestroyRef).onDestroy(() => {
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

  /** Restore only the history entry being opened, never a view from an outgoing SVG. */
  protected restoreBookmark(canvas: GraphCanvasComponent): void {
    if (this.frameSample && canvas.renderStatus().path[0] === SYNC_GROUP) {
      this.frameSample = false;
      this.layer()?.frameExample();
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
    const bookmark = decodeBookmark(camera, tripCount ? 'trip-' + tripCount : this.graphKey());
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
    if (this.tick() >= limit) this.pause();
  }

  protected pause(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.playing.set(false);
  }

  protected reset(): void {
    this.frameSample = false;
    this.parallelSample.set(false);
    this.browser.clear();
    this.pendingBookmark = null;
    this.pause();
    this.tick.set(0);
    this.navigate([]);
    this.run.update(value => value + 1);
  }

  /** Pause on the first synthetic browser check for a close look at the preview. */
  protected previewBrowser(): void {
    this.controls.simulatedFrames.setValue(true);
    this.tick.set(FIRST_BROWSER_TICK);
  }

  /** Load a paused two-step example. Normal Trip runs still wait for Kafka and SQL. */
  protected previewParallel(): void {
    this.parallelSample.set(true);
    this.form.patchValue({ simulatedFrames: true, bubbles: true, view: 'subflows', direction: 'LR' });
    this.frameSample = true;
    this.tick.set(PARALLEL_TICK);
    this.onPathChange([SYNC_GROUP]);
  }

  /** Jump past three simulated prerequisites and run just the local UI readiness check. */
  protected checkBrowser(): void {
    if (!this.port || !this.canCheckBrowser() || this.browser.running()) return;
    const showChild = this.path().length || this.settings().view !== 'subflows';
    this.selected.set(showChild ? READINESS_GROUP + '-step-3' : READINESS_GROUP);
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
