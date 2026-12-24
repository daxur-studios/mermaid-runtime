import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { MermaidRuntime } from '../task-graph-model';
import { correctSubgraphStatuses } from '../graph-canvas/subgraph-status.utils';
import type { MermaidRuntimeConfig } from '../mermaid-theme';
import { GraphPreviewSimpleComponent } from './graph-preview-simple.component';
import { GraphPreviewMermaidComponent } from './graph-preview-mermaid.component';

/**
 * Rendering strategy for {@link GraphPreviewComponent}.
 *
 * VALUE: `'simple'` is a near-free hand-drawn box diagram, safe to use for many simultaneous
 * previews (e.g. a full kanban board); `'mermaid'` is a real Mermaid render, worth the layout
 * cost for the one graph a host wants an accurate, detailed thumbnail of.
 */
export type GraphPreviewMode = 'simple' | 'mermaid';

/**
 * Standalone, reusable preview of a {@link MermaidRuntime.Graph}.
 *
 * PURPOSE: Give a node's subgraph, a delegated task's graph, or a kanban card a small thumbnail
 * of what is inside without pulling in the full pan/zoom/minimap/drill-down viewer.
 *
 * VALUE: A single component a host drops in anywhere, choosing per-instance between the cheap
 * {@link GraphPreviewSimpleComponent} shape and the faithful {@link GraphPreviewMermaidComponent}
 * render via the `mode` input. Both read live status straight off the `graph` input, so passing
 * a new graph object on every status tick is enough to keep it live.
 */
@Component({
  selector: 'mr-graph-preview',
  templateUrl: './graph-preview.component.html',
  styleUrl: './graph-preview.component.scss',
  host: { class: 'mr-graph-preview' },
  imports: [GraphPreviewSimpleComponent, GraphPreviewMermaidComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraphPreviewComponent {
  /** Graph to preview (a node's subgraph, a delegated task's graph, or any standalone graph). */
  readonly graph = input.required<MermaidRuntime.Graph>();

  /** Whether subgraph statuses are corrected from their inline steps; `'host'` shows them as given. */
  readonly subgraphStatus = input<MermaidRuntime.SubgraphStatusMode>('auto');

  /** The graph as shown, with subgraph statuses corrected unless the host decides them. */
  protected readonly shownGraph = computed(() => {
    const graph = this.graph();
    return this.subgraphStatus() !== 'host' ? correctSubgraphStatuses(graph) : graph;
  });

  /** Which renderer to use - see {@link GraphPreviewMode}. */
  readonly mode = input<GraphPreviewMode>('simple');

  /** Status to visual-treatment overrides, merged over the built-in defaults. */
  readonly statusStyles = input<MermaidRuntime.StatusStyleMap>({});

  /** Contrast family used when the runtime builds its default Mermaid config. */
  readonly mermaidTheme = input<MermaidRuntime.MermaidThemeId>('dark');

  /** Layout direction of the graph flow ('TD' or 'LR'). */
  readonly direction = input<'TD' | 'LR'>('TD');

  /**
   * Full Mermaid render config override for hosts that need custom theme variables.
   *
   * VALUE: Lets advanced hosts provide `theme: 'base'` and `themeVariables` while
   * simple hosts use `mermaidTheme` only.
   */
  readonly mermaidConfig = input<MermaidRuntimeConfig | null>(null);
}
