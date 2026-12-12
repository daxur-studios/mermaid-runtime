import type { MermaidRuntime } from '../task-graph-model';

/** Bound the retained layouts even in hosts with thousands of drillable steps. */
const MAX_VIEWS = 32;

/** Keep the most recently visited manual views for one workflow instance. */
export class GraphViewMemory {
  private readonly views = new Map<string, { source: string; view: MermaidRuntime.GraphView }>();

  /** Replace each path on departure. Fit removes any earlier manual position. */
  save(path: string, source: string, view: MermaidRuntime.GraphView | null): void {
    this.views.delete(path);
    if (!view) return;
    this.views.set(path, { source, view });
    if (this.views.size > MAX_VIEWS) this.views.delete(this.views.keys().next().value!);
  }

  /** A different Mermaid definition at the same path requires a fresh fit. */
  lookup(path: string, source: string): MermaidRuntime.GraphView | null {
    const entry = this.views.get(path);
    return entry?.source === source ? entry.view : null;
  }

  /** Forget the previous run, including paths reused by the next run. */
  clear(): void {
    this.views.clear();
  }
}
