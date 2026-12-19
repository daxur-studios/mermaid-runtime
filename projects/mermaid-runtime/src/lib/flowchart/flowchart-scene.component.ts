import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, TemplateRef } from '@angular/core';

import type { MermaidRuntime as MR } from '../task-graph-model';
import type { FlowchartDirective } from './flowchart.directive';

/**
 * Place host Angular templates over a shared layout in unscaled scene coordinates.
 *
 * VALUE: Compose an ordinary interactive node with custom SVG connectors inside
 * a graph camera or a scrolling container. No SVG mutation or manual positioning.
 */
@Component({
  selector: 'mr-flowchart-scene',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './flowchart-scene.component.html',
  styleUrl: './flowchart-scene.component.scss',
  host: {
    '[style.width.px]': 'geometry()?.width ?? 0',
    '[style.height.px]': 'geometry()?.height ?? 0',
  },
})
export class FlowchartSceneComponent<T extends MR.FlowchartNode> {
  /** Required layout directive. Multiple scenes may reference the same instance. */
  readonly graph = input.required<FlowchartDirective<T>>();
  /** Required node template. Receives the current record and its centre as point. */
  readonly nodeTemplate = input.required<TemplateRef<{ $implicit: T; point: MR.FlowchartPoint }>>();
  /** Optional SVG template. Defaults to a smooth current-colour stroke. */
  readonly connectorTemplate = input<TemplateRef<{ $implicit: MR.FlowchartConnector; transition: MR.Transition }>>();

  protected readonly geometry = computed(() => this.graph().layout());
}
