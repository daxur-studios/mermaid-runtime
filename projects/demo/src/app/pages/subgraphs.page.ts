import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { buildSubflowNode } from '../work-demo-data';
import { MermaidRuntime, TaskGraphComponent } from '@daxur-studios/mermaid-runtime';
import { nestedGroups, nestedNodes, nestedTransitions } from '../demo-data';

type SubgraphScenario = 'stacked' | 'publishing' | 'progress' | 'stopped' | 'failures';
type ProgressSample = 'overall' | 'sql' | 'parallel' | 'last' | 'finished';

/** Shareable host themes for comparing the same running and completed steps. */
const PROGRESS_STYLES = [
  { id: 'dim', label: 'Dim completed layers' },
  { id: 'front', label: 'Highlight running layers' },
  { id: 'original', label: 'Original' },
  { id: 'fill', label: 'Solid green layers' },
  { id: 'pulse', label: 'Pulse child rings' },
  { id: 'gold', label: 'Gold progress' },
];

/** Compare the same subgraph during parallel work and after both steps finish. */
function buildProgressSample(sample: ProgressSample): MermaidRuntime.Node {
  const finished = sample === 'finished';
  const sqlComplete = finished || sample === 'last';
  const sqlRunning = sample === 'sql' || sample === 'parallel';
  const kafkaRunning = sample === 'parallel' || sample === 'last';
  const detail = finished ? 'All four steps are complete.' : sqlComplete
    ? 'Three of four steps are complete. Only Kafka is running.'
    : 'Two of four steps are complete. The border stays at 50%.';
  return buildSubflowNode('sync', 'Sync order', detail, [
    { id: 'prepare', title: 'Prepare order', status: 'complete' },
    { id: 'submit', title: 'Submit order', status: 'complete' },
    { id: 'sql', title: 'Poll SQL cache', status: sqlComplete ? 'complete' : sqlRunning ? 'running' : 'undone', progressPercent: sqlRunning ? 75 : null },
    { id: 'kafka', title: 'Await Kafka message', status: finished ? 'complete' : kafkaRunning ? 'running' : 'undone', progressPercent: kafkaRunning ? 25 : null },
  ], [
    { from: 'prepare', to: 'submit' },
    { from: 'submit', to: 'sql' },
    { from: 'submit', to: 'kafka' },
  ]);
}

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

/** A finished group that the host still marks failed, as many runners do when a run stops. */
function buildStoppedGroup(id: string, title: string, stepTitles: string[]): MermaidRuntime.Node {
  return {
    id, title, status: 'failed',
    subgraph: { nodes: stepTitles.map((step, index) => ({ id: `${id}-${index}`, title: step, status: 'complete' })) },
  };
}

/** A run stopped by one failed check, after both groups finished. */
const STOPPED_RUN: MermaidRuntime.Graph = {
  nodes: [
    buildStoppedGroup('prepare', 'Prepare data', ['Create order', 'Add items', 'Approve order']),
    { id: 'build', title: 'Build release', status: 'complete' },
    buildStoppedGroup('deploy', 'Deploy services', ['Deploy API', 'Deploy worker', 'Warm cache', 'Check health']),
    { id: 'verify', title: 'Verify order', status: 'failed', error: 'Order total did not match' },
    { id: 'publish', title: 'Publish report', status: 'undone' },
  ],
  transitions: [
    { from: 'prepare', to: 'build' },
    { from: 'build', to: 'deploy' },
    { from: 'deploy', to: 'verify' },
    { from: 'verify', to: 'publish' },
  ],
};

/** Names one step of the failing release, with its outcome and an optional reason. */
type ReleaseStep = [title: string, status: MermaidRuntime.NodeStatus, error?: string];

/** Builds a chain of steps that a parent opens. */
function buildReleaseChain(id: string, steps: readonly ReleaseStep[]): MermaidRuntime.Graph {
  const nodes = steps.map(([title, status, error], index): MermaidRuntime.Node => ({ id: `${id}-${index}`, title, status, error }));
  return { nodes, transitions: nodes.slice(1).map((node, index) => ({ from: nodes[index].id, to: node.id })) };
}

/** Three failures at three depths, so the failure buttons have somewhere to go. */
const FAILED_RUN: MermaidRuntime.Graph = (() => {
  const card = buildReleaseChain('card', [
    ['Create test card', 'complete'], ['Charge the card', 'failed', 'Payment service timed out after 30 s'], ['Refund the card', 'undone']]);
  const checkout = buildReleaseChain('checkout', [
    ['Add items to basket', 'complete'], ['Enter address', 'complete'], ['Pay by card', 'failed'], ['Show receipt', 'undone']]);
  checkout.nodes[2] = { ...checkout.nodes[2], subgraph: card };
  const reports = buildReleaseChain('reports', [
    ['Load sample orders', 'complete'], ['Compare totals', 'failed', 'Expected 42 orders, found 41'], ['Export report', 'undone']]);
  return {
    nodes: [
      { id: 'build', title: 'Build release', status: 'complete' },
      { id: 'database', title: 'Prepare database', status: 'complete',
        subgraph: buildReleaseChain('database', [['Create schema', 'complete'], ['Seed sample orders', 'complete'], ['Check row counts', 'complete']]) },
      { id: 'checkout', title: 'Check checkout', status: 'failed', subgraph: checkout },
      { id: 'reports', title: 'Check reports', status: 'failed', subgraph: reports },
      { id: 'notify', title: 'Send summary', status: 'failed', error: 'No recipients configured' },
    ],
    transitions: [
      { from: 'build', to: 'database' },
      { from: 'database', to: 'checkout' },
      { from: 'database', to: 'reports' },
      { from: 'checkout', to: 'notify' },
      { from: 'reports', to: 'notify' },
    ],
  };
})();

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
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly scenario = signal<SubgraphScenario>(
    (['progress', 'stopped', 'failures'] as const).find(name => name === this.query.get('scenario')) ?? 'stacked',
  );
  protected readonly progressSample = signal<ProgressSample>('parallel');
  protected readonly progressStyles = PROGRESS_STYLES;
  protected readonly progressStyle = signal(
    PROGRESS_STYLES.find(style => style.id === this.query.get('style'))?.id ?? 'dim',
  );
  protected readonly hasChildProgress = computed(() =>
    this.scenario() === 'progress' && !!this.graph().nodes[0]?.activeChildNodeProgresses?.length,
  );
  protected readonly follow = signal(false);
  protected readonly automaticStatus = signal(true);
  protected readonly showSubgraphStack = signal(true);
  protected readonly showSubgraphPreview = signal(false);
  protected readonly direction = signal<'TD' | 'LR'>('TD');
  protected readonly theme = signal<MermaidRuntime.MermaidThemeId>('dark');
  protected readonly stepTick = signal(1);

  protected readonly graph = computed<MermaidRuntime.Graph>(() => {
    switch (this.scenario()) {
      case 'progress':
        return { nodes: [buildProgressSample(this.progressSample())], transitions: [] };
      case 'stopped':
        return STOPPED_RUN;
      case 'failures':
        return FAILED_RUN;
      case 'stacked':
        return { nodes: buildStackedShowcaseNodes(this.stepTick()), transitions: STACKED_SHOWCASE_TRANSITIONS };
      case 'publishing':
        return { nodes: nestedNodes, transitions: nestedTransitions, groups: nestedGroups };
    }
  });

  protected readonly rootLabel = computed(() => ({
    stacked: 'Stacked subgraphs',
    publishing: 'Publishing workflow',
    progress: 'Child progress',
    stopped: 'Stopped run',
    failures: 'Release checks',
  })[this.scenario()]);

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
