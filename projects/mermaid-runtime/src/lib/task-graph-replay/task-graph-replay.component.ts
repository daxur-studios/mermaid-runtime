import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { getNodeDurationMs } from '../graph-canvas/run-summary.utils';
import { MermaidRuntime } from '../task-graph-model';

/** The normal delay between recorded events. */
const NORMAL_DELAY_MS = 1100;
/** Keep the original ten-point animation steps, spanning two normal event delays. */
const PROGRESS_TICKS_PER_EVENT = 5;
/** Percentage shown for each tick of simulated playback. */
const PROGRESS_STEP_PERCENT = 10;
/** Reserve the final tick for a recorded completion. */
const COMPLETE_PERCENT = 100;

/**
 * Reusable execution timeline replay player.
 *
 * PURPOSE: Allow scrubbing through a history of TaskGraphExecutionEvents
 * to reconstruct and animate the state of nodes and transitions over time.
 *
 * VALUE: Shared between the workflows POC and the live task execution page,
 * ensuring consistent playback controls, slider UI, and event tickers.
 */
@Component({
  selector: 'mr-task-graph-replay',
  templateUrl: './task-graph-replay.component.html',
  styleUrl: './task-graph-replay.component.scss',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskGraphReplayComponent {
  private readonly destroyRef = inject(DestroyRef);

  // Inputs
  readonly events = input.required<MermaidRuntime.ExecutionEvent[]>();
  readonly baseNodes = input.required<MermaidRuntime.Node[]>();
  readonly transitions = input.required<MermaidRuntime.Transition[]>();

  /** Node IDs that support visual progress filling during playback. */
  readonly progressNodeIds = input<string[] | Set<string>>([]);

  /** Labels shown beneath progress bars during playback, keyed by node ID. */
  readonly progressLabels = input<Record<string, string>>({});

  // Outputs
  readonly stateChange = output<{
    nodes: MermaidRuntime.Node[];
    currentNodeId: string | null;
    currentEvent: MermaidRuntime.ExecutionEvent | null;
    isReplaying: boolean;
  }>();

  // Internal Player State
  protected readonly isReplaying = signal(false);
  protected readonly isPlaying = signal(false);
  protected readonly currentSeq = signal(0);
  protected readonly playbackSpeed = signal(NORMAL_DELAY_MS);
  private readonly stepFraction = signal(0);
  private stepStartedAt = 0;
  private replayTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly maxSeq = computed(() => this.events().length);

  protected readonly progressNodeIdsSet = computed(() => {
    const ids = this.progressNodeIds();
    return ids instanceof Set ? ids : new Set(ids);
  });

  private readonly reconstructedState = computed(() => {
    return reconstructStateAtSeq(
      this.baseNodes(),
      this.transitions(),
      this.events(),
      this.currentSeq()
    );
  });

  protected readonly currentEvent = computed(() => {
    const seq = this.currentSeq();
    return this.events().find((e) => e.seq === seq) ?? null;
  });

  protected readonly currentNodeId = computed(() => {
    return this.reconstructedState().currentNodeId;
  });

  // Live task pages can supply a finished snapshot. Never show its results in an earlier attempt.
  private readonly definitions = computed(() => this.baseNodes().map(({
    startedAt, endedAt, durationMs, error, progressPercent, progressLabel, activeChildNodeProgresses, ...node
  }) => node));

  protected readonly nodes = computed<MermaidRuntime.Node[]>(() => {
    const { attempts } = this.reconstructedState();
    const progressIds = this.progressNodeIdsSet();
    const labels = this.progressLabels();

    return this.definitions().map((def) => {
      const attempt = attempts.get(def.id);
      const node: MermaidRuntime.Node = { ...def, status: attempt?.status ?? 'undone' };
      if (!attempt) return node;
      if (attempt.startedAt) node.startedAt = attempt.startedAt;
      if (attempt.endedAt) {
        node.endedAt = attempt.endedAt;
        const duration = getNodeDurationMs(node);
        if (duration !== null) node.durationMs = duration;
      }
      if (node.status === 'complete') {
        node.progressPercent = COMPLETE_PERCENT;
      } else if (node.status === 'running' && progressIds.has(def.id)) {
        const elapsed = this.currentSeq() - attempt.startSeq + this.stepFraction();
        const ticks = Math.floor(elapsed * PROGRESS_TICKS_PER_EVENT);
        node.progressPercent = Math.min(COMPLETE_PERCENT - PROGRESS_STEP_PERCENT, ticks * PROGRESS_STEP_PERCENT);
      }
      if (node.progressPercent != null) node.progressLabel = labels[def.id];
      return node;
    });
  });

  constructor() {
    // Reset player whenever events input changes
    effect(() => {
      const _ = this.events();
      this.resetReplay();
    });

    // Emit state changes to host
    effect(() => {
      const nodes = this.nodes();
      const currentNodeId = this.currentNodeId();
      const currentEvent = this.currentEvent();
      const isReplaying = this.isReplaying();

      this.stateChange.emit({
        nodes,
        currentNodeId,
        currentEvent,
        isReplaying,
      });
    });

    this.destroyRef.onDestroy(() => this.clearReplayTimer());
  }

  public startReplay(): void {
    this.resetReplay();
    this.isReplaying.set(true);
    this.playReplay();
  }

  public stopReplay(): void {
    this.resetReplay();
    this.isReplaying.set(false);
  }

  protected resetReplay(): void {
    this.seek(0);
  }

  protected playReplay(): void {
    if (this.currentSeq() >= this.maxSeq()) return;
    this.isPlaying.set(true);
    this.runPlayback();
  }

  protected pauseReplay(): void {
    if (this.isPlaying()) {
      this.stepFraction.set(this.elapsedFraction());
      this.clearReplayTimer();
      this.isPlaying.set(false);
    }
  }

  protected stepForward(): void {
    this.seek(Math.min(this.currentSeq() + 1, this.maxSeq()));
  }

  protected stepBack(): void {
    this.seek(Math.max(this.currentSeq() - 1, 0));
  }

  protected goToStart(): void {
    this.seek(0);
  }

  protected goToEnd(): void {
    this.seek(this.maxSeq());
  }

  protected onSliderInput(event: Event): void {
    this.seek(Number((event.target as HTMLInputElement).value));
  }

  private seek(seq: number): void {
    this.clearReplayTimer();
    this.isPlaying.set(false);
    this.currentSeq.set(seq);
    this.stepFraction.set(0);
  }

  protected setPlaybackSpeed(speedStr: string): void {
    const playing = this.isPlaying();
    this.pauseReplay();
    this.playbackSpeed.set(Number(speedStr));
    if (playing) this.playReplay();
  }

  private elapsedFraction(): number {
    return Math.min(1, (performance.now() - this.stepStartedAt) / this.playbackSpeed());
  }

  /** One clock drives both the event and its animation, including partial steps on resume. */
  private runPlayback(): void {
    if (this.currentSeq() >= this.maxSeq()) {
      this.isPlaying.set(false);
      return;
    }
    this.stepStartedAt = performance.now() - this.stepFraction() * this.playbackSpeed();
    this.scheduleTick();
  }

  private scheduleTick(): void {
    const { attempts } = this.reconstructedState();
    const animate = [...this.progressNodeIdsSet()].some(id => attempts.get(id)?.status === 'running');
    const ticks = animate ? PROGRESS_TICKS_PER_EVENT : 1;
    const next = Math.min(1, (Math.floor(this.stepFraction() * ticks) + 1) / ticks);
    const due = this.stepStartedAt + next * this.playbackSpeed();
    this.replayTimer = setTimeout(() => {
      this.replayTimer = null;
      const fraction = Math.max(next, this.elapsedFraction());
      if (fraction < 1) {
        this.stepFraction.set(fraction);
        this.scheduleTick();
        return;
      }
      this.stepFraction.set(0);
      this.currentSeq.update(seq => seq + 1);
      this.runPlayback();
    }, Math.ceil(due - performance.now()));
  }

  private clearReplayTimer(): void {
    if (this.replayTimer !== null) {
      clearTimeout(this.replayTimer);
      this.replayTimer = null;
    }
  }
}

interface ReplayAttempt {
  status: MermaidRuntime.NodeStatus;
  startSeq: number;
  startedAt?: string;
  endedAt?: string;
}

/** Rebuild the latest attempt of each node, even after seeking across an entire retry. */
function reconstructStateAtSeq(
  baseNodes: MermaidRuntime.Node[],
  transitions: MermaidRuntime.Transition[],
  events: MermaidRuntime.ExecutionEvent[],
  seq: number
) {
  const attempts = new Map<string, ReplayAttempt>();
  const running = new Set<string>();
  for (const event of events) {
    const id = event.nodeId;
    if (event.seq > seq || !id) continue;
    if (event.kind === 'node-started') {
      attempts.set(id, { status: 'running', startSeq: event.seq, startedAt: event.at });
      running.delete(id);
      running.add(id);
      for (const downId of getDownstreamNodes(id, baseNodes, transitions)) {
        attempts.delete(downId);
        running.delete(downId);
      }
    } else if (event.kind === 'node-ended') {
      const previous = attempts.get(id);
      attempts.set(id, {
        status: event.status ?? 'complete',
        startSeq: previous?.startSeq ?? event.seq,
        startedAt: previous?.startedAt,
        endedAt: event.at,
      });
      running.delete(id);
    }
  }
  return { attempts, currentNodeId: [...running].at(-1) ?? null };
}

/**
 * BFS traversal to find all downstream nodes reachable from a node via transitions.
 */
function getDownstreamNodes(
  startNodeId: string,
  baseNodes: MermaidRuntime.Node[],
  transitions: MermaidRuntime.Transition[]
): Set<string> {
  const nodeOrder = baseNodes.map((node) => node.id);
  const indexMap = new Map(nodeOrder.map((id, idx) => [id, idx]));

  const visited = new Set<string>();
  const queue = [startNodeId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const currentIndex = indexMap.get(current) ?? 0;

    for (const edge of transitions) {
      if (edge.from === current && !visited.has(edge.to) && edge.to !== startNodeId) {
        const toIndex = indexMap.get(edge.to) ?? 0;
        // Skip loopback/back-edges (where the target node is at an earlier topological index)
        if (toIndex <= currentIndex) {
          continue;
        }
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return visited;
}
