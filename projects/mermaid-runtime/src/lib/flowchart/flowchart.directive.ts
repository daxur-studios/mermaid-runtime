import { DOCUMENT } from '@angular/common';
import { computed, Directive, effect, inject, input, output, signal, untracked } from '@angular/core';
import mermaid from 'mermaid';

import { ensureMermaidConfigured } from '../mermaid-config';
import { ensureMermaidTemporaryRenderIsolation } from '../mermaid-render-sandbox';
import { buildMermaidRuntimeConfig, withNodeLabelLayout } from '../mermaid-theme';
import type { MermaidRuntime as MR } from '../task-graph-model';
import { arrangeFlowchart } from './flowchart-layout';

/** Mermaid's temporary element IDs must be unique across concurrent layouts. */
let renderSequence = 0;

/**
 * Share one structural render between one or more custom Angular scenes.
 *
 * VALUE: Status and template changes update live nodes without rebuilding the graph.
 */
@Directive({ selector: '[mrFlowchart]', exportAs: 'mrFlowchart' })
export class FlowchartDirective<T extends MR.FlowchartNode> {
  /** Required host records with stable unique IDs. Only IDs and title hints affect placement. */
  readonly mrFlowchart = input.required<readonly T[]>();
  /** Explicit directed links. Defaults to an empty graph of independent nodes. */
  readonly transitions = input<readonly MR.Transition[]>([]);
  /** Flow axis. Defaults to left to right. */
  readonly direction = input<'LR' | 'TD'>('LR');
  /** Required spacing including the clear space between neighbouring nodes. */
  readonly cell = input.required<MR.FlowchartCell>();

  private readonly document = inject(DOCUMENT);
  private readonly result = signal<MR.FlowchartLayout | null>(null);
  private readonly failure = signal<Error | null>(null);
  /** Current layout, or null while rendering and on failure. */
  readonly layout = this.result.asReadonly();
  /** Invalid input or render failure. Cleared when another layout starts. */
  readonly error = this.failure.asReadonly();
  /** Fires when new positions are available, including an empty layout. */
  readonly settled = output<MR.FlowchartLayout>();

  private readonly structure = computed(() => JSON.stringify([
    this.cell().width, this.cell().height, this.cell().curveInset,
    this.direction(), this.mrFlowchart().map(n => [n.id, n.title]),
    this.transitions().map(e => [e.from, e.to]),
  ]));

  constructor() {
    effect(onCleanup => {
      this.structure();
      let current = true;
      onCleanup(() => { current = false; });
      this.result.set(null);
      this.failure.set(null);
      untracked(() => this.render(this.cell())).then(layout => {
        if (!current) return;
        this.result.set(layout);
        this.settled.emit(layout);
      }, error => {
        if (!current) return;
        this.failure.set(error instanceof Error ? error : new Error(String(error)));
      });
    });
  }

  private async render(cell: MR.FlowchartCell): Promise<MR.FlowchartLayout> {
    const nodes = this.mrFlowchart();
    const links = this.transitions();
    const direction = this.direction();
    const aliases = new Map(nodes.map((node, i) => [node.id, `n${i}`]));
    if (aliases.size !== nodes.length) throw new Error('Flowchart node IDs must be unique.');
    const lines = [`flowchart ${direction}`];
    for (const node of nodes) {
      // Only plain text influences the measured width. Host markup and IDs never enter Mermaid.
      const hint = node.title?.replace(/[^\p{L}\p{N} ]/gu, ' ').trim() || 'N';
      lines.push(`${aliases.get(node.id)}["${hint}"]`);
    }
    for (const { from, to } of links) {
      if (!aliases.has(from) || !aliases.has(to)) throw new Error('Unknown flowchart endpoint.');
      lines.push(`${aliases.get(from)} --> ${aliases.get(to)}`);
    }

    const centres = new Map<string, MR.FlowchartPoint>();
    if (nodes.length) {
      ensureMermaidConfigured(withNodeLabelLayout(buildMermaidRuntimeConfig('dark', false)));
      ensureMermaidTemporaryRenderIsolation(this.document);
      const { svg } = await mermaid.render(`mr-flowchart-${++renderSequence}`, lines.join('\n'));
      // Mermaid has already measured the labels. Read its final translations in
      // an inert document, before any viewport scaling or pixel rounding.
      const drawing = new DOMParser().parseFromString(svg, 'text/html');
      for (const group of Array.from(drawing.querySelectorAll<SVGGElement>('g.node'))) {
        const index = group.id.match(/flowchart-n(\d+)-/)?.[1];
        const matrix = group.transform.baseVal.consolidate()?.matrix;
        if (index !== undefined && matrix) centres.set(nodes[Number(index)].id, { x: matrix.e, y: matrix.f });
      }
      if (centres.size !== nodes.length) throw new Error('Mermaid returned incomplete node positions.');
    }
    return arrangeFlowchart(centres, links, direction, cell);
  }
}
