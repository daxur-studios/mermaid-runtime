import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { MermaidRuntime, TaskGraphComponent } from '@daxur-studios/mermaid-runtime';
import { nestedGroups, nestedNodes, nestedTransitions } from '../demo-data';

type SubgraphScenario = 'stacked' | 'publishing';

/** Synthetic subgraph sizes showcased on the stacked-cards demo. */
const SHOWCASE_STEP_COUNTS = [2, 4, 10, 50] as const;

/** Builds a synthetic chain subgraph with `stepCount` steps at execution cursor `completedSteps`. */
function buildSyntheticSubgraph(
  prefix: string,
  stepCount: number,
  completedSteps: number,
  failedAtIndex: number | null = null,
): MermaidRuntime.Graph {
  const nodes: MermaidRuntime.Node[] = [];
  const transitions: MermaidRuntime.Transition[] = [];
  for (let i = 0; i < stepCount; i++) {
    let status: MermaidRuntime.NodeStatus = 'undone';
    if (failedAtIndex !== null && i === failedAtIndex && completedSteps > failedAtIndex) {
      status = 'failed';
    } else if (i < completedSteps) {
      status = 'complete';
    } else if (i === completedSteps && completedSteps < stepCount) {
      status = 'running';
    }
    const id = `${prefix}-${i + 1}`;
    nodes.push({ id, title: `Step ${i + 1}`, status });
    if (i > 0) {
      transitions.push({ from: `${prefix}-${i}`, to: id });
    }
  }
  return { nodes, transitions };
}

/**
 * Builds the stacked-cards showcase graph with 2-, 4-, 10-, and 50-step subgraphs
 * driven by a single live `tick` counter so status visibly propagates back-to-front.
 */
function buildStackedShowcaseNodes(tick: number): MermaidRuntime.Node[] {
  const counts = SHOWCASE_STEP_COUNTS;
  const sub2 = buildSyntheticSubgraph('s2', counts[0], Math.min(counts[0], tick + 1));
  const sub4 = buildSyntheticSubgraph('s4', counts[1], Math.min(counts[1], tick));
  const sub10 = buildSyntheticSubgraph('s10', counts[2], Math.min(counts[2], tick * 2));
  const sub50 = buildSyntheticSubgraph('s50', counts[3], Math.min(counts[3], tick * 6));

  const summarize = (sub: MermaidRuntime.Graph): { status: MermaidRuntime.NodeStatus; progressPercent: number } => {
    const done = sub.nodes.filter((n) => n.status === 'complete').length;
    const running = sub.nodes.some((n) => n.status === 'running');
    const failed = sub.nodes.some((n) => n.status === 'failed');
    const pct = Math.round((done / sub.nodes.length) * 100);
    if (failed) return { status: 'failed', progressPercent: pct };
    if (done === sub.nodes.length) return { status: 'complete', progressPercent: 100 };
    if (running || done > 0) return { status: 'running', progressPercent: Math.max(5, pct) };
    return { status: 'undone', progressPercent: 0 };
  };

  const st2 = summarize(sub2);
  const st4 = summarize(sub4);
  const st10 = summarize(sub10);
  const st50 = summarize(sub50);

  return [
    { id: 'start', title: 'Kickoff', status: 'complete' },
    { id: 'sg-2', title: 'Quick check (2 steps)', subtitle: '2 nested steps', ...st2, subgraph: sub2 },
    { id: 'sg-4', title: 'Build pipeline (4 steps)', subtitle: '4 nested steps', ...st4, subgraph: sub4 },
    { id: 'sg-10', title: 'Validation suite (10 steps)', subtitle: '10 nested steps', ...st10, subgraph: sub10 },
    { id: 'sg-50', title: 'Bulk migration (50 steps)', subtitle: '50 nested steps', ...st50, subgraph: sub50 },
    { id: 'finish', title: 'Publish release', status: st50.status === 'complete' ? 'complete' : 'undone' },
  ];
}

const STACKED_SHOWCASE_TRANSITIONS: MermaidRuntime.Transition[] = [
  { from: 'start', to: 'sg-2' },
  { from: 'start', to: 'sg-4' },
  { from: 'sg-2', to: 'sg-10' },
  { from: 'sg-4', to: 'sg-10' },
  { from: 'sg-10', to: 'sg-50' },
  { from: 'sg-50', to: 'finish' },
];

/**
 * Interactive subgraphs & groups showcase, including the 3D stacked-cards view
 * for 2-, 4-, 10-, and 50-step subgraphs with live back-to-front step propagation.
 */
@Component({
  selector: 'demo-subgraphs-page',
  imports: [TaskGraphComponent],
  templateUrl: './subgraphs.page.html',
  styleUrl: './subgraphs.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubgraphsPage {
  protected readonly scenario = signal<SubgraphScenario>('stacked');
  protected readonly showSubgraphStack = signal(true);
  protected readonly showSubgraphPreview = signal(false);
  protected readonly direction = signal<'TD' | 'LR'>('TD');
  protected readonly theme = signal<MermaidRuntime.MermaidThemeId>('dark');
  protected readonly stepTick = signal(1);

  protected readonly nodes = computed<MermaidRuntime.Node[]>(() =>
    this.scenario() === 'stacked' ? buildStackedShowcaseNodes(this.stepTick()) : nestedNodes,
  );

  protected readonly transitions = computed<MermaidRuntime.Transition[]>(() =>
    this.scenario() === 'stacked' ? STACKED_SHOWCASE_TRANSITIONS : nestedTransitions,
  );

  protected readonly groups = computed<MermaidRuntime.NodeGroup[] | null>(() =>
    this.scenario() === 'stacked' ? null : nestedGroups,
  );

  protected readonly rootLabel = computed(() =>
    this.scenario() === 'stacked' ? 'Stacked subgraphs' : 'Publishing workflow',
  );

  protected onScenarioChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as SubgraphScenario;
    this.scenario.set(value);
    if (value === 'stacked') {
      this.showSubgraphStack.set(true);
      this.showSubgraphPreview.set(false);
    }
  }

  protected onStackToggle(event: Event): void {
    this.showSubgraphStack.set((event.target as HTMLInputElement).checked);
  }

  protected onPreviewToggle(event: Event): void {
    this.showSubgraphPreview.set((event.target as HTMLInputElement).checked);
  }

  protected onDirectionChange(event: Event): void {
    this.direction.set((event.target as HTMLSelectElement).value as 'TD' | 'LR');
  }

  protected onThemeChange(event: Event): void {
    this.theme.set((event.target as HTMLSelectElement).value as MermaidRuntime.MermaidThemeId);
  }

  protected stepForward(): void {
    this.stepTick.update((t) => (t >= 9 ? 0 : t + 1));
  }

  protected resetProgress(): void {
    this.stepTick.set(0);
  }
}
