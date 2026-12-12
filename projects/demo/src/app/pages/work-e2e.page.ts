import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { DEFAULT_FAR_ZOOM_SCALE, buildMermaidRuntimeConfig, GraphCanvasComponent, MermaidRuntime, NodeContextMenuEvent } from '@daxur-studios/mermaid-runtime';
import { DEMO_NODE_KINDS, REFRESH_ICON } from '../demo-node-kinds';
import { buildRandomDemo, createRandomSeed, DEFAULT_RANDOM_SIZE, FAILURE_REASONS, withFailureTarget, generateRandomFlow, normaliseSeed, RandomSize, readRandomLimit } from '../random-demo-data';
import { buildWorkDemo, DEMO_END, DEMO_FAIL_TICK, DemoEnvironment, DemoView } from '../work-demo-data';

/** Which fixture the page shows: the hand-made trip creation flow, or a generated random graph. */
type DemoSource = 'trip' | 'random';

/** The first quarter of the fourth step in Feature readiness. */
const FIRST_BROWSER_TICK = 3.25;

/** Compare wider nodes with the runtime's standard 200 px label. */
const WIDE_TITLE_PX = 320;
const darkConfig = buildMermaidRuntimeConfig('dark', false);
const wideConfig = { ...darkConfig, flowchart: { ...darkConfig.flowchart, wrappingWidth: WIDE_TITLE_PX } };
type TitleMode = 'wrap' | 'wide' | 'short';

@Component({
  imports: [ReactiveFormsModule, GraphCanvasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './work-e2e.page.html',
  styleUrl: './work-e2e.page.scss',
})
export class WorkE2ePage {
  protected readonly stress = inject(ActivatedRoute).snapshot.data['stress'] === true;
  private readonly form = inject(FormBuilder).nonNullable.group({
    trips: this.stress ? 5 : 1,
    environment: 'local' as DemoEnvironment,
    view: 'subflows' as DemoView,
    scenario: 'success',
    follow: false,
    motion: true,
    minimap: this.stress,
    inspector: true,
    longLabels: false,
    titleMode: 'wrap' as TitleMode,
    commands: false,
    shapes: !this.stress,
    times: false,
    direction: 'LR' as 'TD' | 'LR',
    groupFlow: 'alternate' as 'alternate' | 'same',
    headed: false,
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
    : buildWorkDemo(this.settings().trips, this.settings().environment, this.tick(), this.settings().view, this.fail(), this.settings().longLabels, this.settings().commands));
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
        (step.type === 'Playwright' && this.settings().headed) ||
        step.type === 'Kafka' || (step.type === 'SQL' && step.title.startsWith('Poll'))
      ));
  });
  protected readonly locked = computed(() => this.tick() > 0 || this.playing());
  protected readonly outcome = computed(() => this.tick() >= this.limit() ? (this.fail() ? 'Failed' : 'Complete') : this.playing() ? 'Running' : this.tick() > 0 ? 'Paused' : 'Ready');
  protected readonly context = computed(() => JSON.stringify({
    environment: this.settings().environment === 'local' ? 'Local sandbox' : 'Shared dev',
    profile: 'trip-creation', depot: this.settings().depot, headed: this.settings().headed,
    ...(this.tick() >= 16 ? { tripNumber: 'DEMO-1042' } : {}),
    ...(this.tick() >= 19 && !this.fail() ? { publicGuid: '00000000-0000-4000-8000-000000001042' } : {}),
  }, null, 2));
  private timer: ReturnType<typeof setInterval> | null = null;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.pause());
    // Accept a compact, reproducible test case without putting run data in the URL.
    const route = inject(ActivatedRoute);
    const router = inject(Router);
    const query = route.snapshot.queryParamMap;
    const seed = query.get('seed');
    if (seed && /^\d{1,6}$/.test(seed)) {
      this.source.set('random');
      this.seed.set(normaliseSeed(seed));
      const size = query.get('size');
      if (size === 'small' || size === 'medium' || size === 'large') this.controls.randomSize.setValue(size);
      const view = query.get('view');
      if (view === 'flat' || view === 'grouped' || view === 'subflows') this.controls.view.setValue(view);
      if (query.get('direction') === 'TD') this.controls.direction.setValue('TD');
      const scenario = query.get('scenario');
      if (scenario && (scenario === 'fail' || this.failureChoices().some(choice => choice.type === scenario))) {
        this.controls.scenario.setValue(scenario);
      }
    }
    const titles = query.get('titles');
    if (titles === 'wrap' || titles === 'wide' || titles === 'short') {
      this.controls.titleMode.setValue(titles);
      this.controls.longLabels.setValue(true);
      this.optionsOpen.set(true);
      if (this.source() === 'trip') this.navigate(['trip-1-phase-0']);
    }
    this.controls.randomSize.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.startOver());
    this.controls.view.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.navigate([]));
    this.controls.trips.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.navigate([]));
    effect(() => {
      const { environment, trips, scenario, depot, headed, speed } = this.controls;
      for (const control of [environment, trips, scenario, depot, headed, speed]) {
        const locked = control === speed ? this.playing() : this.locked();
        if (locked !== control.disabled) {
          if (locked) control.disable({ emitEvent: false });
          else control.enable({ emitEvent: false });
        }
      }
    });

    // Keep reload and copied links reproducible, without writing history on a tick.
    let wasRandom = false;
    effect(() => {
      const random = this.source() === 'random';
      if (!random && !wasRandom) return;
      wasRandom = random;
      const { randomSize, view, direction, scenario } = this.settings();
      const queryParams = random
        ? { seed: this.seed(), size: randomSize, view, direction, scenario }
        : { seed: null, size: null, view: null, direction: null, scenario: null };
      void router.navigate([], { relativeTo: route, queryParams, queryParamsHandling: 'merge', replaceUrl: true, preserveFragment: true });
    });
  }

  protected toggleRun(): void {
    if (this.playing()) { this.pause(); return; }
    if (this.outcome() === 'Complete' || this.outcome() === 'Failed') this.reset();
    this.playing.set(true);
    this.timer = setInterval(() => this.advance(), this.settings().speed);
  }

  protected advance(): void {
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
    this.pause();
    this.tick.set(0);
    this.navigate([]);
    this.run.update(value => value + 1);
  }

  /** Pause on the first synthetic browser check for a close look at the preview. */
  protected previewBrowser(): void {
    this.controls.headed.setValue(true);
    this.tick.set(FIRST_BROWSER_TICK);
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

  protected navigate(path: string[]): void { this.path.set(path); this.selected.set(null); }

  protected openMenu(event: NodeContextMenuEvent): void {
    this.menu.set({ x: event.x, y: event.y });
    this.selected.set(event.nodeId);
  }

  protected inspect(node: MermaidRuntime.Node, canvas: GraphCanvasComponent): void {
    this.selected.set(node.id); this.controls.inspector.setValue(true); canvas.closeContextMenu();
  }
}
